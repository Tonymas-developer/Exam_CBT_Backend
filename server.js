const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
// const mongoSanitize = require("express-mongo-sanitize");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");

const connectDB = require("./config/db");
const errorHandler = require("./middleware/errorHandler");
const syncSuperAdminFromEnv = require("./utils/envAdminSync.util");

dotenv.config();

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled Promise Rejection:", reason);
});

process.on("uncaughtException", (err) => {
  console.error("Uncaught Exception — shutting down:", err);
  process.exit(1);
});

const app = express();

// 1. Set secure HTTP headers
app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  }),
);

// 3. Rate limiting — prevent brute-force & DDoS. The general API-wide
// limiter below is optional; the important one (login/password/OTP
// endpoints) lives in middleware/rateLimit.middleware.js and is applied
// directly on those routes in adminAuth.routes.js, studentAuth.routes.js,
// and exam.routes.js.
// const limiter = rateLimit({
//   windowMs: 15 * 60 * 1000, // 15 minutes
//   max: 100, // max 100 requests per window per IP
//   message: {
//     success: false,
//     message: "Too many requests. Please try again later.",
//   },
// });
// app.use("/api", limiter);

// 4. Body parsing
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true, limit: "10kb" }));

app.use(cookieParser());

// 5. Sanitize data — prevent NoSQL injection (e.g. { "$gt": "" })
// app.use(mongoSanitize());

// 6. HTTP request logger (dev only)
if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}

app.use("/api/auth/admin", require("./routes/adminAuth.routes"));
app.use("/api/auth/student", require("./routes/studentAuth.routes"));
app.use("/api/admins", require("./routes/admin.routes"));
app.use("/api/students", require("./routes/student.routes"));
app.use("/api/exams", require("./routes/exam.routes"));
app.use("/api/questions", require("./routes/question.routes"));
app.use("/api/results", require("./routes/result.routes"));
app.use("/api/subjects", require("./routes/subject.routes"));
app.use("/api/ca-settings", require("./routes/caSetting.routes"));

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "GFA CBT API is running",
    env: process.env.NODE_ENV,
  });
});

// ── 404 handler (unknown routes)
app.use((req, res) => {
  res
    .status(404)
    .json({ success: false, message: `Route ${req.originalUrl} not found` });
});

// ── Global error handler
app.use(errorHandler);

connectDB().then(async () => {
  try {
    await syncSuperAdminFromEnv();
  } catch (err) {
    console.error("Superadmin env sync failed:", err.message);
  }

  try {
    const Subject = require("./models/Subject.model");
    const count = await Subject.countDocuments();
    if (count === 0) {
      const DEFAULT_SUBJECTS = [
        "Mathematics",
        "English Language",
        "Basic Science",
        "Basic Technology",
        "Social Studies",
        "Civic Education",
        "Computer Studies",
        "Agricultural Science",
        "Business Studies",
        "Home Economics",
        "French",
        "Physical Education",
      ];
      await Subject.insertMany(DEFAULT_SUBJECTS.map((name) => ({ name })));
      console.log(`Seeded ${DEFAULT_SUBJECTS.length} default subjects.`);
    }
  } catch (err) {
    console.error("Subject seed skipped:", err.message);
  }

  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT} [${process.env.NODE_ENV}]`);
  });
});
