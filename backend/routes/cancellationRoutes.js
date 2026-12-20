
const express = require("express");
const router = express.Router();

const {
  cancelEvent,
  getCancellations
} = require("../controllers/cancellationController");

const { protect, authorize } = require("../middleware/authMiddleware");

router.post("/:eventId", protect, authorize("Admin"), cancelEvent);
router.get("/", protect, authorize("Admin"), getCancellations);

module.exports = router;
