const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/auth.middleware");
const { otpLimiter } = require("../middleware/rateLimit.middleware");
const {
  getAllExams,
  createExam,
  getExam,
  updateExam,
  deleteExam,
  generateExamCodes,
  getExamCodes,
  verifyIdentity,
} = require("../controllers/exam.controller");

// All routes require authentication
router.use(protect);

router.route("/")
  .get(getAllExams)                               
  .post(authorize("superadmin", "teacher"), createExam);

router.route("/:id")
  .get(getExam)
  .put(authorize("superadmin", "teacher"),  updateExam)
  .delete(authorize("superadmin", "teacher"), deleteExam);

router.post("/:id/generate-codes", authorize("superadmin", "teacher"), generateExamCodes);
router.get("/:id/codes",            authorize("superadmin", "teacher"), getExamCodes);
router.post("/:id/verify-identity",  authorize("student"), otpLimiter, verifyIdentity);

module.exports = router;
