const Admin = require("../models/Admin.model");
const { sendAdminWelcomeEmail } = require("../utils/mailer.util");

const generateTempPassword = () => {
  return "GFA@" + Math.random().toString(36).slice(2, 8).toUpperCase();
};


exports.getAllAdmins = async (req, res, next) => {
  try {
    const admins = await Admin.find().sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: admins.length, data: admins });
  } catch (error) {
    next(error);
  }
};


exports.createAdmin = async (req, res, next) => {
  try {
    const { name, email, role, subjects, classes } = req.body;

    const tempPwd = generateTempPassword();

    const admin = await Admin.create({
      name,
      email,
      role: role || "teacher",
      subjects: subjects || [],
      classes: classes || [],
      tempPassword: tempPwd, 
      hasSetPassword: false,
    });

    sendAdminWelcomeEmail(admin, tempPwd).catch(() => {});

    res.status(201).json({
      success: true,
      message: "Admin created and a welcome email has been sent with their login details.",
      data: admin,
      tempPassword: tempPwd,
    });
  } catch (error) {
    next(error);
  }
};

exports.getAdmin = async (req, res, next) => {
  try {
    const admin = await Admin.findById(req.params.id);
    if (!admin) {
      return res.status(404).json({ success: false, message: "Admin not found." });
    }
    res.status(200).json({ success: true, data: admin });
  } catch (error) {
    next(error);
  }
};

exports.updateAdmin = async (req, res, next) => {
  try {
    const { name, subjects, classes, status, role } = req.body;

    if (req.userRole === "teacher") {
      return res.status(403).json({
        success: false,
        message: "Teachers cannot update admin accounts.",
      });
    }

    const admin = await Admin.findByIdAndUpdate(
      req.params.id,
      { name, subjects, classes, status, role },
      { new: true, runValidators: true }
    );

    if (!admin) {
      return res.status(404).json({ success: false, message: "Admin not found." });
    }

    res.status(200).json({ success: true, data: admin });
  } catch (error) {
    next(error);
  }
};

exports.deleteAdmin = async (req, res, next) => {
  try {
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own account.",
      });
    }

    const admin = await Admin.findByIdAndDelete(req.params.id);
    if (!admin) {
      return res.status(404).json({ success: false, message: "Admin not found." });
    }

    res.status(200).json({ success: true, message: "Admin deleted successfully." });
  } catch (error) {
    next(error);
  }
};

exports.resetAdminPassword = async (req, res, next) => {
  try {
    const admin = await Admin.findById(req.params.id);
    if (!admin) {
      return res.status(404).json({ success: false, message: "Admin not found." });
    }

    const tempPwd = generateTempPassword();
    admin.tempPassword = tempPwd;
    admin.hasSetPassword = false;
    admin.password = undefined;
    await admin.save();

    res.status(200).json({
      success: true,
      message: "Password reset. Share the new temp password with the admin.",
      tempPassword: tempPwd,
    });
  } catch (error) {
    next(error);
  }
};
