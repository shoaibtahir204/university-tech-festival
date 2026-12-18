
const Notification = require("../models/Notification");
const mongoose = require("mongoose");

// List notifications for the current user.
const getNotifications = async (req, res) => {
  try {
    const { page = 1, limit = 20, unreadOnly = "false" } = req.query;

    const filter = { recipient: req.user.userId };
    if (unreadOnly === "true") {
      filter.read = false;
    }

    const skip = (Math.max(1, parseInt(page, 10)) - 1) * Math.max(1, parseInt(limit, 10));

    const [notifications, total] = await Promise.all([
      Notification.find(filter)
        .populate("event", "code title")
        .populate("entry", "entryId")
        .populate("team", "name")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Math.max(1, parseInt(limit, 10))),
      Notification.countDocuments(filter)
    ]);

    return res.status(200).json({
      notifications: notifications.map((n) => ({
        id: n._id,
        event: n.event,
        entry: n.entry,
        team: n.team,
        action: n.action,
        message: n.message,
        read: n.read,
        createdAt: n.createdAt
      })),
      total,
      unreadCount: await Notification.countDocuments({
        recipient: req.user.userId,
        read: false
      })
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load notifications: " + error.message });
  }
};

// Get unread notification count.
const getUnreadCount = async (req, res) => {
  try {
    const count = await Notification.countDocuments({
      recipient: req.user.userId,
      read: false
    });
    return res.status(200).json({ unreadCount: count });
  } catch (error) {
    return res.status(500).json({ message: "Failed to get unread count: " + error.message });
  }
};

// Mark a notification as read.
const markAsRead = async (req, res) => {
  try {
    const { notificationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(notificationId)) {
      return res.status(400).json({ message: "Invalid notification ID." });
    }

    const notification = await Notification.findOneAndUpdate(
      { _id: notificationId, recipient: req.user.userId },
      { $set: { read: true } },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ message: "Notification not found." });
    }

    return res.status(200).json({ message: "Notification marked as read.", read: true });
  } catch (error) {
    return res.status(500).json({ message: "Failed to mark notification as read: " + error.message });
  }
};

// Mark all notifications as read.
const markAllAsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      { recipient: req.user.userId, read: false },
      { $set: { read: true } }
    );
    return res.status(200).json({ message: "All notifications marked as read." });
  } catch (error) {
    return res.status(500).json({ message: "Failed to mark notifications as read: " + error.message });
  }
};

module.exports = {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead
};
