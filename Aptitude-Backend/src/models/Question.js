const mongoose = require('mongoose');

const optionSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    text: {
      type: String,
      required: true,
      trim: true,
    },
    isCorrect: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

const questionSchema = new mongoose.Schema(
  {
    questionText: {
      type: String,
      required: [true, 'Question text is required'],
      trim: true,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
      index: true,
    },
    topic: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Topic',
      required: [true, 'Topic is required'],
      index: true,
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'medium',
      index: true,
    },
    questionType: {
      type: String,
      enum: ['mcq_single', 'mcq_multiple', 'numerical', 'true_false'],
      default: 'mcq_single',
      index: true,
    },
    options: {
      type: [optionSchema],
      default: [],
    },
    correctAnswer: {
      type: mongoose.Schema.Types.Mixed,
      required: [true, 'Correct answer is required'],
    },
    explanation: {
      type: String,
      trim: true,
      default: '',
    },
    marks: {
      type: Number,
      default: 1,
      min: [0.25, 'Marks must be positive'],
    },
    negativeMarks: {
      type: Number,
      default: 0.25,
      min: [0, 'Negative marks cannot be negative'],
    },
    imageUrl: {
      type: String,
      trim: true,
      default: null,
    },
    tags: {
      type: [String],
      default: [],
      index: true,
    },
    status: {
      type: String,
      enum: ['draft', 'published', 'archived'],
      default: 'published',
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    importBatchId: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

questionSchema.index({ category: 1, topic: 1, difficulty: 1, status: 1 });
questionSchema.index({ questionText: 'text', tags: 'text' });

/**
 * Strips correct answer, option correctness flags, and explanation
 * for public / non-admin responses.
 */
questionSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id,
    questionText: this.questionText,
    category: this.category,
    topic: this.topic,
    difficulty: this.difficulty,
    questionType: this.questionType,
    options: (this.options || []).map((opt) => ({
      label: opt.label,
      text: opt.text,
    })),
    marks: this.marks,
    negativeMarks: this.negativeMarks,
    imageUrl: this.imageUrl,
    tags: this.tags,
  };
};

module.exports = mongoose.model('Question', questionSchema);
