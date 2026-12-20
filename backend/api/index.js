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
const venueRoutes = require("../routes/venueRoutes");
const sessionRoutes = require("../routes/sessionRoutes");
const invoiceRoutes = require("../routes/invoiceRoutes");
const paymentRoutes = require("../routes/paymentRoutes");
const attendanceRoutes = require("../routes/attendanceRoutes");
const judgeAssignmentRoutes = require("../routes/judgeAssignmentRoutes");
const evaluationRoutes = require("../routes/evaluationRoutes");
const resultRoutes = require("../routes/resultRoutes");
const publicationRoutes = require("../routes/publicationRoutes");
const appealRoutes = require("../routes/appealRoutes");
const cancellationRoutes = require("../routes/cancellationRoutes");
const financeRoutes = require("../routes/financeRoutes");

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
app.use("/api/venues", venueRoutes);
app.use("/api/sessions", sessionRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/judge-assignments", judgeAssignmentRoutes);
app.use("/api/evaluations", evaluationRoutes);
app.use("/api/results", resultRoutes);
app.use("/api/publications", publicationRoutes);
app.use("/api/appeals", appealRoutes);
app.use("/api/cancellations", cancellationRoutes);
app.use("/api/finance", financeRoutes);

app.get("/", (_req, res) => {
  res.send("University Technology Festival API is running!");
});

module.exports = app;
