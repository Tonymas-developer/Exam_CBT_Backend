const nodemailer = require("nodemailer");

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;

  if (
    !process.env.SMTP_HOST ||
    !process.env.SMTP_USER ||
    !process.env.SMTP_PASS
  ) {
    console.warn(
      "⚠️  SMTP env vars are not fully set — emails will be logged to the console instead of sent.",
    );
    return null;
  }

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 465,
    secure: Number(process.env.SMTP_PORT) !== 587,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  return transporter;
}

async function sendMail({ to, subject, html, text }) {
  const t = getTransporter();

  if (!t) {
    console.log(
      `\n📧 [EMAIL NOT SENT — SMTP not configured]\nTo: ${to}\nSubject: ${subject}\n${text}\n`,
    );
    return { sent: false };
  }

  try {
    await t.sendMail({
      from: process.env.EMAIL_FROM || `"GFA CBT" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html,
      text,
    });
    return { sent: true };
  } catch (error) {
    console.error("✉️  Failed to send email:", error.message);
    return { sent: false, error: error.message };
  }
}

// ── Welcome email (after successful self-registration) ────────────────
async function sendWelcomeEmail(student) {
  const subject = "Welcome to GFA CBT — Your account is ready";
  const text =
    `Hi ${student.fullName},\n\n` +
    `Welcome! Your GFA CBT account has been created successfully.\n\n` +
    `Name: ${student.fullName}\n` +
    `Email: ${student.email}\n` +
    `Registration Number: ${student.regNumber}\n` +
    `Class: ${student.class}\n\n` +
    `You can sign in with your email and the password you chose. Keep your registration number safe — ` +
    `your teacher/admin may ask for it.\n\n— GFA CBT Team`;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #2B2B2B;">
      <h2 style="color: #1B3A6B;">Welcome to GFA CBT, ${student.fullName.split(" ")[0]}! 🎉</h2>
      <p>Your account has been created successfully.</p>
      <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
        <tr>
          <td style="padding: 8px 0; color: #666;">Name</td>
          <td style="padding: 8px 0; font-weight: bold;">${student.fullName}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #666;">Email</td>
          <td style="padding: 8px 0; font-weight: bold;">${student.email}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #666;">Registration Number</td>
          <td style="padding: 8px 0; font-weight: bold; letter-spacing: 1px; color: #2E8B74;">${student.regNumber}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #666;">Class</td>
          <td style="padding: 8px 0; font-weight: bold;">${student.class}</td>
        </tr>
      </table>
      <p>You can sign in anytime with your email and the password you chose during registration.</p>
      <p style="color: #888; font-size: 13px;">Keep your registration number safe — your teacher or admin may ask you for it.</p>
    </div>
  `;

  return sendMail({ to: student.email, subject, html, text });
}

async function sendAdminWelcomeEmail(admin, tempPassword) {
  const loginUrl = `${process.env.CLIENT_URL || ""}/admin`;
  const roleLabel = admin.role === "superadmin" ? "Super Admin" : "Teacher";

  const subject = "Your GFA CBT staff account has been created";
  const text =
    `Hi ${admin.name},\n\n` +
    `A ${roleLabel} account has been created for you on GFA CBT.\n\n` +
    `Email: ${admin.email}\n` +
    `Temporary password: ${tempPassword}\n\n` +
    `Please sign in and change this password as soon as possible: ${loginUrl}\n\n` +
    `— GFA CBT Team`;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #2B2B2B;">
      <h2 style="color: #1B3A6B;">Welcome to GFA CBT, ${admin.name.split(" ")[0]}!</h2>
      <p>A <strong>${roleLabel}</strong> account has been created for you. Here are your sign-in details:</p>
      <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
        <tr>
          <td style="padding: 8px 0; color: #666;">Email</td>
          <td style="padding: 8px 0; font-weight: bold;">${admin.email}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #666;">Temporary Password</td>
          <td style="padding: 8px 0; font-weight: bold; letter-spacing: 1px; color: #2E8B74;">${tempPassword}</td>
        </tr>
      </table>
      <p style="margin: 20px 0;">
        <a href="${loginUrl}" style="background: #F2A83B; color: #2B2B2B; padding: 10px 20px; border-radius: 8px; text-decoration: none; font-weight: bold; display: inline-block;">
          Sign In to Admin Panel
        </a>
      </p>
      <p style="color: #888; font-size: 13px;">
        For security, please sign in and set a new password as soon as possible.
        If you weren't expecting this email, please contact your school administrator.
      </p>
    </div>
  `;

  return sendMail({ to: admin.email, subject, html, text });
}

// ── Password-reset verification code ────────────────────────────────
async function sendResetCodeEmail(email, code) {
  const subject = "Your GFA CBT password reset code";
  const text = `Your password reset code is: ${code}\n\nThis code expires in 10 minutes. If you didn't request this, you can ignore this email.`;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #2B2B2B;">
      <h2 style="color: #1B3A6B;">Password Reset Code</h2>
      <p>Use the code below to reset your password. It expires in 10 minutes.</p>
      <div style="font-size: 32px; font-weight: bold; letter-spacing: 8px; text-align: center; padding: 16px; background: #eaeff6; border-radius: 8px; margin: 16px 0; color: #1B3A6B;">
        ${code}
      </div>
      <p style="color: #888; font-size: 13px;">If you didn't request this, you can safely ignore this email.</p>
    </div>
  `;

  return sendMail({ to: email, subject, html, text });
}

async function sendStudentCredentialsEmail(student, tempPassword) {
  const subject = "Your GFA CBT account has been created";
  const text =
    `Hi ${student.fullName},\n\n` +
    `An account has been created for you on GFA CBT by your school.\n\n` +
    `Registration Number: ${student.regNumber}\n` +
    `Password: ${tempPassword}\n` +
    `Class: ${student.class}\n\n` +
    `Sign in with your registration number and this password. Only your school admin can change this password.\n\n— GFA CBT Team`;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #2B2B2B;">
      <h2 style="color: #1B3A6B;">Welcome to GFA CBT, ${student.fullName.split(" ")[0]}!</h2>
      <p>Your school has created an account for you. Here are your sign-in details:</p>
      <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
        <tr>
          <td style="padding: 8px 0; color: #666;">Registration Number</td>
          <td style="padding: 8px 0; font-weight: bold; letter-spacing: 1px; color: #2E8B74;">${student.regNumber}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #666;">Password</td>
          <td style="padding: 8px 0; font-weight: bold; letter-spacing: 1px; color: #2E8B74;">${tempPassword}</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #666;">Class</td>
          <td style="padding: 8px 0; font-weight: bold;">${student.class}</td>
        </tr>
      </table>
      <p style="color: #888; font-size: 13px;">Only your school's admin can change this password — there's no self-service reset for this account.</p>
    </div>
  `;

  return sendMail({ to: student.email, subject, html, text });
}

module.exports = {
  sendMail,
  sendWelcomeEmail,
  sendAdminWelcomeEmail,
  sendResetCodeEmail,
  sendStudentCredentialsEmail,
};
