
const express = require("express");
const router = express.Router();

const {
  publishResults,
  getPublications,
  getPublicationByVersion
} = require("../controllers/publicationController");

const { protect, authorize } = require("../middleware/authMiddleware");

router.post("/:competitionId/publish", protect, authorize("Organizer"), publishResults);
router.get("/competition/:competitionId", getPublications);
router.get("/competition/:competitionId/version/:version", getPublicationByVersion);

module.exports = router;
