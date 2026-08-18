const Subject = require("../models/Subject.model");

// ── GET /api/subjects
exports.getAllSubjects = async (req, res, next) => {
  try {
    const subjects = await Subject.find().sort({ name: 1 });
    res.status(200).json({ success: true, count: subjects.length, data: subjects });
  } catch (error) {
    next(error);
  }
};

// ── POST /api/subjects
exports.createSubject = async (req, res, next) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: "Subject name is required." });
    }

    const existing = await Subject.findOne({ name: name.trim() });
    if (existing) {
      return res.status(400).json({ success: false, message: "That subject already exists." });
    }

    const subject = await Subject.create({ name: name.trim() });
    res.status(201).json({ success: true, data: subject });
  } catch (error) {
    next(error);
  }
};

// ── DELETE /api/subjects/:id 
exports.deleteSubject = async (req, res, next) => {
  try {
    const subject = await Subject.findByIdAndDelete(req.params.id);
    if (!subject) {
      return res.status(404).json({ success: false, message: "Subject not found." });
    }
    res.status(200).json({ success: true, message: "Subject deleted." });
  } catch (error) {
    next(error);
  }
};
