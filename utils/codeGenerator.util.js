const Student = require("../models/Student.model");
const ExamCode = require("../models/ExamCode.model");

const generateRegNumber = async () => {
  const year = new Date().getFullYear().toString();
  let regNumber;
  let exists = true;

  while (exists) {
    const tail = Math.floor(100000 + Math.random() * 900000).toString(); // 6 digits
    regNumber = `${year}${tail}`;
    exists = await Student.findOne({ regNumber });
  }

  return regNumber;
};

const generateExamCode = async (examId) => {
  let code;
  let exists = true;

  while (exists) {
    code = Math.floor(100000 + Math.random() * 900000).toString(); // 6 digits
    exists = await ExamCode.findOne({ exam: examId, code });
  }

  return code;
};


const SAFE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; 
const generateStudentPassword = () => {
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += SAFE_CHARS[Math.floor(Math.random() * SAFE_CHARS.length)];
  }
  return `STU-${out}`;
};

module.exports = { generateRegNumber, generateExamCode, generateStudentPassword };
