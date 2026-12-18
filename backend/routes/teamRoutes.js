
const express = require("express");
const router = express.Router();

const {
  createTeam,
  getMyTeams,
  getTeamById,
  leaveTeam,
  transferCaptaincy,
  getCompetitionTeams
} = require("../controllers/teamController");

const { protect, authorize } = require("../middleware/authMiddleware");

// Participant: create a team for a competition
router.post(
  "/",
  protect,
  authorize("Participant"),
  createTeam
);

// Participant: my teams
router.get(
  "/my",
  protect,
  authorize("Participant"),
  getMyTeams
);

// Participant/Organizer/Admin: view a team
router.get(
  "/:teamId",
  protect,
  authorize("Participant", "Organizer", "Admin"),
  getTeamById
);

// Participant: leave a team
router.post(
  "/:teamId/leave",
  protect,
  authorize("Participant"),
  leaveTeam
);

// Participant (captain): transfer captaincy
router.post(
  "/:teamId/transfer-captaincy",
  protect,
  authorize("Participant"),
  transferCaptaincy
);

// Organizer/Admin: teams for a competition
router.get(
  "/competition/:competitionId",
  protect,
  authorize("Organizer", "Admin"),
  getCompetitionTeams
);

module.exports = router;
