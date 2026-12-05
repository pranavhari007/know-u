const mongoose = require('mongoose');

const answerRecordSchema = new mongoose.Schema(
  {
    question: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Question',
      required: true,
    },
    questionText: { type: String, default: '' },
    options: { type: [mongoose.Schema.Types.Mixed], default: [] },
    correctAnswer: { type: mongoose.Schema.Types.Mixed },
    explanation: { type: String, default: '' },
    marks: { type: Number, default: 1 },
    negativeMarks: { type: Number, default: 0 },
    questionType: { type: String, default: 'mcq_single' },
    topic: { type: mongoose.Schema.Types.ObjectId, ref: 'Topic' },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
    selectedAnswer: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    isCorrect: {
      type: Boolean,
      default: false,
    },
    marksAwarded: {
      type: Number,
      default: 0,
    },
    timeSpentSeconds: {
      type: Number,
      min: 0,
      default: 0,
    },
    markedForReview: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

const topicBreakdownSchema = new mongoose.Schema(
  {
    topic: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Topic',
    },
    topicName: String,
    attempted: { type: Number, default: 0 },
    correct: { type: Number, default: 0 },
    accuracy: { type: Number, default: 0 },
    avgTimeSeconds: { type: Number, default: 0 },
  },
  { _id: false }
);

const testAttemptSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    mockTest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MockTest',
      required: true,
      index: true,
    },
    durationMinutes: { type: Number, required: true, min: 1 },
    negativeMarkingEnabled: { type: Boolean },
    status: {
      type: String,
      enum: ['in_progress', 'submitted', 'timed_out'],
      default: 'in_progress',
      index: true,
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    totalTimeSeconds: {
      type: Number,
      min: 0,
      default: 0,
    },
    score: {
      type: Number,
      default: 0,
    },
    maxScore: {
      type: Number,
      default: 0,
    },
    accuracyPercentage: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    correctCount: {
      type: Number,
      default: 0,
    },
    incorrectCount: {
      type: Number,
      default: 0,
    },
    unansweredCount: {
      type: Number,
      default: 0,
    },
    answers: {
      type: [answerRecordSchema],
      default: [],
    },
    topicBreakdown: {
      type: [topicBreakdownSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

testAttemptSchema.index({ student: 1, createdAt: -1 });
testAttemptSchema.index({ student: 1, mockTest: 1, status: 1 });
testAttemptSchema.index({ student: 1, mockTest: 1 }, { unique: true, partialFilterExpression: { status: 'in_progress' } });

module.exports = mongoose.model('TestAttempt', testAttemptSchema);
