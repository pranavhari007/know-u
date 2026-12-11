const mongoose = require('mongoose');
const { slugify } = require('../utils/validators');

const topicSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Topic name is required'],
      trim: true,
      maxlength: [100, 'Topic name cannot exceed 100 characters'],
    },
    slug: {
      type: String,
      lowercase: true,
      trim: true,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category reference is required'],
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [400, 'Description cannot exceed 400 characters'],
    },
    difficultyFocus: {
      type: String,
      enum: ['foundational', 'intermediate', 'advanced'],
      default: 'intermediate',
    },
    estimatedMinutes: {
      type: Number,
      min: 5,
      max: 180,
      default: 25,
    },
    order: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

topicSchema.index({ category: 1, slug: 1 }, { unique: true });
topicSchema.index({ category: 1, order: 1 });

topicSchema.pre('validate', function generateSlug(next) {
  if (!this.slug && this.name) {
    this.slug = slugify(this.name);
  }
  next();
});

module.exports = mongoose.model('Topic', topicSchema);
