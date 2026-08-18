const Admin = require("../models/Admin.model");

/**
 * Keeps a single admin account's login credentials in sync with
 * SUPERADMIN_NAME / SUPERADMIN_EMAIL / SUPERADMIN_PASSWORD in the
 * backend .env file. Runs once at server startup (after the DB
 * connects), so the workflow is: edit .env → restart the server →
 * the new email/password work for /admin login immediately.
 *
 * The account is tracked internally by a stable `isEnvSuperAdmin`
 * flag rather than by matching email, so changing SUPERADMIN_EMAIL
 * in .env still finds and updates the right account instead of
 * creating a duplicate.
 */
async function syncSuperAdminFromEnv() {
  const email = (process.env.SUPERADMIN_EMAIL || "").toLowerCase().trim();
  const password = process.env.SUPERADMIN_PASSWORD || "";
  const name = (process.env.SUPERADMIN_NAME || "Super Admin").trim();

  if (!email || !password) {
    console.log(
      "SUPERADMIN_EMAIL / SUPERADMIN_PASSWORD not set in .env — skipping admin sync."
    );
    return;
  }

  if (password.length < 8) {
    console.error(
      "SUPERADMIN_PASSWORD in .env is shorter than 8 characters — skipping admin sync."
    );
    return;
  }

  let admin = await Admin.findOne({ isEnvSuperAdmin: true }).select(
    "+password +isEnvSuperAdmin"
  );

  if (!admin) {
    // First run after this feature was added (or a fresh install):
    // adopt an existing admin with the matching email if one exists,
    // otherwise create a brand-new superadmin.
    admin = await Admin.findOne({ email }).select("+password +isEnvSuperAdmin");
    if (admin) {
      admin.isEnvSuperAdmin = true;
    } else {
      admin = new Admin({
        name,
        email,
        role: "superadmin",
        status: "active",
        hasSetPassword: true,
        isEnvSuperAdmin: true,
      });
    }
  }

  let changed = admin.isNew;

  if (admin.email !== email) {
    admin.email = email;
    changed = true;
  }
  if (admin.name !== name) {
    admin.name = name;
    changed = true;
  }
  if (admin.role !== "superadmin") {
    admin.role = "superadmin";
    changed = true;
  }
  if (admin.status !== "active") {
    admin.status = "active";
    changed = true;
  }
  if (!admin.hasSetPassword) {
    admin.hasSetPassword = true;
    changed = true;
  }

  const passwordMatches = admin.password
    ? await admin.comparePassword(password, admin.password)
    : false;
  if (!passwordMatches) {
    admin.password = password; // hashed by the pre-save hook
    changed = true;
  }

  if (changed) {
    await admin.save();
    console.log(`✓ Superadmin synced from .env (${email}).`);
  }
}

module.exports = syncSuperAdminFromEnv;
