const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const studentSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, "Full name is required"],
      trim: true,
      maxlength: [100, "Name cannot exceed 100 characters"],
    },
    
    email: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Please enter a valid email"],
    },
    phone: {
      type: String,
      trim: true,
    },
    
    registrationType: {
      type: String,
      enum: ["self", "admin"],
      default: "self",
    },
    admissionNo: {
      type: String,
      unique: true,
      sparse: true, 
      trim: true,
    },
    class: {
      type: String,
      required: [true, "Class is required"],
    },
    
    term: {
      type: String,
      enum: ["1st Term", "2nd Term", "3rd Term"],
      default: "1st Term",
    },
   
    regNumber: {
      type: String,
      required: true,
      unique: true,
      match: [/^\d{10}$/, "Registration number must be exactly 10 digits."],
    },
    password: {
      type: String,
      minlength: [6, "Password must be at least 6 characters"],
      select: false,
    },
    hasSetPassword: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
    passwordChangedAt: Date,
    resetCode: {
      type: String,
      select: false,
    },
    resetCodeExpires: {
      type: Date,
      select: false,
    },
  },
  {
    timestamps: true,
  },
);

studentSchema.pre("save", async function () {
  if (!this.isModified("password") || !this.password) return;
  this.password = await bcrypt.hash(this.password, 12);
  this.passwordChangedAt = Date.now() - 1000;
});

studentSchema.methods.comparePassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model("Student", studentSchema);
