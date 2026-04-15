import express from "express";
import cors from "cors";
import mongoose from "mongoose";

import { PORT, MONGODB_URI } from "./config.js";
import predictionRoutes from "./routes/predictions.js";
import userRoutes from "./routes/users.js";
import authRoutes from "./routes/auth.js";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/health", (req, res) => {
  res.json({ status: "ok", mongodb: mongoose.connection.readyState === 1 ? "connected" : "disconnected" });
});

app.use("/api/auth", authRoutes);
app.use("/api/predictions", predictionRoutes);
app.use("/api/users", userRoutes);

async function main() {
  try {
    mongoose.set('bufferCommands', false);
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 2000,
      connectTimeoutMS: 2000
    });
    console.log(`✓ Connected to MongoDB: ${MONGODB_URI}`);
  } catch (err) {
    console.warn("⚠ Could not connect to MongoDB; continuing without database.", err.message);
    console.log("To use MongoDB:");
    console.log("   1. Local: Start MongoDB service (mongod)");
    console.log("   2. Cloud: Set MONGODB_URI in .env to your Atlas URI");
  }

  app.listen(PORT, () => {
    console.log(`Backend listening on http://localhost:${PORT}`);
    console.log(`Auth endpoints: POST /api/auth/register, POST /api/auth/login`);
  });
}

main();
