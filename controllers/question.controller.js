const Question = require("../models/Question.model");
const Exam = require("../models/Exam.model");

// ── GET /api/questions
exports.getQuestions = async (req, res, next) => {
  try {
    const { examId } = req.query;
    if (!examId) {
      return res.status(400).json({ success: false, message: "examId query param is required." });
    }

    const exam = await Exam.findById(examId);
    if (!exam) {
      return res.status(404).json({ success: false, message: "Exam not found." });
    }

    let query = Question.find({ exam: examId }).sort({ order: 1 });

    if (req.userRole === "student") {
      if (exam.status !== "published") {
        return res.status(403).json({ success: false, message: "This exam is not available." });
      }
    } else if (req.userRole === "teacher") {
      if (exam.createdBy.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: "You can only view questions for your own exams." });
      }
      query = query.select("+correctOption +theoryAnswer");
    } else {
      query = query.select("+correctOption +theoryAnswer");
    }

    const questions = await query;
    res.status(200).json({ success: true, count: questions.length, data: questions });
  } catch (error) {
    next(error);
  }
};

// ── POST /api/questions
exports.createQuestion = async (req, res, next) => {
  try {
    const { examId, type, text, options, correctOption, theoryAnswer, marks, order } = req.body;

    const exam = await Exam.findById(examId);
    if (!exam) {
      return res.status(404).json({ success: false, message: "Exam not found." });
    }

    // Teachers can only add to their own exams
    if (req.userRole === "teacher" && exam.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "You can only edit your own exams." });
    }

    const question = await Question.create({
      exam: examId,
      type,
      text,
      options,
      correctOption,
      theoryAnswer,
      marks: marks || 2,
      order,
    });

    // Update exam's totalMarks
    await Exam.findByIdAndUpdate(examId, { $inc: { totalMarks: marks || 2 } });

    res.status(201).json({ success: true, data: question });
  } catch (error) {
    next(error);
  }
};

// ── PUT /api/questions/:id 
exports.updateQuestion = async (req, res, next) => {
  try {
    const question = await Question.findById(req.params.id).select("+correctOption +theoryAnswer");
    if (!question) {
      return res.status(404).json({ success: false, message: "Question not found." });
    }

    const exam = await Exam.findById(question.exam);
    if (req.userRole === "teacher" && exam.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "Access denied." });
    }

    const oldMarks = question.marks;
    const { type, text, options, correctOption, theoryAnswer, marks, order } = req.body;

    const updated = await Question.findByIdAndUpdate(
      req.params.id,
      { type, text, options, correctOption, theoryAnswer, marks, order },
      { new: true, runValidators: true, select: "+correctOption +theoryAnswer" }
    );

    if (marks && marks !== oldMarks) {
      const diff = marks - oldMarks;
      await Exam.findByIdAndUpdate(question.exam, { $inc: { totalMarks: diff } });
    }

    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

exports.deleteQuestion = async (req, res, next) => {
  try {
    const question = await Question.findById(req.params.id);
    if (!question) {
      return res.status(404).json({ success: false, message: "Question not found." });
    }

    const exam = await Exam.findById(question.exam);
    if (req.userRole === "teacher" && exam.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "Access denied." });
    }

    await Exam.findByIdAndUpdate(question.exam, { $inc: { totalMarks: -question.marks } });
    await question.deleteOne();

    res.status(200).json({ success: true, message: "Question deleted." });
  } catch (error) {
    next(error);
  }
};
