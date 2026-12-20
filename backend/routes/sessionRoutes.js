
const express = require("express");
const router = express.Router();

const {
  allocateSession,
  getAllocation,
  getOrganizerAllocations,
  getAllAllocations
} = require("../controllers/sessionController");

const { protect, authorize } = require("../middleware/authMiddleware");

router.post("/", protect, authorize("Organizer"), allocateSession);
router.get("/organizer", protect, authorize("Organizer"), getOrganizerAllocations);
router.get("/admin", protect, authorize("Admin"), getAllAllocations);
router.get("/event/:eventId", protect, authorize("Organizer", "Admin"), getAllocation);

module.exports = router;
