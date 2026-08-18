const mongoose = require("mongoose");

const answerSchema = new mongoose.Schema({
  question: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Question",
    required: true,
  },
  selectedOption: Number,
  theoryResponse: String,
  marksAwarded: {
    type: Number,
    default: 0,
  },
  isCorrect: Boolean, 
});

const resultSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },
    exam: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Exam",
      required: true,
    },
    answers: [answerSchema],
    // Score summary
    totalScore: {
      type: Number,
      default: 0,
    },
    totalMarks: {
      type: Number,
      default: 0,
    },
    percentage: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ["pending", "graded"],
      default: "pending",
    },
    caScores: {
      type: [Number],
      default: [],
      validate: {
        validator: (arr) => arr.length <= 8,
        message: "There can be at most 8 CA score slots.",
      },
    },
    caTotal: {
      type: Number,
      default: 0,
    },
    
    average: {
      type: Number,
      default: null,
    },
    
    startedAt: {
      type: Date,
      default: Date.now,
    },
    submittedAt: Date,
    autoSubmitted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

resultSchema.index({ student: 1, exam: 1 }, { unique: true });

module.exports = mongoose.model("Result", resultSchema);
