

# INSTALL LIBRARIES
# !pip install pandas numpy scikit-learn tensorflow xgboost joblib


# IMPORT LIBRARIES

import pandas as pd
import numpy as np
import re # Import the regular expression module

from sklearn.preprocessing import MinMaxScaler
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestRegressor

from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import LSTM, Dense, Dropout, BatchNormalization, Input # Import Input layer

from xgboost import XGBRegressor

import joblib


# LOAD DATASETS


traffic = pd.read_csv("/content/drive/MyDrive/Traffic.csv")
travel = pd.read_csv("/content/drive/MyDrive/Travel_Times.csv")

print("Traffic Dataset Shape:", traffic.shape)
print("Travel Dataset Shape:", travel.shape)


# TRAFFIC DATA PREPROCESSING


# Corrected format for pd.to_datetime based on the actual data
traffic["Time"] = pd.to_datetime(traffic["Time"], format='%I:%M:%S %p') # Adjust format to match 'HH:MM:SS AM/PM'

traffic["hour"] = traffic["Time"].dt.hour

traffic["traffic_level"] = traffic["Traffic Situation"].map({
    "low":0,
    "normal":1,
    "high":2,
    "heavy":3
})

features = [
    "Total", # Retained feature
    "hour"   # Retained feature
]

X = traffic[features]
y = traffic["traffic_level"]
# NORMALIZE TRAFFIC FEATURES

scaler = MinMaxScaler()

X_scaled = scaler.fit_transform(X)


# CREATE TIME SEQUENCES FOR LSTM


def create_sequences(data, target, window=20):

    X_seq = []
    y_seq = []

    for i in range(len(data) - window):

        X_seq.append(data[i:i+window])
        y_seq.append(target.iloc[i+window])

    return np.array(X_seq), np.array(y_seq)

X_seq, y_seq = create_sequences(X_scaled, y)


# TRAIN TEST SPLIT


X_train, X_test, y_train, y_test = train_test_split(
    X_seq,
    y_seq,
    test_size=0.2,
    shuffle=False
)


# TRAFFIC PREDICTION MODEL (LSTM)


traffic_model = Sequential()

# Using Input layer, adjusted shape for 2 features instead of 6
traffic_model.add(Input(shape=(20, 2)))
traffic_model.add(LSTM(128, return_sequences=True))
traffic_model.add(BatchNormalization())
traffic_model.add(Dropout(0.3))

traffic_model.add(LSTM(64))
traffic_model.add(Dropout(0.3))

traffic_model.add(Dense(32, activation="relu"))
traffic_model.add(Dense(4, activation="softmax"))

traffic_model.compile(
    optimizer="adam",
    loss="sparse_categorical_crossentropy",
    metrics=["accuracy"]
)

traffic_model.summary()

# ==========================================================
# TRAIN TRAFFIC MODEL
# ==========================================================

traffic_model.fit(
    X_train,
    y_train,
    epochs=25,
    batch_size=64,
    validation_data=(X_test,y_test)
)

traffic_model.save("traffic_prediction_model.h5")

print("Traffic model saved.")


# TRAVEL TIME DATA PREPROCESSING


def extract_first_date(date_string):
    match = re.search(r'(\d{1,2}/\d{1,2}/\d{4})', str(date_string))
    if match:
        return match.group(1)
    return None

travel["Date Range"] = travel["Date Range"].apply(extract_first_date)
travel["Date Range"] = pd.to_datetime(travel["Date Range"], errors='coerce')

travel["hour"] = travel["Date Range"].dt.hour
travel["day"] = travel["Date Range"].dt.dayofweek

features_departure = [
    "hour",
    "day",
    "Range - Lower Bound Travel Time (Seconds)",
    "Range - Upper Bound Travel Time (Seconds)"
]

X_dep = travel[features_departure]

y_dep = travel["Mean Travel Time (Seconds)"]

# ==========================================================
# BEST DEPARTURE TIME MODEL
# ==========================================================

departure_model = XGBRegressor(
    n_estimators=500,
    learning_rate=0.05,
    max_depth=8,
    subsample=0.8
)

departure_model.fit(X_dep,y_dep)

joblib.dump(departure_model,"departure_time_model.pkl")

print("Departure model saved.")




rows = 5000

parking = pd.DataFrame()

parking["hour"] = np.random.randint(0,24,rows)
parking["day"] = np.random.randint(0,7,rows)

parking["weather"] = np.random.choice(
    ["clear","rain","fog","storm"],
    rows
)

parking["nearby_events"] = np.random.randint(0,5,rows)

parking["traffic_level"] = np.random.randint(0,4,rows)

parking["weather"] = parking["weather"].map({
    "clear":0,
    "rain":1,
    "fog":2,
    "storm":3
})

parking["availability"] = (
    100
    - parking["hour"]*2
    - parking["traffic_level"]*10
    - parking["nearby_events"]*8
    - parking["weather"]*5
)

parking["availability"] = parking["availability"].clip(0,100)


# TRAIN PARKING MODEL


parking_features = [
    "hour",
    "day",
    "weather",
    "traffic_level" # Removed 'nearby_events'
]

X_parking = parking[parking_features]
y_parking = parking["availability"]

parking_model = RandomForestRegressor(
    n_estimators=400,
    max_depth=12
)

parking_model.fit(X_parking,y_parking)

joblib.dump(parking_model,"parking_model.pkl")

print("Parking model saved.")


# EXAMPLE PREDICTIONS


traffic_pred = traffic_model.predict(X_test[:1])
traffic_class = np.argmax(traffic_pred[0])
traffic_labels = ["Low", "Normal", "High", "Heavy"]
predicted_traffic = traffic_labels[traffic_class]

travel_pred = departure_model.predict(X_dep[:1])[0]

parking_pred = parking_model.predict([[18,4,1,2]])[0] # Adjusted prediction input for 4 features

if parking_pred < 30:
    parking_level = "Low"
    parking_suggestion = "Parking is likely limited. Consider arriving earlier or using paid parking."
elif parking_pred < 70:
    parking_level = "Moderate"
    parking_suggestion = "Parking is moderately available."
else:
    parking_level = "High"
    parking_suggestion = "Parking is readily available."

print("\n--- Insight below is future prediction ---")
print(f"Predicted Future Traffic: {predicted_traffic}")
print(f"Travel Time Prediction: {travel_pred:.2f} seconds")
print(f"Parking Availability: {parking_level}")
print(f"Parking Availability Percentage: {parking_pred:.2f}%")
print(f"Parking Suggestion: {parking_suggestion}")
