const mongoose = require('mongoose');
const { slugify } = require('../utils/validators');

const sectionSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
    },
    questionCount: {
      type: Number,
      required: true,
      min: 1,
    },
    durationMinutes: {
      type: Number,
      min: 1,
      default: 20,
    },
  },
  { _id: false }
);

const mockTestSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Mock test title is required'],
      trim: true,
      maxlength: [140, 'Title cannot exceed 140 characters'],
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
      index: true,
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard', 'mixed'],
      default: 'mixed',
      index: true,
    },
    durationMinutes: {
      type: Number,
      required: [true, 'Duration in minutes is required'],
      min: [5, 'Duration must be at least 5 minutes'],
      max: [240, 'Duration cannot exceed 240 minutes'],
    },
    totalQuestions: {
      type: Number,
      required: true,
      min: [1, 'Must have at least 1 question'],
    },
    totalMarks: {
      type: Number,
      required: true,
      min: [1, 'Total marks must be positive'],
    },
    negativeMarkingEnabled: {
      type: Boolean,
      default: true,
    },
    sections: {
      type: [sectionSchema],
      default: [],
    },
    questions: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Question',
      },
    ],
    selectionCriteria: {
      categories: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Category' }],
      topics: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Topic' }],
      difficulties: [{ type: String, enum: ['easy', 'medium', 'hard'] }],
      shuffleQuestions: { type: Boolean, default: true },
      shuffleOptions: { type: Boolean, default: false },
    },
    isArchived: { type: Boolean, default: false, index: true },
    companyTags: {
      type: [String],
      default: [],
    },
    isPublished: {
      type: Boolean,
      default: true,
      index: true,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

mockTestSchema.index({ isPublished: 1, isFeatured: -1, createdAt: -1 });

mockTestSchema.pre('validate', function generateSlug(next) {
  if (!this.slug && this.title) {
    this.slug = `${slugify(this.title)}-${Date.now().toString(36).slice(-4)}`;
  }
  next();
});

module.exports = mongoose.model('MockTest', mockTestSchema);
