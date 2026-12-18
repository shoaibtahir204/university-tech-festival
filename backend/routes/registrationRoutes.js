
const express = require("express");
const router = express.Router();

const {
  registerForEvent,
  withdrawEntry,
  getMyRegistrations,
  getEventRegistrations
} = require("../controllers/registrationController");

const { protect, authorize } = require("../middleware/authMiddleware");

// Participant: register for an event (workshop or competition)
router.post(
  "/register",
  protect,
  authorize("Participant"),
  registerForEvent
);

// Participant: withdraw an entry
router.post(
  "/:entryId/withdraw",
  protect,
  authorize("Participant", "Organizer", "Admin"),
  withdrawEntry
);

// Participant: my registrations + allowance
router.get(
  "/my",
  protect,
  authorize("Participant"),
  getMyRegistrations
);

// Organizer/Admin: registrations for an event
router.get(
  "/event/:eventId",
  protect,
  authorize("Organizer", "Admin"),
  getEventRegistrations
);

module.exports = router;
