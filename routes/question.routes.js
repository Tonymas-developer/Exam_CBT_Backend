const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/auth.middleware");
const {
  getQuestions,
  createQuestion,
  updateQuestion,
  deleteQuestion,
} = require("../controllers/question.controller");

router.use(protect);

router.route("/")
  .get(getQuestions)                                        
  .post(authorize("superadmin", "teacher"), createQuestion);

router.route("/:id")
  .put(authorize("superadmin", "teacher"),    updateQuestion)
  .delete(authorize("superadmin", "teacher"), deleteQuestion);

module.exports = router;
