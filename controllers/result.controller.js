const Result = require("../models/Result.model");
const Exam = require("../models/Exam.model");
const Question = require("../models/Question.model");
const CaSetting = require("../models/CaSetting.model");

function attachPositions(results, metric) {
  const withScore = results
    .map((r) => ({ r, score: metric(r) }))
    .sort((a, b) => b.score - a.score);

  let lastScore = null;
  let lastPosition = 0;
  withScore.forEach((entry, idx) => {
    if (entry.score === null || entry.score === undefined || Number.isNaN(entry.score)) {
      entry.r.position = null;
      return;
    }
    if (entry.score !== lastScore) {
      lastPosition = idx + 1;
      lastScore = entry.score;
    }
    entry.r.position = lastPosition;
  });
  return results;
}

exports.submitExam = async (req, res, next) => {
  try {
    const { examId, answers, autoSubmitted } = req.body;

    const exam = await Exam.findById(examId);
    if (!exam) {
      return res.status(404).json({ success: false, message: "Exam not found." });
    }

    if (exam.status !== "published") {
      return res.status(400).json({ success: false, message: "This exam is not active." });
    }

    const existingResult = await Result.findOne({ student: req.user._id, exam: examId });
    if (existingResult) {
      return res.status(400).json({
        success: false,
        message: "You have already submitted this exam.",
      });
    }

    const questions = await Question.find({ exam: examId }).select("+correctOption");

    let totalScore = 0;
    const processedAnswers = answers.map((ans) => {
      const question = questions.find((q) => q._id.toString() === ans.questionId);
      if (!question) return null;

      let marksAwarded = 0;
      let isCorrect = false;

      if (question.type === "objective") {
        isCorrect = ans.selectedOption === question.correctOption;
        marksAwarded = isCorrect ? question.marks : 0;
        totalScore += marksAwarded;
      }

      return {
        question: question._id,
        selectedOption: ans.selectedOption,
        theoryResponse: ans.theoryResponse,
        marksAwarded,
        isCorrect,
      };
    }).filter(Boolean);

    const totalMarks = exam.totalMarks;
    const percentage = totalMarks > 0 ? Math.round((totalScore / totalMarks) * 100) : 0;

    // Determine status: if exam has theory, needs manual marking
    const hasTheory = exam.type === "theory" || exam.type === "objectives+theory";
    const status = hasTheory ? "pending" : "graded";

    const result = await Result.create({
      student: req.user._id,
      exam: examId,
      answers: processedAnswers,
      totalScore,
      totalMarks,
      percentage,
      status,
      submittedAt: new Date(),
      autoSubmitted: autoSubmitted || false,
    });

    res.status(201).json({
      success: true,
      message: hasTheory
        ? "Exam submitted. Awaiting marking for theory answers."
        : "Exam submitted and graded.",
      data: {
        totalScore,
        totalMarks,
        percentage,
        status,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ── GET /api/results
exports.getResults = async (req, res, next) => {
  try {
    const filter = {};

    if (req.userRole === "student") {
      filter.student = req.user._id;
    } else {
      // Admins can filter by exam or student
      if (req.query.examId)   filter.exam = req.query.examId;
      if (req.query.studentId) filter.student = req.query.studentId;
    }

    const results = await Result.find(filter)
      .populate("student", "fullName class admissionNo regNumber")
      .populate("exam", "title subject class term totalMarks")
      .sort({ submittedAt: -1 });

    let data = results.map((r) => r.toObject());
    if (req.query.examId) {
      data = attachPositions(
        data,
        (r) => (r.average !== null && r.average !== undefined ? r.average : r.totalScore)
      );
    }

    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    next(error);
  }
};

// ── GET /api/results/:id
exports.getResult = async (req, res, next) => {
  try {
    const result = await Result.findById(req.params.id)
      .populate("student", "fullName class")
      .populate("exam", "title subject")
      .populate("answers.question", "text options type marks");

    if (!result) {
      return res.status(404).json({ success: false, message: "Result not found." });
    }

    // Students can only view their own results
    if (req.userRole === "student" && result.student._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "Access denied." });
    }

    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

exports.updateCAScores = async (req, res, next) => {
  try {
    const { caScores } = req.body;
    const caSetting = await CaSetting.getOrCreate();
    const expectedLength = caSetting.items.length;

    if (!Array.isArray(caScores) || caScores.length !== expectedLength) {
      return res.status(400).json({
        success: false,
        message: `caScores must be an array of exactly ${expectedLength} number${expectedLength === 1 ? "" : "s"} (matching the current CA settings).`,
      });
    }

    for (let i = 0; i < caScores.length; i++) {
      const n = caScores[i];
      const { name, maxScore } = caSetting.items[i];
      if (typeof n !== "number" || Number.isNaN(n) || n < 0) {
        return res.status(400).json({
          success: false,
          message: `Each CA score must be a non-negative number (${name}).`,
        });
      }
      if (n > maxScore) {
        return res.status(400).json({
          success: false,
          message: `${name} cannot exceed its max score of ${maxScore}.`,
        });
      }
    }

    const result = await Result.findById(req.params.id);
    if (!result) {
      return res.status(404).json({ success: false, message: "Result not found." });
    }

    const caTotal = caScores.reduce((sum, n) => sum + n, 0);

    result.caScores = caScores;
    result.caTotal = caTotal;
    result.average = Math.round(((result.totalScore + caTotal) / 2) * 100) / 100;

    await result.save();

    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

// ── PUT /api/results/:id/grade 
exports.gradeResult = async (req, res, next) => {
  try {
    const { grades } = req.body;

    const result = await Result.findById(req.params.id);
    if (!result) {
      return res.status(404).json({ success: false, message: "Result not found." });
    }

    let newTotalScore = 0;

    result.answers = result.answers.map((ans) => {
      const grade = grades.find((g) => g.answerId === ans._id.toString());
      if (grade) {
        ans.marksAwarded = grade.marksAwarded;
      }
      newTotalScore += ans.marksAwarded;
      return ans;
    });

    result.totalScore = newTotalScore;
    result.percentage =
      result.totalMarks > 0 ? Math.round((newTotalScore / result.totalMarks) * 100) : 0;
    result.status = "graded";
    if (result.caTotal) {
      result.average = Math.round(((result.totalScore + result.caTotal) / 2) * 100) / 100;
    }
    await result.save();

    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};
