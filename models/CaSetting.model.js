const mongoose = require("mongoose");

const caItemSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "CA name is required."],
      trim: true,
      maxlength: [10, "CA name cannot exceed 10 characters."],
    },
    maxScore: {
      type: Number,
      required: [true, "Max score is required."],
      min: [1, "Max score must be at least 1."],
    },
  },
  { _id: false }
);

const caSettingSchema = new mongoose.Schema(
  {
    items: {
      type: [caItemSchema],
      default: () => defaultItems(),
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 1 && arr.length <= 8,
        message: "There must be between 1 and 8 CA columns.",
      },
    },
  },
  { timestamps: true }
);

function defaultItems() {
  return Array.from({ length: 6 }, (_, i) => ({ name: `CA${i + 1}`, maxScore: 10 }));
}

const CaSetting = mongoose.model("CaSetting", caSettingSchema);

CaSetting.getOrCreate = async function () {
  let doc = await CaSetting.findOne();
  if (!doc) {
    doc = await CaSetting.create({ items: defaultItems() });
  }
  return doc;
};

module.exports = CaSetting;
