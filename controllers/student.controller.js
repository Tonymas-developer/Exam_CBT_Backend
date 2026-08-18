const Student = require("../models/Student.model");
const {
  generateRegNumber,
  generateStudentPassword,
} = require("../utils/codeGenerator.util");
const { sendStudentCredentialsEmail } = require("../utils/mailer.util");

// ── GET /api/students
exports.getAllStudents = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.class) filter.class = req.query.class;
    if (req.query.term) filter.term = req.query.term;

    if (req.userRole === "teacher") {
      const allowedClasses = req.user.classes || [];
      filter.class = { $in: allowedClasses };
    }

    const students = await Student.find(filter).sort({ fullName: 1 });
    res
      .status(200)
      .json({ success: true, count: students.length, data: students });
  } catch (error) {
    next(error);
  }
};

// ── POST /api/students
exports.createStudent = async (req, res, next) => {
  try {
    const {
      fullName,
      email,
      phone,
      class: studentClass,
      term,
      admissionNo,
    } = req.body;

    if (!fullName || !fullName.trim() || !studentClass) {
      return res.status(400).json({
        success: false,
        message: "Full name and class are required.",
      });
    }

    if (
      req.userRole === "teacher" &&
      !(req.user.classes || []).includes(studentClass)
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only register students into your assigned classes.",
      });
    }

    const regNumber = await generateRegNumber();
    const tempPwd = generateStudentPassword();

    const student = await Student.create({
      fullName,
      email: email && email.trim() ? email.trim() : undefined,
      phone,
      class: studentClass,
      term,
      admissionNo,
      regNumber,
      password: tempPwd,
      hasSetPassword: true,
      registrationType: "admin",
    });

    if (student.email) {
      sendStudentCredentialsEmail(student, tempPwd).catch(() => {});
    }

    student.password = undefined;

    res.status(201).json({
      success: true,
      message:
        "Student registered. Share the registration number and password with them — only an admin can change this password later.",
      data: student,
      regNumber,
      tempPassword: tempPwd,
    });
  } catch (error) {
    next(error);
  }
};

// ── GET /api/students/:id
exports.getStudent = async (req, res, next) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) {
      return res
        .status(404)
        .json({ success: false, message: "Student not found." });
    }
    res.status(200).json({ success: true, data: student });
  } catch (error) {
    next(error);
  }
};

// ── PUT /api/students/:id
exports.updateStudent = async (req, res, next) => {
  try {
    const {
      fullName,
      email,
      phone,
      class: studentClass,
      term,
      admissionNo,
      status,
    } = req.body;

    const existing = await Student.findById(req.params.id);
    if (!existing) {
      return res
        .status(404)
        .json({ success: false, message: "Student not found." });
    }

    if (req.userRole === "teacher") {
      const allowedClasses = req.user.classes || [];
      
      if (!allowedClasses.includes(existing.class)) {
        return res.status(403).json({
          success: false,
          message: "You can only manage students in your assigned classes.",
        });
      }
      if (studentClass && !allowedClasses.includes(studentClass)) {
        return res.status(403).json({
          success: false,
          message: "You can only assign students to your assigned classes.",
        });
      }
    }

    const student = await Student.findByIdAndUpdate(
      req.params.id,
      {
        fullName,
        email,
        phone,
        class: studentClass,
        term,
        admissionNo,
        status,
      },
      { new: true, runValidators: true },
    );

    res.status(200).json({ success: true, data: student });
  } catch (error) {
    next(error);
  }
};

// ── DELETE /api/students/:id
exports.deleteStudent = async (req, res, next) => {
  try {
    const student = await Student.findByIdAndDelete(req.params.id);
    if (!student) {
      return res
        .status(404)
        .json({ success: false, message: "Student not found." });
    }
    res.status(200).json({ success: true, message: "Student deleted." });
  } catch (error) {
    next(error);
  }
};

// ── POST /api/students/:id/reset-password
exports.resetStudentPassword = async (req, res, next) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) {
      return res
        .status(404)
        .json({ success: false, message: "Student not found." });
    }

    if (
      req.userRole === "teacher" &&
      !(req.user.classes || []).includes(student.class)
    ) {
      return res.status(403).json({
        success: false,
        message:
          "You can only reset passwords for students in your assigned classes.",
      });
    }

    if (student.registrationType !== "admin") {
      return res.status(403).json({
        success: false,
        message:
          'This student registered themselves — only they can reset their password, using "Forgot Password" on the login page.',
      });
    }

    const tempPwd = generateStudentPassword();
    student.password = tempPwd;
    student.hasSetPassword = true;
    await student.save();

    res.status(200).json({
      success: true,
      message: "Password reset. Share the new password with the student.",
      tempPassword: tempPwd,
    });
  } catch (error) {
    next(error);
  }
};
