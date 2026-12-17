
const express = require("express");
const router = express.Router();

const {
  createEvent,
  getAllEvents,
  getEventById,
  updateEvent,
  publishEvent,
  unpublishEvent,
  getOrganizerEvents,
  getEventStats
} = require("../controllers/eventController");

const {
  protect,
  authorize,
  optionalProtect
} = require("../middleware/authMiddleware");

// Create Event
router.post(
  "/",
  protect,
  authorize("Organizer"),
  createEvent
);

// Get All Published Events
router.get("/", getAllEvents);

// Get Organizer's own events
router.get(
  "/organizer",
  protect,
  authorize("Organizer"),
  getOrganizerEvents
);

// Event stats (Admin only)
router.get(
  "/stats",
  protect,
  authorize("Admin"),
  getEventStats
);

// Get Single Event (Published or authorized Draft)
router.get(
  "/:id",
  optionalProtect,
  getEventById
);

// Update Event
router.put(
  "/:id",
  protect,
  authorize("Organizer"),
  updateEvent
);

// Publish Event
router.patch(
  "/:id/publish",
  protect,
  authorize("Organizer"),
  publishEvent
);

// Unpublish Event
router.patch(
  "/:id/unpublish",
  protect,
  authorize("Organizer"),
  unpublishEvent
);

module.exports = router;
