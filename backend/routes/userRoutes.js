
const express = require("express");
const router = express.Router();

const {
  createOrganizer,
  createJudge,
  getUsers,
  getRoleTotals,
  updateParticipantProfile
} = require("../controllers/userController");

const { protect, authorize } = require("../middleware/authMiddleware");

// Create Organizer (Admin only)
router.post(
  "/organizer",
  protect,
  authorize("Admin"),
  createOrganizer
);

// Create Judge (Admin only)
router.post(
  "/judge",
  protect,
  authorize("Admin"),
  createJudge
);

// Get users with search and role filter (Admin only)
router.get(
  "/",
  protect,
  authorize("Admin"),
  getUsers
);

// Get role totals (Admin only)
router.get(
  "/role-totals",
  protect,
  authorize("Admin"),
  getRoleTotals
);

// Update participant profile (Participant only)
router.put(
  "/profile",
  protect,
  authorize("Participant"),
  updateParticipantProfile
);

module.exports = router;
