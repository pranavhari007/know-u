const MockTest = require('../models/MockTest');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const listPublicMockTests = asyncHandler(async (req, res) => {
  const query = { isPublished: true };
  if (req.query.category) query.category = req.query.category;
  if (req.query.difficulty) query.difficulty = req.query.difficulty;

  const tests = await MockTest.find(query)
    .populate('category', 'name slug accentColor')
    .select('-questions')
    .sort({ isFeatured: -1, createdAt: -1 });

  res.status(200).json({ success: true, data: tests });
});

const listAdminMockTests = asyncHandler(async (_req, res) => {
  const tests = await MockTest.find({})
    .populate('category', 'name slug')
    .sort({ createdAt: -1 });

  res.status(200).json({ success: true, data: tests });
});

const createMockTest = asyncHandler(async (req, res) => {
  const mockTest = await MockTest.create({
    ...req.body,
    createdBy: req.user._id,
  });
  res.status(201).json({ success: true, data: mockTest });
});

const updateMockTest = asyncHandler(async (req, res) => {
  const mockTest = await MockTest.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!mockTest) throw new AppError('Mock test not found.', 404);
  res.status(200).json({ success: true, data: mockTest });
});

const deleteMockTest = asyncHandler(async (req, res) => {
  const mockTest = await MockTest.findByIdAndDelete(req.params.id);
  if (!mockTest) throw new AppError('Mock test not found.', 404);
  res.status(200).json({ success: true, message: 'Mock test deleted.' });
});

module.exports = {
  listPublicMockTests,
  listAdminMockTests,
  createMockTest,
  updateMockTest,
  deleteMockTest,
};
