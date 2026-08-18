const Exam = require("../models/Exam.model");
const Question = require("../models/Question.model");
const Student = require("../models/Student.model");
const ExamCode = require("../models/ExamCode.model");
const { generateExamCode } = require("../utils/codeGenerator.util");

exports.getAllExams = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.class)  filter.class = req.query.class;
    if (req.query.term)   filter.term = req.query.term;
    if (req.query.status) filter.status = req.query.status;


    if (req.userRole === "teacher") {
      filter.createdBy = req.user._id;
    }

    if (req.userRole === "student") {
      filter.status = "published";
      filter.class = req.user.class;
    }

    const exams = await Exam.find(filter)
      .populate("createdBy", "name email")
      .sort({ createdAt: -1 });

    const examsWithCount = await Promise.all(
      exams.map(async (exam) => {
        const count = await Question.countDocuments({ exam: exam._id });
        return { ...exam.toObject(), questionCount: count };
      })
    );

    res.status(200).json({ success: true, count: exams.length, data: examsWithCount });
  } catch (error) {
    next(error);
  }
};

exports.createExam = async (req, res, next) => {
  try {
    const { title, subject, class: examClass, term, duration, type, instructions } = req.body;

    if (req.userRole === "teacher") {
      if (!req.user.subjects.includes(subject)) {
        return res.status(403).json({
          success: false,
          message: "You can only create exams for your assigned subjects.",
        });
      }
      if (!req.user.classes.includes(examClass)) {
        return res.status(403).json({
          success: false,
          message: "You can only create exams for your assigned classes.",
        });
      }
    }

    const exam = await Exam.create({
      title,
      subject,
      class: examClass,
      term,
      duration,
      type,
      instructions,
      createdBy: req.user._id,
    });

    res.status(201).json({ success: true, data: exam });
  } catch (error) {
    next(error);
  }
};

exports.getExam = async (req, res, next) => {
  try {
    const exam = await Exam.findById(req.params.id).populate("createdBy", "name");

    if (!exam) {
      return res.status(404).json({ success: false, message: "Exam not found." });
    }

    if (req.userRole === "student") {
      if (exam.status !== "published") {
        return res.status(403).json({ success: false, message: "This exam is not available." });
      }
      if (exam.class !== req.user.class) {
        return res.status(403).json({ success: false, message: "This exam is not for your class." });
      }
    }

    if (req.userRole === "teacher" && exam.createdBy._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "You can only view your own exams." });
    }

    res.status(200).json({ success: true, data: exam });
  } catch (error) {
    next(error);
  }
};

exports.updateExam = async (req, res, next) => {
  try {
    const exam = await Exam.findById(req.params.id);
    if (!exam) {
      return res.status(404).json({ success: false, message: "Exam not found." });
    }

    if (req.userRole === "teacher" && exam.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "You can only edit your own exams.",
      });
    }

    if (exam.status === "closed") {
      return res.status(400).json({
        success: false,
        message: "Cannot edit a closed exam.",
      });
    }

    const { title, subject, class: examClass, term, duration, type, instructions, status } =
      req.body;

    const updated = await Exam.findByIdAndUpdate(
      req.params.id,
      { title, subject, class: examClass, term, duration, type, instructions, status },
      { new: true, runValidators: true }
    );

    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

exports.deleteExam = async (req, res, next) => {
  try {
    const exam = await Exam.findById(req.params.id);
    if (!exam) {
      return res.status(404).json({ success: false, message: "Exam not found." });
    }

    if (req.userRole === "teacher" && exam.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "You can only delete your own exams." });
    }

    await Question.deleteMany({ exam: exam._id });
    await exam.deleteOne();

    res.status(200).json({ success: true, message: "Exam and all its questions deleted." });
  } catch (error) {
    next(error);
  }
};

exports.generateExamCodes = async (req, res, next) => {
  try {
    const exam = await Exam.findById(req.params.id);
    if (!exam) {
      return res.status(404).json({ success: false, message: "Exam not found." });
    }
    if (req.userRole === "teacher" && exam.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "You can only generate codes for your own exams." });
    }
    if (exam.status !== "published") {
      return res.status(400).json({ success: false, message: "Publish the exam before generating codes." });
    }

    const students = await Student.find({ class: exam.class }).select("_id");
    const existing = await ExamCode.find({ exam: exam._id }).select("student");
    const alreadyHave = new Set(existing.map((c) => c.student.toString()));

    const toCreate = students.filter((s) => !alreadyHave.has(s._id.toString()));

    let created = 0;
    for (const student of toCreate) {
      const code = await generateExamCode(exam._id);
      await ExamCode.create({ exam: exam._id, student: student._id, code });
      created += 1;
    }

    res.status(200).json({
      success: true,
      message: created > 0
        ? `Generated ${created} new code${created === 1 ? "" : "s"}.`
        : "Everyone eligible already has a code.",
      generated: created,
      totalEligible: students.length,
    });
  } catch (error) {
    next(error);
  }
};

exports.getExamCodes = async (req, res, next) => {
  try {
    const exam = await Exam.findById(req.params.id);
    if (!exam) {
      return res.status(404).json({ success: false, message: "Exam not found." });
    }
    if (req.userRole === "teacher" && exam.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "You can only view codes for your own exams." });
    }

    const students = await Student.find({ class: exam.class })
      .select("fullName email class")
      .sort({ fullName: 1 });
    const codes = await ExamCode.find({ exam: exam._id });
    const codeByStudent = new Map(codes.map((c) => [c.student.toString(), c.code]));

    const rows = students.map((s) => ({
      studentId: s._id,
      fullName: s.fullName,
      email: s.email,
      class: s.class,
      code: codeByStudent.get(s._id.toString()) || null,
    }));

    res.status(200).json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    next(error);
  }
};

exports.verifyIdentity = async (req, res, next) => {
  try {
    const { identifier, code } = req.body;

    if (!identifier || !identifier.trim() || !code || !code.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please enter your registration number or email, and your exam code.",
      });
    }

    const idVal = identifier.trim();
    const matchesSelf =
      (req.user.email && req.user.email.toLowerCase() === idVal.toLowerCase()) ||
      req.user.regNumber === idVal;

    if (!matchesSelf) {
      return res.status(400).json({
        success: false,
        message: "That doesn't match your account — enter your own registration number or email.",
      });
    }

    const record = await ExamCode.findOne({ exam: req.params.id, student: req.user._id });
    if (!record) {
      return res.status(400).json({
        success: false,
        message: "No access code has been generated for you yet — ask your teacher or principal.",
      });
    }

    if (record.code !== code.trim().toUpperCase()) {
      return res.status(401).json({ success: false, message: "Incorrect exam code. Please check and try again." });
    }

    res.status(200).json({ success: true, message: "Identity verified." });
  } catch (error) {
    next(error);
  }
};
