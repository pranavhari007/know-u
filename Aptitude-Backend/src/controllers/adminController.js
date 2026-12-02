const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const analyticsService = require('../services/analyticsService');
const AppError = require('../utils/AppError');

const getOverview = asyncHandler(async (_req, res) => {
  const stats = await analyticsService.getAdminOverviewStats();
  res.status(200).json({ success: true, data: stats });
});

const listStudents = asyncHandler(async (_req, res) => {
  const students = await User.find({ role: 'student' })
    .select('-passwordHash')
    .sort({ createdAt: -1 })
    .limit(100);

  res.status(200).json({
    success: true,
    data: students.map((s) => s.toSafeJSON()),
  });
});

const toggleStudentStatus = asyncHandler(async (req, res) => {
  const student = await User.findOne({ _id: req.params.id, role: 'student' });
  if (!student) throw new AppError('Student not found.', 404);
  student.isActive = !student.isActive;
  await student.save();
  res.status(200).json({ success: true, data: student.toSafeJSON() });
});

module.exports = {
  getOverview,
  listStudents,
  toggleStudentStatus,
};
