const Question = require('../models/Question');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const questionService = require('../services/questionService');
const importService = require('../services/importService');

const getPublicQuestions = asyncHandler(async (req, res) => {
  const result = await questionService.listPublicQuestions(req.query);
  res.status(200).json({ success: true, ...result });
});

const getAdminQuestions = asyncHandler(async (req, res) => {
  const result = await questionService.listAdminQuestions(req.query);
  res.status(200).json({ success: true, ...result });
});

const getQuestion = asyncHandler(async (req, res) => {
  const question = await Question.findOne({ _id: req.params.id, status: 'published' })
    .populate('category', 'name slug').populate('topic', 'name slug');
  if (!question) throw new AppError('Question not found.', 404);
  res.status(200).json({ success: true, data: question.toPublicJSON() });
});

const getAdminQuestion = asyncHandler(async (req, res) => {
  const question = await Question.findById(req.params.id).populate('category', 'name slug').populate('topic', 'name slug');
  if (!question) throw new AppError('Question not found.', 404);
  res.status(200).json({ success: true, data: question });
});

const createQuestion = asyncHandler(async (req, res) => {
  const question = await questionService.createQuestion(req.body, req.user._id);
  res.status(201).json({ success: true, data: question });
});

const updateQuestion = asyncHandler(async (req, res) => {
  const question = await questionService.updateQuestion(req.params.id, req.body);
  res.status(200).json({ success: true, data: question });
});

const deleteQuestion = asyncHandler(async (req, res) => {
  const question = await Question.findByIdAndDelete(req.params.id);
  if (!question) throw new AppError('Question not found.', 404);
  res.status(200).json({ success: true, message: 'Question deleted.' });
});

const importQuestions = asyncHandler(async (req, res) => {
  const result = await importService.importQuestionsFromCSV({ csvText: req.file ? undefined : req.body.csvText,
    buffer: req.file?.buffer, originalName: req.file?.originalname,
    dryRun: req.body.dryRun === true || req.body.dryRun === 'true', userId: req.user._id });
  res.status(result.dryRun ? 200 : 201).json({ success: true, data: result });
});

const previewImport = asyncHandler(async (req, res) => {
  const data = await importService.previewImport({ buffer: req.file?.buffer, originalName: req.file?.originalname, csvText: req.file ? undefined : req.body.csvText }, req.user._id);
  res.status(200).json({ success: true, data });
});

const confirmImport = asyncHandler(async (req, res) => {
  const data = await importService.confirmImport(req.body.batchId);
  res.status(200).json({ success: true, data });
});

const downloadTemplate = asyncHandler(async (_req, res) => {
  const buffer = importService.makeTemplate();
  res.set({ 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': 'attachment; filename="question-import-template.xlsx"', 'Content-Length': buffer.length });
  res.send(buffer);
});

const downloadErrors = asyncHandler(async (req, res) => {
  const csv = importService.errorsCSV(req.params.batchId);
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="question-import-errors.csv"' });
  res.send(csv);
});

module.exports = {
  getPublicQuestions,
  getAdminQuestions,
  getQuestion,
  getAdminQuestion,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  importQuestions,
  previewImport,
  confirmImport,
  downloadTemplate,
  downloadErrors,
};
