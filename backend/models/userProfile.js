import mongoose from "mongoose";

const StarredRouteSchema = new mongoose.Schema({
  originLat: { type: Number, required: true },
  originLng: { type: Number, required: true },
  destinationLat: { type: Number, required: true },
  destinationLng: { type: Number, required: true },
  originName: { type: String, default: "" },
  destinationName: { type: String, default: "" },
  distance: { type: Number, default: 0 }, // in km
  frequency: { type: Number, default: 1 }, // how many times used
  lastUsed: { type: Date, default: () => new Date() },
  starredAt: { type: Date, default: () => new Date() },
});

const UserPreferenceSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true },
  avoidsTolls: { type: Boolean, default: false },
  speedWeight: { type: Number, default: 0.5 },
  starredRoutes: { type: [StarredRouteSchema], default: [] },
  createdAt: { type: Date, default: () => new Date() },
  updatedAt: { type: Date, default: () => new Date() },
});

UserPreferenceSchema.pre("save", function (next) {
  this.updatedAt = new Date();
  next();
});

export const UserPreference = mongoose.model("UserPreference", UserPreferenceSchema);
