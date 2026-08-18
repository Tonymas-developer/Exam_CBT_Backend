const jwt = require("jsonwebtoken");

/**
 * Generate a signed JWT token.
 * @param {string} id  - MongoDB _id of the user
 * @param {string} role - "superadmin" | "teacher" | "student"
 */
const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
};

const sendToken = (res, statusCode, user, role) => {
  const token = generateToken(user._id, role);

  const isProd = process.env.NODE_ENV === "production";

  const cookieOptions = {
    expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    httpOnly: true,   // Not accessible via JavaScript
    
    sameSite: isProd ? "none" : "lax",
    
    secure: isProd,
    path: "/",
  };

  res.cookie("token", token, cookieOptions);

  // Remove sensitive fields before sending
  user.password = undefined;
  user.tempPassword = undefined;

  res.status(statusCode).json({
    success: true,
    token,
    data: user,
  });
};

module.exports = { generateToken, sendToken };
