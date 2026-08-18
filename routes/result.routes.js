const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/auth.middleware");
const {
  submitExam,
  getResults,
  getResult,
  gradeResult,
  updateCAScores,
} = require("../controllers/result.controller");

router.use(protect);

// Students submit; admins view
router.post("/submit",   authorize("student"), submitExam);
router.get("/",          getResults);
router.get("/:id",       getResult);
router.put("/:id/grade", authorize("superadmin", "teacher"), gradeResult);
router.put("/:id/ca",    authorize("superadmin", "teacher"), updateCAScores);

module.exports = router;
