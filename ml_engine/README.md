# ML Engine (FastAPI)

This service is responsible for generating predictions (traffic congestion, parking availability, and departure suggestions).

## Run

```bash
cd ml_engine
python -m venv .venv
# Windows
.\.venv\Scripts\activate
pip install -r requirements.txt
```

### (Optional) Provide pre-trained model weights

If you already have pre-trained model weights, place them in `ml_engine/model_store/` with these names:

- `traffic_model.joblib`
- `traffic_scaler.joblib`
- `parking_model.joblib`
- `parking_scaler.joblib`

If the files are missing, the service will automatically train lightweight models using synthetic data on first startup.

### (Optional) Train the models manually

```bash
python train_models.py
```

### Start the API

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8001
```

## Endpoints

- `GET /predict/traffic?route=<route>&timestamp=<iso>`
- `GET /predict/parking?lat=<lat>&lng=<lng>&timestamp=<iso>`
- `GET /predict/departure?origin=<lat>,<lng>&destination=<lat>,<lng>&departure_ts=<iso>`
