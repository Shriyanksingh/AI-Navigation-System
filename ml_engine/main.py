"""FastAPI service exposing prediction endpoints.

This service is intentionally simple to get the architecture in place quickly.
"""

from __future__ import annotations

import datetime
from typing import Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from models import ParkingEstimator, TrafficForecaster, build_example_preferences

app = FastAPI(title="AI Navigation ML Engine")

# Add CORS middleware to allow requests from frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

traffic = TrafficForecaster()
parking = ParkingEstimator()
user_prefs = build_example_preferences()

print("✓ TrafficForecaster loaded successfully")
print("✓ ParkingEstimator loaded successfully")
print("✓ User preferences loaded successfully")
print(f"✓ ML Engine ready - serving predictions on http://127.0.0.1:8001")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/predict/traffic")
def predict_traffic(
    timestamp: Optional[str] = Query(None, description="ISO 8601 timestamp"),
    route_id: Optional[str] = Query(None, description="Optional route identifier"),
) -> dict:
    """Predict a congestion score between 0 and 1."""
    if timestamp is None:
        timestamp = datetime.datetime.utcnow().isoformat()

    try:
        dt = datetime.datetime.fromisoformat(timestamp)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    score = traffic.predict(dt, route_id)
    return {
        "timestamp": dt.isoformat(),
        "route_id": route_id,
        "congestion_score": round(score, 3),
        "traffic_color": "red" if score > 0.7 else "yellow" if score > 0.4 else "green",
    }


@app.get("/predict/parking")
def predict_parking(
    lat: float = Query(..., description="Latitude"),
    lng: float = Query(..., description="Longitude"),
    timestamp: Optional[str] = Query(None, description="ISO 8601 timestamp"),
) -> dict:
    if timestamp is None:
        timestamp = datetime.datetime.utcnow().isoformat()

    try:
        dt = datetime.datetime.fromisoformat(timestamp)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    probability = parking.predict(dt, lat, lng)
    return {
        "timestamp": dt.isoformat(),
        "lat": lat,
        "lng": lng,
        "parking_probability": round(probability, 3),
        "confidence": f"{round(probability * 100)}%",
    }


@app.get("/predict/departure")
def predict_departure(
    origin: str = Query(..., description="Origin as lat,lng"),
    destination: str = Query(..., description="Destination as lat,lng"),
    departure_ts: Optional[str] = Query(None, description="ISO 8601 timestamp for intended departure"),
) -> dict:
    """Return a recommended departure time based on predicted congestion."""

    if departure_ts is None:
        departure_ts = datetime.datetime.utcnow().isoformat()

    try:
        # Handle both naive and timezone-aware ISO format strings
        if departure_ts.endswith('Z'):
            departure_ts = departure_ts[:-1] + '+00:00'
        
        # Try parsing with timezone first, then without
        try:
            dt = datetime.datetime.fromisoformat(departure_ts)
        except ValueError:
            # Remove timezone-aware part for naive parsing
            if '+' in departure_ts:
                dt = datetime.datetime.fromisoformat(departure_ts.split('+')[0])
            elif departure_ts.count('-') > 2:  # Has timezone with negative offset
                dt = datetime.datetime.fromisoformat(departure_ts.rsplit('-', 1)[0])
            else:
                raise
        
        # Convert to naive UTC datetime if timezone-aware
        if dt.tzinfo is not None:
            dt = dt.replace(tzinfo=None)
            
    except ValueError as e:
        import traceback
        print(f"DateTime parse error for '{departure_ts}': {e}")
        traceback.print_exc()
        raise HTTPException(status_code=400, detail=f"Invalid timestamp format: {str(e)}")

    # Evaluate congestion at 15-minute increments for the next 2 hours.
    options = []
    window = 8  # 2 hours in 15-minute steps
    for i in range(window + 1):
        candidate = dt + datetime.timedelta(minutes=i * 15)
        score = traffic.predict(candidate)
        options.append({
            "timestamp": candidate.isoformat(),
            "congestion": round(score, 3),
        })

    best = min(options, key=lambda x: x["congestion"])
    now = options[0]
    congestion_in_30m = next(
        (opt["congestion"] for opt in options if opt["timestamp"] == (dt + datetime.timedelta(minutes=30)).isoformat()),
        options[min(2, len(options)-1)]["congestion"]
    )
    recommended_delay_minutes = int(
        (datetime.datetime.fromisoformat(best["timestamp"]) - dt).total_seconds() / 60
    )

    return {
        "origin": origin,
        "destination": destination,
        "requested_departure": dt.isoformat(),
        "suggested_departure": best["timestamp"],
        "recommended_delay_minutes": recommended_delay_minutes,
        "congestion_now": round(now["congestion"], 3),
        "congestion_in_30m": round(congestion_in_30m, 3),
        "best_congestion": best["congestion"],
        "options": options,
    }


if __name__ == "__main__":
    import uvicorn

    print("🚗 AI Navigation ML Engine starting on http://127.0.0.1:8001")
    print("📊 Models: Traffic forecaster, Parking estimator")
    print("🔗 API Docs available at http://127.0.0.1:8001/docs")
    
    uvicorn.run(app, host="127.0.0.1", port=8001)
