const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const adminSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      maxlength: [100, "Name cannot exceed 100 characters"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Please enter a valid email"],
    },
    password: {
      type: String,
      minlength: [8, "Password must be at least 8 characters"],
      select: false, 
    },
    role: {
      type: String,
      enum: ["superadmin", "teacher"],
      default: "teacher",
    },
    subjects: {
      type: [String],
      default: [],
    },
    classes: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },

    hasSetPassword: {
      type: Boolean,
      default: false,
    },

    // Marks the single admin account whose email/password are kept in
    // sync with SUPERADMIN_EMAIL / SUPERADMIN_PASSWORD in the backend
    // .env file (see utils/envAdminSync.util.js). Internal bookkeeping
    // only — never returned in API responses.
    isEnvSuperAdmin: {
      type: Boolean,
      default: false,
      select: false,
    },
 
    tempPassword: {
      type: String,
      select: false,
    },
    passwordChangedAt: Date,
    resetPasswordToken: String,
    resetPasswordExpires: Date,
  },
  {
    timestamps: true,
  }
);

// ── Hash password before saving
adminSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, 12);
  this.passwordChangedAt = Date.now() - 1000;
});

adminSchema.pre("save", async function () {
  if (!this.isModified("tempPassword") || !this.tempPassword) return;
  this.tempPassword = await bcrypt.hash(this.tempPassword, 12);
});

adminSchema.methods.comparePassword = async function (enteredPassword, storedHash) {
  return bcrypt.compare(enteredPassword, storedHash);
};

adminSchema.methods.changedPasswordAfter = function (jwtTimestamp) {
  if (this.passwordChangedAt) {
    const changedAt = parseInt(this.passwordChangedAt.getTime() / 1000, 10);
    return jwtTimestamp < changedAt;
  }
  return false;
};

module.exports = mongoose.model("Admin", adminSchema);
