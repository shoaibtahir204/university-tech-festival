
const express = require("express");
const router = express.Router();

const {
  assignJudges,
  getMyAssignedCompetitions,
  getCompetitionJudges
} = require("../controllers/judgeAssignmentController");

const { protect, authorize } = require("../middleware/authMiddleware");

router.post("/:competitionId", protect, authorize("Organizer"), assignJudges);
router.get("/my", protect, authorize("Judge"), getMyAssignedCompetitions);
router.get("/competition/:competitionId", protect, authorize("Organizer", "Admin", "Judge"), getCompetitionJudges);

module.exports = router;
