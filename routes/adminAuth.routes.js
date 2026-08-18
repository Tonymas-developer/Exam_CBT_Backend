const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/auth.middleware");
const { authLimiter, otpLimiter } = require("../middleware/rateLimit.middleware");
const {
  loginAdmin,
  setupPassword,
  logoutAdmin,
  getMe,
  updateMe,
  forgotPassword,
  verifyResetCode,
  resetPassword,
} = require("../controllers/adminAuth.controller");

// Public routes (no auth required)
router.post("/login",               authLimiter, loginAdmin);
router.post("/setup-password",      authLimiter, setupPassword);
router.post("/forgot-password",     authLimiter, forgotPassword);
router.post("/verify-reset-code",   otpLimiter,  verifyResetCode);
router.post("/reset-password",      authLimiter, resetPassword);

// Protected routes
router.post("/logout", protect, logoutAdmin);
router.get("/me",     protect, getMe);
router.put("/me",     protect, updateMe);

module.exports = router;
