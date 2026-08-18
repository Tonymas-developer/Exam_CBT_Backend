require("dotenv").config();
const mongoose = require("mongoose");
const Admin = require("../models/Admin.model");

const generateTempPassword = () => {
  return "GFA@" + Math.random().toString(36).slice(2, 8).toUpperCase();
};

async function main() {
  const name = process.env.SUPERADMIN_NAME || process.argv[2] || "Super Admin";
  const email = (process.env.SUPERADMIN_EMAIL || process.argv[3] || "admin@gfacbt.com")
    .toLowerCase()
    .trim();
  const fixedPassword = process.env.SUPERADMIN_PASSWORD || null;

  if (!process.env.MONGO_URI) {
    console.error("✗ MONGO_URI is not set in your .env file.");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log("Connected to MongoDB.");

  const existing = await Admin.findOne({ email });
  if (existing) {
    console.log(`\nAn admin with email "${email}" already exists (role: ${existing.role}).`);
    console.log("If you're locked out, use resetAdminPassword via another superadmin,");
    console.log("or delete this document manually and re-run this script.\n");
    await mongoose.disconnect();
    process.exit(0);
  }

  const tempPwd = fixedPassword || generateTempPassword();

  const admin = await Admin.create({
    name,
    email,
    role: "superadmin",
    ...(fixedPassword
      ? { password: fixedPassword, hasSetPassword: true }
      : { tempPassword: tempPwd, hasSetPassword: false }),
    status: "active",
  });

  console.log("\n✓ Superadmin created successfully!\n");
  console.log("  Name:            ", admin.name);
  console.log("  Email:           ", admin.email);
  console.log(`  ${fixedPassword ? "Password:        " : "Temp Password:   "}`, tempPwd);
  if (fixedPassword) {
    console.log("\nGo to /admin and sign in with the email + password above.");
  } else {
    console.log("\nGo to /admin, sign in with the email + temp password above,");
    console.log("and you'll be asked to set a permanent password.");
  }
  console.log("You can change this email any time afterwards from Settings in the admin panel.\n");

  await mongoose.disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error("✗ Failed to seed superadmin:", err.message);
  process.exit(1);
});
