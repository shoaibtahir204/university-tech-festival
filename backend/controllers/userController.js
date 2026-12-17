
const User = require("../models/User");
const bcrypt = require("bcryptjs");

const normalizeEmail = (email) => email.trim().toLowerCase();

// Create Organizer account (Admin only)
const createOrganizer = async (req, res) => {
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Only Admin can create Organizer accounts."
      });
    }

    const { name, email, password, university } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Name, email and password are required."
      });
    }

    if (name.trim().length < 2) {
      return res.status(400).json({
        message: "Name must contain at least 2 characters."
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must contain at least 8 characters."
      });
    }

    const normalizedEmail = normalizeEmail(email);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({
        message: "Enter a valid email address."
      });
    }

    const existingUser = await User.findOne({
      email: normalizedEmail
    });

    if (existingUser) {
      return res.status(409).json({
        message: "Email is already registered."
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      university: university ? university.trim() : undefined,
      role: "Organizer"
    });

    return res.status(201).json({
      message: "Organizer account created successfully.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        university: user.university,
        role: user.role
      }
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Email is already registered."
      });
    }

    return res.status(500).json({
      message: "Failed to create Organizer account."
    });
  }
};

// Create Judge account (Admin only)
const createJudge = async (req, res) => {
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Only Admin can create Judge accounts."
      });
    }

    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Name, email and password are required."
      });
    }

    if (name.trim().length < 2) {
      return res.status(400).json({
        message: "Name must contain at least 2 characters."
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must contain at least 8 characters."
      });
    }

    const normalizedEmail = normalizeEmail(email);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({
        message: "Enter a valid email address."
      });
    }

    const existingUser = await User.findOne({
      email: normalizedEmail
    });

    if (existingUser) {
      return res.status(409).json({
        message: "Email is already registered."
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: "Judge"
    });

    return res.status(201).json({
      message: "Judge account created successfully.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Email is already registered."
      });
    }

    return res.status(500).json({
      message: "Failed to create Judge account."
    });
  }
};

// Get users with search and role filter (Admin only)
const getUsers = async (req, res) => {
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Only Admin can view users."
      });
    }

    const { search = "", role = "" } = req.query;

    const filter = {};

    if (search.trim()) {
      const escapedSearch = search.trim().replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      filter.$or = [
        { name: { $regex: escapedSearch, $options: "i" } },
        { email: { $regex: escapedSearch, $options: "i" } }
      ];
    }

    if (role && ["Admin", "Organizer", "Participant", "Judge"].includes(role)) {
      filter.role = role;
    }

    const users = await User.find(filter)
      .select("-password")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      users
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to retrieve users."
    });
  }
};

// Get role totals (Admin only)
const getRoleTotals = async (req, res) => {
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Only Admin can view role totals."
      });
    }

    const totals = await User.aggregate([
      {
        $group: {
          _id: "$role",
          count: { $sum: 1 }
        }
      }
    ]);

    const roleCounts = {
      Admin: 0,
      Organizer: 0,
      Participant: 0,
      Judge: 0
    };

    totals.forEach((item) => {
      roleCounts[item._id] = item.count;
    });

    return res.status(200).json(roleCounts);
  } catch (error) {
    return res.status(500).json({
      message: "Failed to retrieve role totals."
    });
  }
};

// Update participant profile (Participant only)
// Only name and university can be changed.
const updateParticipantProfile = async (req, res) => {
  try {
    if (req.user.role !== "Participant") {
      return res.status(403).json({
        message: "Only participants can update their profile."
      });
    }

    const { name, university } = req.body;

    if (!name || name.trim().length < 2) {
      return res.status(400).json({
        message: "Name must contain at least 2 characters."
      });
    }

    const user = await User.findById(req.user.userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found."
      });
    }

    user.name = name.trim();

    if (university !== undefined) {
      user.university = university.trim();
    }

    await user.save();

    return res.status(200).json({
      message: "Profile updated successfully.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        university: user.university,
        division: user.division,
        role: user.role
      }
    });
  } catch (error) {
    return res.status(500).json({
      message: "Profile update failed."
    });
  }
};

module.exports = {
  createOrganizer,
  createJudge,
  getUsers,
  getRoleTotals,
  updateParticipantProfile
};
