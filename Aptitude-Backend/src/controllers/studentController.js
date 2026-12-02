const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const analyticsService = require('../services/analyticsService');

const getStudentAnalytics = asyncHandler(async (req, res) => {
  // Always scoped strictly to req.user._id (never trusting query/body studentId)
  const summary = await analyticsService.getStudentAnalyticsSummary(req.user._id);
  res.status(200).json({
    success: true,
    data: summary,
  });
});

const updateProfile = asyncHandler(async (req, res) => {
  const allowedUpdates = {};
  if (typeof req.body.name === 'string' && req.body.name.trim()) {
    allowedUpdates.name = req.body.name.trim();
  }
  if (typeof req.body.targetExam === 'string') {
    allowedUpdates.targetExam = req.body.targetExam.trim();
  }
  if (typeof req.body.college === 'string') {
    allowedUpdates.college = req.body.college.trim();
  }

  const updated = await User.findByIdAndUpdate(req.user._id, allowedUpdates, {
    new: true,
    runValidators: true,
  });

  res.status(200).json({
    success: true,
    data: { user: updated.toSafeJSON() },
  });
});

module.exports = {
  getStudentAnalytics,
  updateProfile,
};
