const Topic = require('../models/Topic');
const Category = require('../models/Category');
const Question = require('../models/Question');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const listTopics = asyncHandler(async (req, res) => {
  const query = { isActive: true };
  if (req.query.category) {
    query.category = req.query.category;
  } else if (req.query.categorySlug) {
    const cat = await Category.findOne({ slug: req.query.categorySlug });
    if (!cat) return res.status(200).json({ success: true, data: [] });
    query.category = cat._id;
  }

  const topics = await Topic.find(query)
    .populate('category', 'name slug accentColor')
    .sort({ order: 1, name: 1 });

  const questionCounts = await Question.aggregate([
    { $match: { status: 'published' } },
    { $group: { _id: '$topic', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(questionCounts.map((q) => [q._id.toString(), q.count]));

  const data = topics.map((t) => ({
    ...t.toObject(),
    questionCount: countMap.get(t._id.toString()) || 0,
  }));

  res.status(200).json({ success: true, data });
});

const createTopic = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.body.category);
  if (!category) throw new AppError('Referenced category not found.', 404);
  const topic = await Topic.create(req.body);
  res.status(201).json({ success: true, data: topic });
});

const updateTopic = asyncHandler(async (req, res) => {
  const topic = await Topic.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!topic) throw new AppError('Topic not found.', 404);
  res.status(200).json({ success: true, data: topic });
});

const deleteTopic = asyncHandler(async (req, res) => {
  const topic = await Topic.findByIdAndDelete(req.params.id);
  if (!topic) throw new AppError('Topic not found.', 404);
  res.status(200).json({ success: true, message: 'Topic deleted.' });
});

module.exports = {
  listTopics,
  createTopic,
  updateTopic,
  deleteTopic,
};
