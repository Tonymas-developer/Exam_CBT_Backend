const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/auth.middleware");
const {
  getAllAdmins,
  createAdmin,
  getAdmin,
  updateAdmin,
  deleteAdmin,
  resetAdminPassword,
} = require("../controllers/admin.controller");

// All routes below require login AND superadmin role
router.use(protect);
router.use(authorize("superadmin"));

router.route("/")
  .get(getAllAdmins)
  .post(createAdmin);

router.route("/:id")
  .get(getAdmin)
  .put(updateAdmin)
  .delete(deleteAdmin);

router.post("/:id/reset-password", resetAdminPassword);

module.exports = router;
