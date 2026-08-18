const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/auth.middleware");
const { getCaSettings, updateCaSettings } = require("../controllers/caSetting.controller");

router.use(protect);
router.use(authorize("superadmin", "teacher"));

router.route("/")
  .get(getCaSettings)
  .put(authorize("superadmin"), updateCaSettings);

module.exports = router;
