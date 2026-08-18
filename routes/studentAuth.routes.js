const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/auth.middleware");
const { authLimiter, otpLimiter } = require("../middleware/rateLimit.middleware");
const {
  registerStudent,
  loginStudent,
  setupPassword,
  logoutStudent,
  getMe,
  updateMe,
  forgotPassword,
  verifyResetCode,
  resetPassword,
} = require("../controllers/studentAuth.controller");

router.post("/register",            authLimiter, registerStudent);
router.post("/login",               authLimiter, loginStudent);
router.post("/setup-password",      authLimiter, setupPassword);
router.post("/forgot-password",     authLimiter, forgotPassword);
router.post("/verify-reset-code",   otpLimiter,  verifyResetCode);
router.post("/reset-password",      authLimiter, resetPassword);
router.post("/logout", protect, logoutStudent);
router.get("/me",      protect, getMe);
router.put("/me",      protect, updateMe);

module.exports = router;
