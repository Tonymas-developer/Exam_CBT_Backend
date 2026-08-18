const mongoose = require("mongoose");

const examSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Exam title is required"],
      trim: true,
      maxlength: [200, "Title cannot exceed 200 characters"],
    },
    subject: {
      type: String,
      required: [true, "Subject is required"],
    },
    class: {
      type: String,
      required: [true, "Class is required"],
    },
    term: {
      type: String,
      required: [true, "Term is required"],
      enum: ["1st Term", "2nd Term", "3rd Term"],
    },
    // Duration in minutes
    duration: {
      type: Number,
      required: [true, "Duration is required"],
      min: [1, "Duration must be at least 1 minute"],
    },
    type: {
      type: String,
      enum: ["objectives", "theory", "objectives+theory"],
      default: "objectives",
    },
    status: {
      type: String,
      enum: ["draft", "published", "closed"],
      default: "draft",
    },
    instructions: {
      type: [String],
      default: [
        "Answer all questions carefully.",
        "Navigate with Previous/Next buttons.",
        "Answers are saved automatically.",
        "Exam auto-submits when time expires.",
        "No retakes once submitted.",
      ],
    },
    // Admin who created this exam
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      required: true,
    },
    totalMarks: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

examSchema.virtual("questions", {
  ref: "Question",
  localField: "_id",
  foreignField: "exam",
});

module.exports = mongoose.model("Exam", examSchema);
