import express from "express";
import axios from "axios";

import { ML_ENGINE_BASE } from "../config.js";
import { UserPreference } from "../models/userProfile.js";

const router = express.Router();

function buildProxyUrl(endpoint, query) {
  const params = new URLSearchParams(query).toString();
  return `${ML_ENGINE_BASE}${endpoint}?${params}`;
}

router.get("/traffic", async (req, res) => {
  try {
    const url = buildProxyUrl("/predict/traffic", req.query);
    const response = await axios.get(url);
    res.json(response.data);
  } catch (err) {
    console.error(err?.response?.data || err.message);
    res.status(500).json({ error: "Failed to fetch traffic prediction" });
  }
});

router.get("/parking", async (req, res) => {
  try {
    const url = buildProxyUrl("/predict/parking", req.query);
    const response = await axios.get(url);
    res.json(response.data);
  } catch (err) {
    console.error(err?.response?.data || err.message);
    res.status(500).json({ error: "Failed to fetch parking prediction" });
  }
});

router.get("/departure", async (req, res) => {
  try {
    // Extract only the parameters ML engine expects
    const mlParams = {
      origin: req.query.origin,
      destination: req.query.destination,
      departure_ts: req.query.departure_ts,
    };

    // Proxy to the ML engine for baseline departure prediction
    const url = buildProxyUrl("/predict/departure", mlParams);
    console.log("Calling ML Engine:", url);
    
    const response = await axios.get(url);
    const prediction = response.data;
    console.log("ML Engine response:", prediction);

    const userId = req.query.userId;
    let userPreference = { avoidsTolls: false, speedWeight: 0.5 };

    if (userId) {
      try {
        const prefs = await UserPreference.findOne({ userId }).lean();
        if (prefs) {
          userPreference = {
            avoidsTolls: prefs.avoidsTolls,
            speedWeight: prefs.speedWeight,
          };
        }
      } catch (dbErr) {
        console.warn("Database error (continuing):", dbErr.message);
      }
    }

    const congestionNow = prediction.congestion_now ?? 0;
    const congestionLater = prediction.congestion_in_30m ?? 0;

    // Simple personalization: if user avoids tolls, recommend waiting if congestion is high.
    const wantsAvoidTolls = Boolean(userPreference.avoidsTolls);
    const recommendedDelay = prediction.recommended_delay_minutes ?? 0;

    let adjustedDelay = recommendedDelay;
    let why = "Predictions are based on traffic patterns and your preferences.";

    if (wantsAvoidTolls && congestionNow > 0.6) {
      adjustedDelay = Math.max(adjustedDelay, 30);
      why =
        "Suggested to delay departure since you prefer avoiding toll-heavy rush hour. " +
        "This helps reduce your overall expected travel stress.";
    } else if (userPreference.speedWeight > 0.7) {
      why =
        "You prefer quicker routes; the system prioritizes lower congestion over avoiding tolls.";
    }

    res.json({
      ...prediction,
      user_preference: userPreference,
      personalization_hint: why,
      adjusted_recommended_delay_minutes: adjustedDelay,
    });
  } catch (err) {
    console.error("Departure prediction error:", {
      message: err.message,
      mlEngineError: err?.response?.data,
      status: err?.response?.status,
    });
    res.status(500).json({ 
      error: "Failed to fetch departure prediction",
      details: err.message 
    });
  }
});

export default router;
