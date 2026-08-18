const Admin = require("../models/Admin.model");
const { sendToken } = require("../utils/jwt.util");
const { sendResetCodeEmail } = require("../utils/mailer.util");

exports.loginAdmin = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please provide email and password.",
      });
    }

    const admin = await Admin.findOne({ email: email.toLowerCase().trim() }).select(
      "+password +tempPassword"
    );

    if (!admin) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (admin.status === "inactive") {
      return res.status(403).json({
        success: false,
        message: "Your account has been deactivated. Contact the administrator.",
      });
    }

    if (!admin.hasSetPassword) {
      if (!admin.tempPassword) {
        return res.status(403).json({
          success: false,
          message: "Account not fully set up. Contact the administrator.",
        });
      }

      const tempMatch = await admin.comparePassword(password, admin.tempPassword);
      if (!tempMatch) {
        return res.status(401).json({ success: false, message: "Invalid email or password." });
      }

      return res.status(200).json({
        success: true,
        requiresPasswordSetup: true,
        adminId: admin._id,
        message: "Please set your permanent password.",
      });
    }

    const isMatch = await admin.comparePassword(password, admin.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: "Invalid email or password." });
    }

    sendToken(res, 200, admin, admin.role);
  } catch (error) {
    next(error);
  }
};

exports.setupPassword = async (req, res, next) => {
  try {
    const { adminId, newPassword, confirmPassword } = req.body;

    if (!adminId || !newPassword || !confirmPassword) {
      return res.status(400).json({ success: false, message: "All fields are required." });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: "Passwords do not match." });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters.",
      });
    }

    const admin = await Admin.findById(adminId);
    if (!admin) {
      return res.status(404).json({ success: false, message: "Admin not found." });
    }

    admin.password = newPassword; 
    admin.hasSetPassword = true;
    admin.tempPassword = undefined;
    await admin.save();

    sendToken(res, 200, admin, admin.role);
  } catch (error) {
    next(error);
  }
};

// ── POST /api/auth/admin/logout ────────────────────────────────────
exports.logoutAdmin = (req, res) => {
  const isProd = process.env.NODE_ENV === "production";
  res.cookie("token", "none", {
    expires: new Date(Date.now() + 10 * 1000),
    httpOnly: true,
    sameSite: isProd ? "none" : "lax",
    secure: isProd,
    path: "/",
  });
  res.status(200).json({ success: true, message: "Logged out successfully." });
};

exports.getMe = async (req, res, next) => {
  try {
    const admin = await Admin.findById(req.user._id);
    res.status(200).json({ success: true, data: admin });
  } catch (error) {
    next(error);
  }
};

exports.updateMe = async (req, res, next) => {
  try {
    const { name, email, currentPassword } = req.body;

    if (name === undefined && email === undefined) {
      return res.status(400).json({
        success: false,
        message: "Provide a name or email to update.",
      });
    }

    const admin = await Admin.findById(req.user._id).select("+password");
    const updates = {};

    if (name !== undefined) {
      if (!name.trim()) {
        return res.status(400).json({ success: false, message: "Name cannot be empty." });
      }
      updates.name = name.trim();
    }

    if (email !== undefined) {
      if (!/^\S+@\S+\.\S+$/.test(email)) {
        return res.status(400).json({ success: false, message: "Please enter a valid email." });
      }
      if (!currentPassword) {
        return res.status(400).json({
          success: false,
          message: "Enter your current password to confirm changing your email.",
        });
      }
      if (!admin.password) {
        return res.status(400).json({
          success: false,
          message: "Please finish setting up your password before changing your email.",
        });
      }
      const isMatch = await admin.comparePassword(currentPassword, admin.password);
      if (!isMatch) {
        return res.status(401).json({ success: false, message: "Current password is incorrect." });
      }
      const existing = await Admin.findOne({
        email: email.toLowerCase(),
        _id: { $ne: req.user._id },
      });
      if (existing) {
        return res.status(400).json({
          success: false,
          message: "That email is already in use by another account.",
        });
      }
      updates.email = email.toLowerCase();
    }

    const updated = await Admin.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    });

    res.status(200).json({ success: true, message: "Profile updated.", data: updated });
  } catch (error) {
    next(error);
  }
};

exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: "Email is required." });
    }

    const genericResponse = {
      success: true,
      message: "If that email is registered, a verification code has been sent.",
    };

    const admin = await Admin.findOne({ email: email.toLowerCase() });
    if (!admin) {
      return res.status(200).json(genericResponse);
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString();

    admin.resetPasswordToken = code;
    admin.resetPasswordExpires = Date.now() + 10 * 60 * 1000; // 10 minutes
    await admin.save({ validateBeforeSave: false });

    sendResetCodeEmail(admin.email, code).catch(() => {});

    res.status(200).json(genericResponse);
  } catch (error) {
    next(error);
  }
};

// ── POST /api/auth/admin/verify-reset-code 
exports.verifyResetCode = async (req, res, next) => {
  try {
    const { email, code } = req.body;

    if (!email || !code) {
      return res.status(400).json({ success: false, message: "Email and code are required." });
    }

    const admin = await Admin.findOne({ email: email.toLowerCase() });

    if (
      !admin ||
      !admin.resetPasswordToken ||
      admin.resetPasswordToken !== code ||
      !admin.resetPasswordExpires ||
      admin.resetPasswordExpires < Date.now()
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired verification code.",
      });
    }

    res.status(200).json({ success: true, message: "Code verified." });
  } catch (error) {
    next(error);
  }
};

// ── POST /api/auth/admin/reset-password 
exports.resetPassword = async (req, res, next) => {
  try {
    const { email, code, newPassword, confirmPassword } = req.body;

    if (!email || !code || !newPassword || !confirmPassword) {
      return res.status(400).json({ success: false, message: "All fields are required." });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: "Passwords do not match." });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters.",
      });
    }

    const admin = await Admin.findOne({ email: email.toLowerCase() });

    if (
      !admin ||
      !admin.resetPasswordToken ||
      admin.resetPasswordToken !== code ||
      !admin.resetPasswordExpires ||
      admin.resetPasswordExpires < Date.now()
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired verification code.",
      });
    }

    admin.password = newPassword;
    admin.hasSetPassword = true;
    admin.tempPassword = undefined;
    admin.resetPasswordToken = undefined;
    admin.resetPasswordExpires = undefined;
    await admin.save();

    res.status(200).json({ success: true, message: "Password reset successfully." });
  } catch (error) {
    next(error);
  }
};
