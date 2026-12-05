const MockTest = require('../models/MockTest');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const mockTestService = require('../services/mockTestService');
const Question = require('../models/Question');
const TestAttempt = require('../models/TestAttempt');
const mongoose = require('mongoose');
const Category = require('../models/Category');
const Topic = require('../models/Topic');

async function validateSelection(payload) {
  const criteria = payload.selectionCriteria || {};
  const categories = [...new Set([...(criteria.categories || []), ...(payload.category ? [payload.category] : [])])];
  for (const id of categories) {
    if (!mongoose.Types.ObjectId.isValid(id) || !(await Category.exists({ _id: id }))) throw new AppError('Selection contains an unknown category.', 400);
  }
  for (const id of criteria.topics || []) {
    if (!mongoose.Types.ObjectId.isValid(id) || !(await Topic.exists({ _id: id }))) throw new AppError('Selection contains an unknown topic.', 400);
  }
  if (categories.length && (criteria.topics || []).length) {
    const mismatch = await Topic.exists({ _id: { $in: criteria.topics }, category: { $nin: categories } });
    if (mismatch) throw new AppError('Each selected topic must belong to a selected category.', 400);
  }
}

const listPublicMockTests = asyncHandler(async (req, res) => {
  const query = { isPublished: true, isArchived: { $ne: true } };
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
  const payload = { ...req.body };
  delete payload.createdBy;
  if (payload.category && !mongoose.Types.ObjectId.isValid(payload.category)) throw new AppError('Invalid category identifier.', 400);
  if (!Array.isArray(payload.questions)) payload.questions = [];
  if (payload.questions.length) {
    const questions = await Question.find({ _id: { $in: payload.questions }, status: 'published' });
    if (questions.length !== payload.totalQuestions) throw new AppError('Explicit question list must contain exactly totalQuestions published questions.', 400);
  }
  if (!payload.questions.length && !payload.category && !payload.selectionCriteria?.categories?.length) throw new AppError('A category, selection category, or explicit question list is required.', 400);
  if (payload.selectionCriteria) {
    const criteria = payload.selectionCriteria;
    for (const key of ['categories', 'topics']) if (criteria[key] && (!Array.isArray(criteria[key]) || criteria[key].some((id) => !mongoose.Types.ObjectId.isValid(id)))) throw new AppError(`selectionCriteria.${key} must contain valid identifiers.`, 400);
    if (criteria.difficulties && (!Array.isArray(criteria.difficulties) || criteria.difficulties.some((d) => !['easy','medium','hard'].includes(d)))) throw new AppError('Invalid selection difficulty.', 400);
  }
  await validateSelection(payload);
  const mockTest = await MockTest.create({
    ...payload,
    isPublished: false,
    createdBy: req.user._id,
  });
  res.status(201).json({ success: true, data: mockTest });
});

const updateMockTest = asyncHandler(async (req, res) => {
  const allowed = ['title','description','category','difficulty','durationMinutes','totalQuestions','totalMarks','negativeMarkingEnabled','sections','questions','companyTags','isFeatured','selectionCriteria'];
  const payload = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key)));
  await validateSelection(payload);
  if (payload.questions) {
    const questions = await Question.find({ _id: { $in: payload.questions }, status: 'published' });
    if (questions.length !== payload.questions.length) throw new AppError('All fixed test questions must be published questions.', 400);
    if (payload.totalQuestions !== undefined && questions.length !== payload.totalQuestions) throw new AppError('Question list must contain exactly totalQuestions questions.', 400);
  }
  const mockTest = await MockTest.findByIdAndUpdate(req.params.id, payload, {
    new: true,
    runValidators: true,
  });
  if (!mockTest) throw new AppError('Mock test not found.', 404);
  res.status(200).json({ success: true, data: mockTest });
});

const publishMockTest = asyncHandler(async (req, res) => {
  const existing = await MockTest.findById(req.params.id);
  if (!existing) throw new AppError('Mock test not found.', 404);
  if (existing.questions.length && existing.questions.length !== existing.totalQuestions) throw new AppError('Question count does not match test configuration.', 400);
  if (!existing.questions.length && !existing.category && !existing.selectionCriteria?.categories?.length) throw new AppError('A category or question selection rule is required.', 400);
  const mockTest = await MockTest.findByIdAndUpdate(req.params.id, { isPublished: true, isArchived: false }, { new: true, runValidators: true });
  if (!mockTest) throw new AppError('Mock test not found.', 404);
  res.status(200).json({ success: true, data: mockTest });
});

const archiveMockTest = asyncHandler(async (req, res) => {
  const mockTest = await MockTest.findByIdAndUpdate(req.params.id, { isArchived: true, isPublished: false }, { new: true });
  if (!mockTest) throw new AppError('Mock test not found.', 404);
  res.status(200).json({ success: true, data: mockTest });
});

const deleteMockTest = asyncHandler(async (req, res) => {
  if (await TestAttempt.exists({ mockTest: req.params.id })) throw new AppError('Tests with existing attempts cannot be deleted; archive this test instead.', 409);
  const mockTest = await MockTest.findByIdAndDelete(req.params.id);
  if (!mockTest) throw new AppError('Mock test not found.', 404);
  res.status(200).json({ success: true, message: 'Mock test deleted.' });
});

const startAttempt = asyncHandler(async (req, res) => {
  const attempt = await mockTestService.startAttempt(req.params.id, req.user._id);
  res.status(201).json({ success: true, data: mockTestService.publicAttempt(attempt) });
});

const saveAnswer = asyncHandler(async (req, res) => {
  const attempt = await mockTestService.saveAnswer(req.params.id, req.user._id, req.body || {});
  res.status(200).json({ success: true, data: mockTestService.publicAttempt(attempt) });
});

const submitAttempt = asyncHandler(async (req, res) => {
  const attempt = await mockTestService.submitById(req.params.id, req.user._id);
  res.status(200).json({ success: true, data: mockTestService.publicAttempt(attempt, true) });
});

const getAttempt = asyncHandler(async (req, res) => {
  const attempt = await mockTestService.getOwnedAttempt(req.params.id, req.user._id);
  res.status(200).json({ success: true, data: mockTestService.publicAttempt(attempt, attempt.status !== 'in_progress') });
});

const listAttempts = asyncHandler(async (req, res) => {
  const attempts = await TestAttempt.find({ student: req.user._id }).sort({ startedAt: -1 }).limit(Math.min(Number(req.query.limit) || 50, 100));
  res.status(200).json({ success: true, data: attempts.map((a) => mockTestService.publicAttempt(a, a.status !== 'in_progress')) });
});

module.exports = {
  listPublicMockTests,
  listAdminMockTests,
  createMockTest,
  updateMockTest,
  deleteMockTest,
  publishMockTest, archiveMockTest,
  startAttempt, saveAnswer, submitAttempt, getAttempt, listAttempts,
};
