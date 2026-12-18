require("dotenv").config();

const express = require("express");
const cors = require("cors");
const connectDB = require("../config/db");

const app = express();

const authRoutes = require("../routes/authRoutes");
const userRoutes = require("../routes/userRoutes");
const festivalRoutes = require("../routes/festivalRoutes");
const eventRoutes = require("../routes/eventRoutes");
const registrationRoutes = require("../routes/registrationRoutes");
const teamRoutes = require("../routes/teamRoutes");
const invitationRoutes = require("../routes/invitationRoutes");
const notificationRoutes = require("../routes/notificationRoutes");

const corsOrigin = process.env.CORS_ORIGIN || "*";

app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json());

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

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/festival", festivalRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/registrations", registrationRoutes);
app.use("/api/teams", teamRoutes);
app.use("/api/invitations", invitationRoutes);
app.use("/api/notifications", notificationRoutes);

app.get("/", (_req, res) => {
  res.send("University Technology Festival API is running!");
});

module.exports = app;
