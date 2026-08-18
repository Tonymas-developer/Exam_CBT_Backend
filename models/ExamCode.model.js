const mongoose = require("mongoose");

const examCodeSchema = new mongoose.Schema(
  {
    exam: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Exam",
      required: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },
    code: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
  },
  { timestamps: true }
);

examCodeSchema.index({ exam: 1, student: 1 }, { unique: true });

module.exports = mongoose.model("ExamCode", examCodeSchema);
