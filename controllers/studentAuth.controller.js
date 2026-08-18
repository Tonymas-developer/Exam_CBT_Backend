const Student = require("../models/Student.model");
const { sendToken } = require("../utils/jwt.util");
const { generateRegNumber } = require("../utils/codeGenerator.util");
const { sendWelcomeEmail, sendResetCodeEmail } = require("../utils/mailer.util");

// ── POST /api/auth/student/register

exports.registerStudent = async (req, res, next) => {
  try {
    const { fullName, email, phone, password, class: studentClass } = req.body;

    if (!fullName || !email || !password || !studentClass) {
      return res.status(400).json({
        success: false,
        message: "Full name, email, password, and class are required.",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters.",
      });
    }

    const existing = await Student.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    const regNumber = await generateRegNumber();

    const student = await Student.create({
      fullName,
      email,
      phone,
      class: studentClass,
      regNumber,
      password,
      hasSetPassword: true,
      registrationType: "self",
    });

    sendWelcomeEmail(student).catch(() => {});

    student.password = undefined;

    res.status(201).json({
      success: true,
      message: "Account created successfully! You can now sign in.",
      data: {
        fullName: student.fullName,
        email: student.email,
        regNumber: student.regNumber,
        class: student.class,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ── POST /api/auth/student/login
exports.loginStudent = async (req, res, next) => {
  try {
    const { identifier, email, regNumber, password } = req.body;
    const loginId = identifier || email || regNumber;

    if (!loginId || !password) {
      return res.status(400).json({
        success: false,
        message: "Please provide your email/registration number and password.",
      });
    }

    const student = await Student.findOne({
      $or: [{ email: loginId.toLowerCase() }, { regNumber: loginId.trim() }],
    }).select("+password");

    if (!student) {
      return res.status(401).json({ success: false, message: "Invalid email or password." });
    }

    if (student.status === "inactive") {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive. Please contact your administrator.",
      });
    }

    if (!student.hasSetPassword) {
      return res.status(200).json({
        success: true,
        requiresPasswordSetup: true,
        studentId: student._id,
        message: "Please set your password to continue.",
      });
    }

    const isMatch = await student.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: "Invalid email or password." });
    }

    sendToken(res, 200, student, "student");
  } catch (error) {
    next(error);
  }
};

// ── POST /api/auth/student/setup-password
exports.setupPassword = async (req, res, next) => {
  try {
    const { studentId, newPassword, confirmPassword } = req.body;

    if (!studentId || !newPassword || !confirmPassword) {
      return res.status(400).json({ success: false, message: "All fields are required." });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: "Passwords do not match." });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters.",
      });
    }

    const student = await Student.findById(studentId);
    if (!student) {
      return res.status(404).json({ success: false, message: "Student not found." });
    }

    student.password = newPassword;
    student.hasSetPassword = true;
    await student.save();

    sendToken(res, 200, student, "student");
  } catch (error) {
    next(error);
  }
};

// ── POST /api/auth/student/logout
exports.logoutStudent = (req, res) => {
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

// ── GET /api/auth/student/me 
exports.getMe = async (req, res, next) => {
  try {
    const student = await Student.findById(req.user._id);
    res.status(200).json({ success: true, data: student });
  } catch (error) {
    next(error);
  }
};

// ── PUT /api/auth/student/me
exports.updateMe = async (req, res, next) => {
  try {
    const { email, phone } = req.body;

    if (email === undefined && phone === undefined) {
      return res.status(400).json({
        success: false,
        message: "Provide an email or phone number to update.",
      });
    }

    const updates = {};

    if (email !== undefined) {
      if (!/^\S+@\S+\.\S+$/.test(email)) {
        return res.status(400).json({ success: false, message: "Please enter a valid email." });
      }
      const existing = await Student.findOne({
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

    if (phone !== undefined) {
      updates.phone = phone;
    }

    const student = await Student.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    });

    res.status(200).json({ success: true, message: "Profile updated.", data: student });
  } catch (error) {
    next(error);
  }
};

// ── POST /api/auth/student/forgot-password 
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

    const student = await Student.findOne({ email: email.toLowerCase() });
    if (!student) {
      // Don't reveal whether the email exists
      return res.status(200).json(genericResponse);
    }

    if (student.registrationType === "admin") {
      return res.status(200).json(genericResponse);
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString();

    student.resetCode = code;
    student.resetCodeExpires = Date.now() + 10 * 60 * 1000; 
    await student.save({ validateBeforeSave: false });

    sendResetCodeEmail(student.email, code).catch(() => {});

    res.status(200).json(genericResponse);
  } catch (error) {
    next(error);
  }
};

// ── POST /api/auth/student/verify-reset-code 
exports.verifyResetCode = async (req, res, next) => {
  try {
    const { email, code } = req.body;

    if (!email || !code) {
      return res.status(400).json({ success: false, message: "Email and code are required." });
    }

    const student = await Student.findOne({ email: email.toLowerCase() }).select(
      "+resetCode +resetCodeExpires"
    );

    if (
      !student ||
      !student.resetCode ||
      student.resetCode !== code ||
      !student.resetCodeExpires ||
      student.resetCodeExpires < Date.now()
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

// ── POST /api/auth/student/reset-password 
exports.resetPassword = async (req, res, next) => {
  try {
    const { email, code, newPassword, confirmPassword } = req.body;

    if (!email || !code || !newPassword || !confirmPassword) {
      return res.status(400).json({ success: false, message: "All fields are required." });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: "Passwords do not match." });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters.",
      });
    }

    const student = await Student.findOne({ email: email.toLowerCase() }).select(
      "+resetCode +resetCodeExpires"
    );

    if (
      !student ||
      student.registrationType === "admin" ||
      !student.resetCode ||
      student.resetCode !== code ||
      !student.resetCodeExpires ||
      student.resetCodeExpires < Date.now()
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired verification code.",
      });
    }

    student.password = newPassword;
    student.hasSetPassword = true;
    student.resetCode = undefined;
    student.resetCodeExpires = undefined;
    await student.save();

    res.status(200).json({ success: true, message: "Password reset successfully." });
  } catch (error) {
    next(error);
  }
};
