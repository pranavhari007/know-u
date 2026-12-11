const Category = require('../models/Category');
const Topic = require('../models/Topic');
const Question = require('../models/Question');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const listCategories = asyncHandler(async (_req, res) => {
  const categories = await Category.find({ isActive: true }).sort({ order: 1, name: 1 });
  const topicCounts = await Topic.aggregate([
    { $match: { isActive: true } },
    { $group: { _id: '$category', count: { $sum: 1 } } },
  ]);
  const questionCounts = await Question.aggregate([
    { $match: { status: 'published' } },
    { $group: { _id: '$category', count: { $sum: 1 } } },
  ]);

  const topicMap = new Map(topicCounts.map((t) => [t._id.toString(), t.count]));
  const questionMap = new Map(questionCounts.map((q) => [q._id.toString(), q.count]));

  const data = categories.map((cat) => ({
    ...cat.toObject(),
    topicCount: topicMap.get(cat._id.toString()) || 0,
    questionCount: questionMap.get(cat._id.toString()) || 0,
  }));

  res.status(200).json({ success: true, data });
});

const createCategory = asyncHandler(async (req, res) => {
  const category = await Category.create(req.body);
  res.status(201).json({ success: true, data: category });
});

const updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!category) throw new AppError('Category not found.', 404);
  res.status(200).json({ success: true, data: category });
});

const deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findByIdAndDelete(req.params.id);
  if (!category) throw new AppError('Category not found.', 404);
  res.status(200).json({ success: true, message: 'Category deleted.' });
});

module.exports = {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
