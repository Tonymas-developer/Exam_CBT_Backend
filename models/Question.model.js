const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
  {
    exam: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Exam",
      required: [true, "Exam reference is required"],
    },
    type: {
      type: String,
      enum: ["objective", "theory"],
      required: [true, "Question type is required"],
    },
    text: {
      type: String,
      required: [true, "Question text is required"],
      trim: true,
    },
    options: {
      type: [String],
      validate: {
        validator: function (val) {
          if (this.type === "objective") return val && val.length >= 2;
          return true;
        },
        message: "Objective questions must have at least 2 options",
      },
    },

    correctOption: {
      type: Number,
      validate: {
        validator: function (val) {
          if (this.type === "objective") return val !== undefined && val >= 0;
          return true;
        },
        message: "Correct option index is required for objective questions",
      },
      select: false, 
    },
    theoryAnswer: {
      type: String,
      select: false, 
    },
    marks: {
      type: Number,
      required: [true, "Marks are required"],
      min: [1, "Marks must be at least 1"],
      default: 2,
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

questionSchema.index({ exam: 1, order: 1 });

module.exports = mongoose.model("Question", questionSchema);
