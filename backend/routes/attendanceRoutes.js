
const express = require("express");
const router = express.Router();

const {
  openAttendance,
  markAttendance,
  finalizeAttendance,
  getAttendance
} = require("../controllers/attendanceController");

const { protect, authorize } = require("../middleware/authMiddleware");

router.post("/:eventId/open", protect, authorize("Organizer"), openAttendance);
router.post("/:attendanceId/mark", protect, authorize("Organizer"), markAttendance);
router.post("/:attendanceId/finalize", protect, authorize("Organizer"), finalizeAttendance);
router.get("/event/:eventId", protect, authorize("Organizer", "Admin"), getAttendance);

module.exports = router;
