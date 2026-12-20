
const express = require("express");
const router = express.Router();

const {
  submitAppeal,
  decideAppeal,
  getAppeals,
  getMyAppeals
} = require("../controllers/appealController");

const { protect, authorize } = require("../middleware/authMiddleware");

router.post("/", protect, authorize("Participant"), submitAppeal);
router.get("/my", protect, authorize("Participant"), getMyAppeals);
router.get("/", protect, authorize("Admin"), getAppeals);
router.patch("/:appealId/decide", protect, authorize("Admin"), decideAppeal);

module.exports = router;
