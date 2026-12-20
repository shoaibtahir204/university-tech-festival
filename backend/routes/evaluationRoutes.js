
const express = require("express");
const router = express.Router();

const {
  saveDraft,
  submitEvaluation,
  getMyEvaluations,
  getEvaluationHistory,
  getEvaluationProgress
} = require("../controllers/evaluationController");

const { protect, authorize } = require("../middleware/authMiddleware");

router.post("/draft", protect, authorize("Judge"), saveDraft);
router.post("/submit", protect, authorize("Judge"), submitEvaluation);
router.get("/my", protect, authorize("Judge"), getMyEvaluations);
router.get("/history/:teamId", protect, authorize("Judge"), getEvaluationHistory);
router.get("/progress/:competitionId", protect, authorize("Judge"), getEvaluationProgress);

module.exports = router;
