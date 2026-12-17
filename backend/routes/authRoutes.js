
const express = require("express");
const router = express.Router();

const {
  register,
  login,
  getMe
} = require("../controllers/authController");

const { protect } = require("../middleware/authMiddleware");

// Register Participant (public)
router.post("/register", register);

// Sign In (public)
router.post("/login", login);

// Get current user (protected)
router.get("/me", protect, getMe);

module.exports = router;
