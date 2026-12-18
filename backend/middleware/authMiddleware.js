
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Access denied. Please sign in."
      });
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    const user = await User.findById(decoded.userId)
      .select("_id role division name email");

    if (!user) {
      return res.status(401).json({
        message: "Account no longer exists"
      });
    }

    req.user = {
      userId: user._id.toString(),
      role: user.role,
      division: user.division,
      name: user.name,
      email: user.email
    };

    next();
  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired token"
    });
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        message: "You are not authorized to perform this action"
      });
    }

    next();
  };
};


const optionalProtect = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return next();
  }

  try {
    const token = authHeader.split(" ")[1];

    if (!authHeader.startsWith("Bearer ") || !token) {
      return res.status(401).json({
        message: "Invalid authorization header."
      });
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    const user = await User.findById(decoded.userId);

    if (!user) {
      return res.status(401).json({
        message: "User not found."
      });
    }

    req.user = {
      userId: user._id.toString(),
      role: user.role,
      division: user.division,
      name: user.name,
      email: user.email
    };

    next();
  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired token."
    });
  }
};


module.exports = {
  protect,
  authorize,
  optionalProtect
};
