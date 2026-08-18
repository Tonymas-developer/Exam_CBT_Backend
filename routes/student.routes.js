const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/auth.middleware");
const {
  getAllStudents,
  createStudent,
  getStudent,
  updateStudent,
  deleteStudent,
  resetStudentPassword,
} = require("../controllers/student.controller");

// All routes require admin login (superadmin or teacher)
router.use(protect);
router.use(authorize("superadmin", "teacher"));

router.route("/")
  .get(getAllStudents)
  .post(createStudent);

router.route("/:id")
  .get(getStudent)
  .put(updateStudent)
  .delete(authorize("superadmin"), deleteStudent);

router.post("/:id/reset-password", resetStudentPassword);

module.exports = router;
