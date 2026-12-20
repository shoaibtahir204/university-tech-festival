
const express = require("express");
const router = express.Router();

const {
  cancelEvent,
  getCancellations,
  getPublicCancellations
} = require("../controllers/cancellationController");

const { protect, authorize } = require("../middleware/authMiddleware");

router.get("/public", getPublicCancellations);
router.post("/:eventId", protect, authorize("Admin"), cancelEvent);
router.get("/", protect, authorize("Admin"), getCancellations);

module.exports = router;
