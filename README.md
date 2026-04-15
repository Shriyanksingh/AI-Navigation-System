# AI Navigation Hackathon Project

This workspace is a scaffolded version of the AI-powered navigation system described in the `Project_description` file.

## Project Structure

- `ml_engine/` – Python FastAPI service that serves predictions for traffic, departure time, and parking availability.
- `backend/` – Node.js + Express server that acts as the application layer, combining user preferences, Mapbox routing, and ML predictions.
- `frontend/` – React + Vite UI that renders a map, a time slider, and shows predicted congestion and parking probabilities.

## Getting Started

### 1) ML Engine (Python)

```bash
cd ml_engine
python -m venv .venv
# Windows
.\.venv\Scripts\activate
# macOS/Linux
# source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8001
```

The ML engine exposes endpoints:
- `GET /predict/traffic` - returns a congestion score for a given timestamp
- `GET /predict/parking` - returns a parking availability probability
- `GET /predict/departure` - returns a recommended departure window

### 2) Backend (Node.js)

```bash
cd backend
npm install
npm start
```

By default it runs on port `3000` and proxies prediction requests to `http://localhost:8001`.

### 3) Frontend (React)

```bash
cd frontend
npm install
npm run dev
```

Open the URL printed by Vite in the terminal.

---

## Notes

This scaffold is intended as a starting point. The current implementation uses simple mock models and randomly generated data to demonstrate the overall architecture. You can swap in real ML models, a real MongoDB instance, and real Mapbox routing as you build out the full hackathon project.
