const Question = require('../models/Question');
const Category = require('../models/Category');
const Topic = require('../models/Topic');
const AppError = require('../utils/AppError');
const { isValidObjectId } = require('../utils/validators');

async function validateReferences(payload) {
  if (payload.category !== undefined || payload.topic !== undefined) {
    if (!isValidObjectId(payload.category) || !isValidObjectId(payload.topic)) throw new AppError('Valid category and topic identifiers are required.', 400);
    const [category, topic] = await Promise.all([Category.findById(payload.category), Topic.findById(payload.topic)]);
    if (!category) throw new AppError('Referenced category not found.', 404);
    if (!topic) throw new AppError('Referenced topic not found.', 404);
    if (String(topic.category) !== String(category._id)) throw new AppError('Topic does not belong to the selected category.', 400);
  }
}

function validateAnswers(payload) {
  if (!payload.questionType && !payload.options && payload.correctAnswer === undefined) return;
  const type = payload.questionType || 'mcq_single';
  const options = payload.options || [];
  if (!['mcq_single', 'mcq_multiple'].includes(type)) throw new AppError('Question type must be mcq_single or mcq_multiple.', 400);
  if (!Array.isArray(options) || options.length < 2) throw new AppError('MCQ questions require at least two options.', 400);
  const labels = new Set(options.map((o) => String(o.label || '').trim().toUpperCase()));
  const answer = Array.isArray(payload.correctAnswer) ? payload.correctAnswer.map(String) : String(payload.correctAnswer || '').split('|');
  const normalized = answer.map((a) => a.trim().toUpperCase()).filter(Boolean);
  if (!normalized.length || normalized.some((a) => !labels.has(a))) throw new AppError('Correct answer must reference an available option label.', 400);
  if (type === 'mcq_single' && normalized.length !== 1) throw new AppError('Single-answer MCQ requires exactly one correct option.', 400);
  if (type === 'mcq_multiple' && normalized.length < 2) throw new AppError('Multiple-answer MCQ requires at least two correct options.', 400);
  if (new Set(normalized).size !== normalized.length) throw new AppError('Correct answer contains duplicate option labels.', 400);
  payload.correctAnswer = type === 'mcq_single' ? normalized[0] : normalized;
  payload.options = options.map((option) => ({ ...option, label: String(option.label).trim().toUpperCase(), isCorrect: normalized.includes(String(option.label).trim().toUpperCase()) }));
}

async function listPublicQuestions(filters = {}) {
  const query = { status: 'published' };
  if (filters.category) query.category = filters.category;
  if (filters.topic) query.topic = filters.topic;
  if (filters.difficulty) query.difficulty = filters.difficulty;
  if (filters.questionType) query.questionType = filters.questionType;
  if (filters.search) query.questionText = { $regex: escapeRegex(filters.search), $options: 'i' };

  const limit = Math.min(Number(filters.limit) || 20, 50);
  const page = Math.max(Number(filters.page) || 1, 1);
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    Question.find(query)
      .populate('category', 'name slug')
      .populate('topic', 'name slug')
      .select('-correctAnswer -explanation -options.isCorrect')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Question.countDocuments(query),
  ]);

  return {
    items: items.map((q) => q.toPublicJSON()),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  };
}

async function listAdminQuestions(filters = {}) {
  const query = {};
  if (filters.category) query.category = filters.category;
  if (filters.topic) query.topic = filters.topic;
  if (filters.difficulty) query.difficulty = filters.difficulty;
  if (filters.questionType) query.questionType = filters.questionType;
  if (filters.status) query.status = filters.status;
  if (filters.search) {
    query.$or = [
      { questionText: { $regex: escapeRegex(filters.search), $options: 'i' } },
      { tags: { $in: [new RegExp(escapeRegex(filters.search), 'i')] } },
    ];
  }

  const limit = Math.min(Number(filters.limit) || 25, 100);
  const page = Math.max(Number(filters.page) || 1, 1);
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    Question.find(query)
      .populate('category', 'name slug')
      .populate('topic', 'name slug')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Question.countDocuments(query),
  ]);

  return {
    items,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  };
}

async function createQuestion(payload, userId) {
  await validateReferences(payload);
  validateAnswers(payload);
  return Question.create({
    ...payload,
    createdBy: userId || null,
  });
}

function escapeRegex(value) { return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

async function updateQuestion(id, payload) {
  const current = await Question.findById(id);
  if (!current) throw new AppError('Question not found.', 404);
  const merged = { ...current.toObject(), ...payload };
  await validateReferences(merged);
  validateAnswers(merged);
  Object.assign(current, payload, { correctAnswer: merged.correctAnswer, options: merged.options });
  return current.save();
}

module.exports = {
  listPublicQuestions,
  listAdminQuestions,
  createQuestion,
  updateQuestion,
};
