
const express = require("express");
const router = express.Router();

const {
  createVenue,
  getAllVenues,
  getVenueById,
  updateVenue,
  deleteVenue
} = require("../controllers/venueController");

const { protect, authorize } = require("../middleware/authMiddleware");

router.post("/", protect, authorize("Admin"), createVenue);
router.get("/", protect, authorize("Admin"), getAllVenues);
router.get("/:id", protect, authorize("Admin"), getVenueById);
router.put("/:id", protect, authorize("Admin"), updateVenue);
router.delete("/:id", protect, authorize("Admin"), deleteVenue);

module.exports = router;
