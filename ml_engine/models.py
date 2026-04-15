"""Model wrappers used by the ML Engine.

This module provides:

- TrafficForecaster: predicts future congestion using a lightweight trained model.
- ParkingEstimator: predicts parking availability probability using a classifier.

If the trained artifacts are missing, we generate synthetic training data and train
models automatically so the service is immediately runnable.

If you have pre-trained weights, place them in `ml_engine/model_store/`:
  - traffic_model.joblib
  - traffic_scaler.joblib
  - parking_model.joblib
  - parking_scaler.joblib
"""

from __future__ import annotations

import datetime
from pathlib import Path

import joblib
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import StandardScaler


MODEL_DIR = Path(__file__).resolve().parent / "model_store"
MODEL_DIR.mkdir(exist_ok=True)

TRAFFIC_MODEL_PATH = MODEL_DIR / "traffic_model.joblib"
TRAFFIC_SCALER_PATH = MODEL_DIR / "traffic_scaler.joblib"
PARKING_MODEL_PATH = MODEL_DIR / "parking_model.joblib"
PARKING_SCALER_PATH = MODEL_DIR / "parking_scaler.joblib"


def _time_features(ts: datetime.datetime) -> list[float]:
    hour = ts.hour + ts.minute / 60.0
    dow = ts.weekday()
    return [
        np.sin(2 * np.pi * hour / 24.0),
        np.cos(2 * np.pi * hour / 24.0),
        np.sin(2 * np.pi * dow / 7.0),
        np.cos(2 * np.pi * dow / 7.0),
    ]


def _ensure_models() -> None:
    """Ensure model artifacts exist, training if necessary."""
    from train_models import train_traffic_model, train_parking_model

    if not TRAFFIC_MODEL_PATH.exists() or not TRAFFIC_SCALER_PATH.exists():
        train_traffic_model()

    if not PARKING_MODEL_PATH.exists() or not PARKING_SCALER_PATH.exists():
        train_parking_model()


class TrafficForecaster:
    """Traffic forecaster backed by a lightweight regression model."""

    def __init__(self) -> None:
        _ensure_models()
        self.model = joblib.load(TRAFFIC_MODEL_PATH)
        self.scaler: StandardScaler = joblib.load(TRAFFIC_SCALER_PATH)
        self.seq_len = 8

    def _build_sequence(self, timestamp: datetime.datetime) -> np.ndarray:
        window = []
        step = datetime.timedelta(minutes=15)
        for i in range(self.seq_len, 0, -1):
            t = timestamp - step * i
            window.append(_time_features(t))
        arr = np.array(window, dtype=np.float32)
        scaled = self.scaler.transform(arr)
        return scaled.reshape(1, self.seq_len, -1)

    def predict(self, timestamp: datetime.datetime, route_id: str | None = None) -> float:
        seq = self._build_sequence(timestamp)
        # Flatten the 3D array to 2D for MLPRegressor (model was trained on flattened data)
        seq_flat = seq.reshape(seq.shape[0], -1)
        score = float(self.model.predict(seq_flat).squeeze())
        return float(np.clip(score, 0.0, 1.0))


class ParkingEstimator:
    """Parking availability estimator using a classifier."""

    def __init__(self) -> None:
        _ensure_models()
        self.model: RandomForestClassifier = joblib.load(PARKING_MODEL_PATH)
        self.scaler: StandardScaler = joblib.load(PARKING_SCALER_PATH)

    def predict(self, timestamp: datetime.datetime, lat: float, lng: float) -> float:
        features = np.array([[*_time_features(timestamp), lat, lng]], dtype=np.float32)
        scaled = self.scaler.transform(features)
        prob = self.model.predict_proba(scaled)[0][1]
        return float(np.clip(prob, 0.0, 1.0))


class UserPreferenceModel:
    """A simple preference model that weights factors for routing."""

    def __init__(self, avoids_tolls: bool = False, speed_weight: float = 0.5) -> None:
        self.avoids_tolls = avoids_tolls
        self.speed_weight = float(np.clip(speed_weight, 0.0, 1.0))

    def score_route(self, base_duration_minutes: float, tolls: bool) -> float:
        score = base_duration_minutes * (1.0 - self.speed_weight) + base_duration_minutes * self.speed_weight
        if self.avoids_tolls and tolls:
            score *= 1.25
        return score


def build_example_preferences() -> UserPreferenceModel:
    return UserPreferenceModel(avoids_tolls=True, speed_weight=0.85)
