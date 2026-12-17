
const express = require("express");
const router = express.Router();

const {
  configureFestival,
  getFestival,
  advanceFestivalClock
} = require("../controllers/festivalController");

const { protect, authorize } = require("../middleware/authMiddleware");

router.post("/", protect, authorize("Admin"), configureFestival);

// Festival details are displayed on the public Home page. Mutations remain Admin-only.
router.get("/", getFestival);

router.put("/advance-clock", protect, authorize("Admin"), advanceFestivalClock);

module.exports = router;
