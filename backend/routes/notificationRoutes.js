
const express = require("express");
const router = express.Router();

const {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead
} = require("../controllers/notificationController");

const { protect, authorize } = require("../middleware/authMiddleware");

router.get(
  "/",
  protect,
  authorize("Participant", "Organizer", "Admin"),
  getNotifications
);

router.get(
  "/unread-count",
  protect,
  authorize("Participant", "Organizer", "Admin"),
  getUnreadCount
);

router.post(
  "/:notificationId/read",
  protect,
  authorize("Participant", "Organizer", "Admin"),
  markAsRead
);

router.post(
  "/read-all",
  protect,
  authorize("Participant", "Organizer", "Admin"),
  markAllAsRead
);

module.exports = router;
