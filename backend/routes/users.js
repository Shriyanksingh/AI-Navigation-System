import express from "express";
import mongoose from "mongoose";
import { UserPreference } from "../models/userProfile.js";
import { verifyToken } from "../middleware/auth.js";

const router = express.Router();

function defaultPrefs(userId) {
  return { userId, avoidsTolls: false, speedWeight: 0.5 };
}

// Get or create a user preference record (supports both authenticated and demo users)
router.get("/:userId", async (req, res) => {
  const { userId } = req.params;

  // If MongoDB is not connected, fallback to defaults.
  if (mongoose.connection.readyState !== 1) {
    return res.json(defaultPrefs(userId));
  }

  try {
    let prefs = await UserPreference.findOne({ userId }).lean();
    if (!prefs) {
      prefs = await UserPreference.create({ userId });
    }
    res.json(prefs);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load user preferences" });
  }
});

// Update user preferences
router.post("/:userId", async (req, res) => {
  const { userId } = req.params;
  const { avoidsTolls, speedWeight } = req.body;

  if (mongoose.connection.readyState !== 1) {
    return res.json({ ...defaultPrefs(userId), avoidsTolls, speedWeight });
  }

  try {
    const prefs = await UserPreference.findOneAndUpdate(
      { userId },
      { avoidsTolls, speedWeight },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();
    res.json(prefs);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update user preferences" });
  }
});

// Star a route (save as favorite)
router.post("/:userId/starred-routes", async (req, res) => {
  const { userId } = req.params;
  const { originLat, originLng, destinationLat, destinationLng, originName, destinationName, distance } = req.body;

  if (mongoose.connection.readyState !== 1) {
    return res.json({ starredRoutes: [] });
  }

  try {
    const prefs = await UserPreference.findOneAndUpdate(
      { userId },
      {
        $push: {
          starredRoutes: {
            originLat,
            originLng,
            destinationLat,
            destinationLng,
            originName: originName || "",
            destinationName: destinationName || "",
            distance: distance || 0,
            frequency: 1,
          },
        },
      },
      { upsert: true, new: true }
    );
    res.json(prefs.starredRoutes);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to star route" });
  }
});

// Unstar a route
router.delete("/:userId/starred-routes/:routeId", async (req, res) => {
  const { userId, routeId } = req.params;

  if (mongoose.connection.readyState !== 1) {
    return res.json({ starredRoutes: [] });
  }

  try {
    const prefs = await UserPreference.findOneAndUpdate(
      { userId },
      { $pull: { starredRoutes: { _id: routeId } } },
      { new: true }
    );
    res.json(prefs.starredRoutes);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to unstar route" });
  }
});

// Get all starred routes for a user
router.get("/:userId/starred-routes", async (req, res) => {
  const { userId } = req.params;

  if (mongoose.connection.readyState !== 1) {
    return res.json([]);
  }

  try {
    const prefs = await UserPreference.findOne({ userId }).lean();
    res.json(prefs?.starredRoutes || []);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch starred routes" });
  }
});

// Increment frequency when a starred route is used
router.post("/:userId/starred-routes/:routeId/use", async (req, res) => {
  const { userId, routeId } = req.params;

  if (mongoose.connection.readyState !== 1) {
    return res.json({});
  }

  try {
    const prefs = await UserPreference.findOneAndUpdate(
      { userId, "starredRoutes._id": routeId },
      {
        $inc: { "starredRoutes.$.frequency": 1 },
        $set: { "starredRoutes.$.lastUsed": new Date() },
      },
      { new: true }
    );
    res.json(prefs);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update route usage" });
  }
});

export default router;
