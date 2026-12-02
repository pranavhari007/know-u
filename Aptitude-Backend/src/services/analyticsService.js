const Category = require('../models/Category');
const Topic = require('../models/Topic');
const Question = require('../models/Question');
const MockTest = require('../models/MockTest');
const User = require('../models/User');
const TestAttempt = require('../models/TestAttempt');

async function getAdminOverviewStats() {
  const [
    totalStudents,
    totalCategories,
    totalTopics,
    totalQuestions,
    totalMockTests,
    totalAttempts,
    difficultyBreakdown,
  ] = await Promise.all([
    User.countDocuments({ role: 'student' }),
    Category.countDocuments({ isActive: true }),
    Topic.countDocuments({ isActive: true }),
    Question.countDocuments({ status: 'published' }),
    MockTest.countDocuments({ isPublished: true }),
    TestAttempt.countDocuments({}),
    Question.aggregate([
      { $group: { _id: '$difficulty', count: { $sum: 1 } } },
    ]),
  ]);

  return {
    counts: {
      totalStudents,
      totalCategories,
      totalTopics,
      totalQuestions,
      totalMockTests,
      totalAttempts,
    },
    difficultyBreakdown: difficultyBreakdown.reduce((acc, item) => {
      acc[item._id] = item.count;
      return acc;
    }, {}),
  };
}

async function getStudentAnalyticsSummary(studentId) {
  const attempts = await TestAttempt.find({ student: studentId, status: 'submitted' })
    .populate('mockTest', 'title durationMinutes totalMarks')
    .sort({ createdAt: -1 })
    .limit(20);

  return {
    hasRealAttempts: attempts.length > 0,
    attempts,
  };
}

module.exports = {
  getAdminOverviewStats,
  getStudentAnalyticsSummary,
};
