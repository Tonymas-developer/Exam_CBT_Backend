const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/auth.middleware");
const {
  getAllSubjects,
  createSubject,
  deleteSubject,
} = require("../controllers/subject.controller");

// All routes require an authenticated admin/teacher
router.use(protect);
router.use(authorize("superadmin", "teacher"));

router.route("/")
  .get(getAllSubjects)
  .post(authorize("superadmin"), createSubject);

router.delete("/:id", authorize("superadmin"), deleteSubject);

module.exports = router;
