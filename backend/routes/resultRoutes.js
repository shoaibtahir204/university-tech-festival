
const express = require("express");
const router = express.Router();

const {
  calculateResults
} = require("../controllers/resultController");

const { protect, authorize } = require("../middleware/authMiddleware");

router.get("/competition/:competitionId", protect, authorize("Organizer", "Admin", "Judge"), calculateResults);

module.exports = router;
