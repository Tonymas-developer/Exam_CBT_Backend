const jwt = require("jsonwebtoken");
const Admin = require("../models/Admin.model");
const Student = require("../models/Student.model");

exports.protect = async (req, res, next) => {
  try {
    let token;

    if (req.headers.authorization?.startsWith("Bearer")) {
      token = req.headers.authorization.split(" ")[1];
    }
    // 2. Fallback: check httpOnly cookie
    else if (req.cookies?.token) {
      token = req.cookies.token;
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Not authenticated. Please log in.",
      });
    }

    // 3. Verify token signature and expiry
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      const msg =
        err.name === "TokenExpiredError"
          ? "Your session has expired. Please log in again."
          : "Invalid token. Please log in again.";
      return res.status(401).json({ success: false, message: msg });
    }

    // 4. Fetch the user based on role encoded in token
    let currentUser;

    if (decoded.role === "student") {
      currentUser = await Student.findById(decoded.id);
    } else {
      // superadmin or teacher
      currentUser = await Admin.findById(decoded.id).select(
        "+passwordChangedAt",
      );
    }

    if (!currentUser) {
      return res.status(401).json({
        success: false,
        message: "The user belonging to this token no longer exists.",
      });
    }

    // 5. Check if user changed password after token was issued
    if (
      decoded.role !== "student" &&
      currentUser.changedPasswordAfter &&
      currentUser.changedPasswordAfter(decoded.iat)
    ) {
      return res.status(401).json({
        success: false,
        message: "Password was recently changed. Please log in again.",
      });
    }

    // 6. Attach user and role to request for use in controllers
    req.user = currentUser;
    req.userRole = decoded.role;
    next();
  } catch (error) {
    next(error);
  }
};

// ── Authorize: restrict to specific roles ──────────────────────────
exports.authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.userRole)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. This action requires: ${roles.join(", ")} role.`,
      });
    }
    next();
  };
};

// ── Teacher scope guard: teachers can only access their own subjects/classes ──
exports.teacherScope = async (req, res, next) => {
  
  if (req.userRole === "superadmin") return next();

  req.isTeacher = true;
  next();
};
