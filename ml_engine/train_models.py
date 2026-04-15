"""Train and persist the ML models used by the ML Engine.

This script generates synthetic training data so that the service can start with
real models even without a real dataset.

Run:
    python train_models.py

The resulting model artifacts will be stored under `ml_engine/model_store/`.

If you already have pre-trained model weights, drop them into `model_store/` and
this script will not overwrite them unless you delete them.
"""

from __future__ import annotations

import datetime
from pathlib import Path

import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.neural_network import MLPRegressor
from sklearn.preprocessing import StandardScaler


ROOT = Path(__file__).resolve().parent
MODEL_DIR = ROOT / "model_store"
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


def _make_traffic_dataset(days: int = 30, freq_minutes: int = 15):
    start = datetime.datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
    total_steps = int((24 * 60 / freq_minutes) * days)

    def _simulated_congestion(t: datetime.datetime) -> float:
        hour = t.hour + t.minute / 60.0
        base = 0.2 + 0.4 * (1 if 7 <= hour <= 9 else 0) + 0.4 * (1 if 16 <= hour <= 18 else 0)
        dow = t.weekday()
        base += 0.05 * (1 if dow >= 4 else 0)
        return float(np.clip(base + np.random.normal(0, 0.08), 0, 1))

    timestamps = [start + datetime.timedelta(minutes=freq_minutes * i) for i in range(total_steps)]
    congestion = [_simulated_congestion(ts) for ts in timestamps]

    return timestamps, congestion


def train_traffic_model():
    if TRAFFIC_MODEL_PATH.exists() and TRAFFIC_SCALER_PATH.exists():
        print("Traffic model already exists, skipping training.")
        return

    print("Training traffic regression model (synthetic data)...")
    timestamps, congestion = _make_traffic_dataset()

    seq_len = 8
    features = []
    targets = []

    for i in range(len(timestamps) - seq_len - 1):
        window = timestamps[i : i + seq_len]
        next_val = congestion[i + seq_len]
        feats = [_time_features(ts) for ts in window]
        features.append(feats)
        targets.append(next_val)

    X = np.array(features, dtype=np.float32)
    y = np.array(targets, dtype=np.float32)

    scaler = StandardScaler()
    X_flat = X.reshape(-1, X.shape[-1])
    scaler.fit(X_flat)
    X_scaled = scaler.transform(X_flat).reshape(X.shape)

    model = MLPRegressor(hidden_layer_sizes=(32, 16), max_iter=100, random_state=42)
    model.fit(X_scaled.reshape(len(X_scaled), -1), y)

    import joblib

    joblib.dump(model, TRAFFIC_MODEL_PATH)
    joblib.dump(scaler, TRAFFIC_SCALER_PATH)

    print(f"Saved traffic model to {TRAFFIC_MODEL_PATH}")


def train_parking_model():
    if PARKING_MODEL_PATH.exists() and PARKING_SCALER_PATH.exists():
        print("Parking model already exists, skipping training.")
        return

    print("Training parking classifier (synthetic data)...")
    rng = np.random.RandomState(42)

    def _simulated_parking_prob(ts: datetime.datetime, lat: float, lng: float) -> float:
        hour = ts.hour + ts.minute / 60.0
        base = 0.6
        base -= 0.25 * (1 if 11 <= hour <= 14 else 0)
        base -= 0.2 * (1 if 17 <= hour <= 20 else 0)
        base += 0.1 * np.sin(lat * 3.14) + 0.1 * np.cos(lng * 3.14)
        return float(np.clip(base, 0.05, 0.95))

    samples = []
    labels = []
    for _ in range(2000):
        ts = datetime.datetime.now() + datetime.timedelta(minutes=int(rng.uniform(-720, 720)))
        lat = 37.77 + rng.uniform(-0.02, 0.02)
        lng = -122.42 + rng.uniform(-0.02, 0.02)
        p = _simulated_parking_prob(ts, lat, lng)
        available = rng.rand() < p
        samples.append([*_time_features(ts), lat, lng])
        labels.append(int(available))

    X = np.array(samples)
    y = np.array(labels)

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)

    clf = RandomForestClassifier(n_estimators=32, max_depth=8, random_state=42)
    clf.fit(X_scaled, y)

    import joblib

    joblib.dump(clf, PARKING_MODEL_PATH)
    joblib.dump(scaler, PARKING_SCALER_PATH)

    print(f"Saved parking model to {PARKING_MODEL_PATH}")


if __name__ == "__main__":
    train_traffic_model()
    train_parking_model()
