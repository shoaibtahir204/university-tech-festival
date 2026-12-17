require("dotenv").config();

const express = require("express");
const cors = require("cors");
const connectDB = require("../config/db");

const app = express();

const authRoutes = require("../routes/authRoutes");
const userRoutes = require("../routes/userRoutes");
const festivalRoutes = require("../routes/festivalRoutes");
const eventRoutes = require("../routes/eventRoutes");

const corsOrigin = process.env.CORS_ORIGIN || "*";

app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/festival", festivalRoutes);
app.use("/api/events", eventRoutes);

app.get("/", (_req, res) => {
  res.send("University Technology Festival API is running!");
});

let dbConnected = false;
app.use(async (_req, _res, next) => {
  if (!dbConnected) {
    try {
      await connectDB();
      dbConnected = true;
    } catch (err) {
      console.error("DB connect failed:", err.message);
    }
  }
  next();
});

module.exports = app;
