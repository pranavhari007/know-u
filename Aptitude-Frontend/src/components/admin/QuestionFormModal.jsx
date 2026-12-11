import { useEffect, useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import { ErrorBanner } from '../ui/StateViews';
import {
  QUESTION_DIFFICULTIES,
  QUESTION_TYPES,
  createAdminQuestion,
  fetchTopics,
  parseCorrectAnswerList,
  updateAdminQuestion,
} from '../../api/questionBankApi';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

function buildInitialState(question) {
  if (!question) {
    return {
      questionText: '',
      category: '',
      topic: '',
      difficulty: 'medium',
      questionType: 'mcq_single',
      options: [
        { label: 'A', text: '' },
        { label: 'B', text: '' },
        { label: 'C', text: '' },
        { label: 'D', text: '' },
      ],
      correctAnswers: ['A'],
      explanation: '',
      marks: 1,
      negativeMarks: 0.25,
      tags: [],
      tagDraft: '',
    };
  }

  const rawOptions = Array.isArray(question.options) && question.options.length >= 2
    ? question.options
    : [
        { label: 'A', text: '' },
        { label: 'B', text: '' },
        { label: 'C', text: '' },
        { label: 'D', text: '' },
      ];

  const normalizedOptions = rawOptions.slice(0, OPTION_LETTERS.length).map((opt, idx) => ({
    label: OPTION_LETTERS[idx],
    text: opt.text || '',
  }));

  const parsedCorrect = parseCorrectAnswerList(question);
  const validLabels = new Set(normalizedOptions.map((o) => o.label));
  const filteredCorrect = parsedCorrect.filter((lbl) => validLabels.has(lbl));
  const type = question.questionType === 'mcq_multiple' ? 'mcq_multiple' : 'mcq_single';

  return {
    questionText: question.questionText || '',
    category: question.category?._id || question.category || '',
    topic: question.topic?._id || question.topic || '',
    difficulty: question.difficulty || 'medium',
    questionType: type,
    options: normalizedOptions,
    correctAnswers:
      filteredCorrect.length > 0
        ? type === 'mcq_single'
          ? [filteredCorrect[0]]
          : filteredCorrect
        : ['A'],
    explanation: question.explanation || '',
    marks: question.marks ?? 1,
    negativeMarks: question.negativeMarks ?? 0.25,
    tags: Array.isArray(question.tags) ? question.tags : [],
    tagDraft: '',
  };
}

export default function QuestionFormModal({
  open,
  onClose,
  onSaved,
  question = null,
  categories = [],
}) {
  const isEditing = Boolean(question?._id);
  const [form, setForm] = useState(() => buildInitialState(question));
  const [topics, setTopics] = useState([]);
  const [loadingTopics, setLoadingTopics] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(buildInitialState(question));
    setFieldErrors({});
    setApiError('');
  }, [open, question]);

  useEffect(() => {
    if (!open) return;
    if (!form.category) {
      setTopics([]);
      return;
    }

    let active = true;
    setLoadingTopics(true);
    fetchTopics(form.category)
      .then((list) => {
        if (!active) return;
        setTopics(list);
        setForm((prev) => {
          const exists = list.some((t) => t._id === prev.topic);
          return exists ? prev : { ...prev, topic: '' };
        });
      })
      .catch((err) => {
        if (!active) return;
        setApiError(err.message || 'Failed to load topics for selected category.');
      })
      .finally(() => {
        if (active) setLoadingTopics(false);
      });

    return () => {
      active = false;
    };
  }, [open, form.category]);

  const clearFieldError = (key) => {
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const handleTypeChange = (nextType) => {
    setForm((prev) => ({
      ...prev,
      questionType: nextType,
      correctAnswers:
        nextType === 'mcq_single'
          ? [prev.correctAnswers[0] || prev.options[0]?.label || 'A']
          : prev.correctAnswers,
    }));
    clearFieldError('correctAnswer');
  };

  const handleOptionTextChange = (index, value) => {
    setForm((prev) => {
      const next = prev.options.map((opt, idx) => (idx === index ? { ...opt, text: value } : opt));
      return { ...prev, options: next };
    });
    clearFieldError('options');
  };

  const handleToggleCorrect = (label) => {
    setForm((prev) => {
      if (prev.questionType === 'mcq_single') {
        return { ...prev, correctAnswers: [label] };
      }
      const exists = prev.correctAnswers.includes(label);
      const next = exists
        ? prev.correctAnswers.filter((item) => item !== label)
        : [...prev.correctAnswers, label].sort();
      return { ...prev, correctAnswers: next };
    });
    clearFieldError('correctAnswer');
  };

  const handleAddOption = () => {
    setForm((prev) => {
      if (prev.options.length >= OPTION_LETTERS.length) return prev;
      const nextLabel = OPTION_LETTERS[prev.options.length];
      return {
        ...prev,
        options: [...prev.options, { label: nextLabel, text: '' }],
      };
    });
  };

  const handleRemoveOption = (index) => {
    setForm((prev) => {
      if (prev.options.length <= 2) return prev;
      const removedLabel = prev.options[index].label;
      const oldToNew = {};
      const remaining = prev.options.filter((_, idx) => idx !== index);
      const relabeled = remaining.map((opt, idx) => {
        const nextLabel = OPTION_LETTERS[idx];
        oldToNew[opt.label] = nextLabel;
        return { ...opt, label: nextLabel };
      });

      let nextCorrect = prev.correctAnswers
        .filter((lbl) => lbl !== removedLabel)
        .map((lbl) => oldToNew[lbl])
        .filter(Boolean);

      if (nextCorrect.length === 0 && relabeled.length > 0) {
        nextCorrect = [relabeled[0].label];
      }

      return {
        ...prev,
        options: relabeled,
        correctAnswers: nextCorrect,
      };
    });
  };

  const commitTagsFromDraft = (rawText, existingTags) => {
    const incoming = rawText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const merged = [...existingTags];
    incoming.forEach((tag) => {
      if (!merged.some((existing) => existing.toLowerCase() === tag.toLowerCase())) {
        merged.push(tag);
      }
    });
    return merged;
  };

  const handleTagKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (!form.tagDraft.trim()) return;
      setForm((prev) => ({
        ...prev,
        tags: commitTagsFromDraft(prev.tagDraft, prev.tags),
        tagDraft: '',
      }));
    }
  };

  const handleAddTagClick = () => {
    if (!form.tagDraft.trim()) return;
    setForm((prev) => ({
      ...prev,
      tags: commitTagsFromDraft(prev.tagDraft, prev.tags),
      tagDraft: '',
    }));
  };

  const handleRemoveTag = (tagToRemove) => {
    setForm((prev) => ({
      ...prev,
      tags: prev.tags.filter((t) => t !== tagToRemove),
    }));
  };

  const validate = () => {
    const errors = {};
    const trimmedText = form.questionText.trim();
    if (!trimmedText) {
      errors.questionText = 'Question text is required.';
    } else if (trimmedText.length < 5) {
      errors.questionText = 'Question text should be at least 5 characters.';
    }

    if (!form.category) errors.category = 'Please select a category.';
    if (!form.topic) errors.topic = 'Please select a topic.';

    const nonEmptyOptions = form.options.filter((opt) => opt.text.trim() !== '');
    if (nonEmptyOptions.length < 2) {
      errors.options = 'Provide text for at least 2 answer options.';
    }

    const validLabels = new Set(nonEmptyOptions.map((opt) => opt.label));
    const selectedValid = form.correctAnswers.filter((lbl) => validLabels.has(lbl));

    if (selectedValid.length === 0) {
      errors.correctAnswer = 'Select at least one non-empty option as the correct answer.';
    } else if (form.questionType === 'mcq_single' && selectedValid.length !== 1) {
      errors.correctAnswer = 'Single-answer MCQ requires exactly one correct option.';
    } else if (form.questionType === 'mcq_multiple' && selectedValid.length < 2) {
      errors.correctAnswer = 'Multiple-answer MCQ requires at least two correct options.';
    }

    const marksNum = Number(form.marks);
    if (!Number.isFinite(marksNum) || marksNum < 0.25) {
      errors.marks = 'Marks must be at least 0.25.';
    }

    const negNum = Number(form.negativeMarks);
    if (!Number.isFinite(negNum) || negNum < 0) {
      errors.negativeMarks = 'Negative marks cannot be less than 0.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    if (!validate()) return;

    const finalTags = form.tagDraft.trim()
      ? commitTagsFromDraft(form.tagDraft, form.tags)
      : form.tags;

    const nonEmptyOptions = form.options
      .filter((opt) => opt.text.trim() !== '')
      .map((opt) => ({
        label: opt.label,
        text: opt.text.trim(),
        isCorrect: form.correctAnswers.includes(opt.label),
      }));

    const correctAnswerPayload =
      form.questionType === 'mcq_single'
        ? form.correctAnswers[0]
        : [...form.correctAnswers].sort();

    const payload = {
      questionText: form.questionText.trim(),
      category: form.category,
      topic: form.topic,
      difficulty: form.difficulty,
      questionType: form.questionType,
      options: nonEmptyOptions,
      correctAnswer: correctAnswerPayload,
      explanation: form.explanation.trim(),
      marks: Number(form.marks),
      negativeMarks: Number(form.negativeMarks),
      tags: finalTags,
    };

    setSubmitting(true);
    try {
      const saved = isEditing
        ? await updateAdminQuestion(question._id, payload)
        : await createAdminQuestion(payload);
      onSaved?.(saved, isEditing ? 'updated' : 'created');
      onClose?.();
    } catch (err) {
      setApiError(err.message || 'Unable to save question.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={submitting ? undefined : onClose}
      title={isEditing ? 'Edit Question' : 'Add New Question'}
      subtitle="Configure prompt, category/topic taxonomy, answer key, scoring, and exam tags."
      maxWidth="max-w-3xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="question-bank-form" disabled={submitting}>
            {submitting
              ? isEditing
                ? 'Updating...'
                : 'Creating...'
              : isEditing
              ? 'Save Changes'
              : 'Create Question'}
          </Button>
        </>
      }
    >
      <form id="question-bank-form" onSubmit={handleSubmit} noValidate className="space-y-5">
        <ErrorBanner message={apiError} />

        <div>
          <label htmlFor="qb-question-text" className="block text-sm font-medium text-slate-700 mb-1.5">
            Question Text <span className="text-rose-600">*</span>
          </label>
          <textarea
            id="qb-question-text"
            rows={3}
            value={form.questionText}
            onChange={(e) => {
              setForm((prev) => ({ ...prev, questionText: e.target.value }));
              clearFieldError('questionText');
            }}
            placeholder="Enter the full aptitude question statement..."
            aria-invalid={Boolean(fieldErrors.questionText)}
            className={`w-full px-3.5 py-2.5 text-sm rounded-lg border focus:outline-none focus:ring-2 ${
              fieldErrors.questionText
                ? 'border-rose-400 focus:ring-rose-500'
                : 'border-slate-300 focus:ring-blue-600'
            }`}
          />
          {fieldErrors.questionText && (
            <p className="mt-1 text-xs text-rose-600">{fieldErrors.questionText}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="qb-category" className="block text-sm font-medium text-slate-700 mb-1.5">
              Category <span className="text-rose-600">*</span>
            </label>
            <select
              id="qb-category"
              value={form.category}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, category: e.target.value, topic: '' }));
                clearFieldError('category');
                clearFieldError('topic');
              }}
              aria-invalid={Boolean(fieldErrors.category)}
              className={`w-full px-3 py-2 text-sm bg-white rounded-lg border focus:outline-none focus:ring-2 ${
                fieldErrors.category
                  ? 'border-rose-400 focus:ring-rose-500'
                  : 'border-slate-300 focus:ring-blue-600'
              }`}
            >
              <option value="">Select Category</option>
              {categories.map((cat) => (
                <option key={cat._id} value={cat._id}>
                  {cat.name}
                </option>
              ))}
            </select>
            {fieldErrors.category && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.category}</p>
            )}
          </div>

          <div>
            <label htmlFor="qb-topic" className="block text-sm font-medium text-slate-700 mb-1.5">
              Topic <span className="text-rose-600">*</span>
            </label>
            <select
              id="qb-topic"
              value={form.topic}
              disabled={!form.category || loadingTopics}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, topic: e.target.value }));
                clearFieldError('topic');
              }}
              aria-invalid={Boolean(fieldErrors.topic)}
              className={`w-full px-3 py-2 text-sm bg-white rounded-lg border focus:outline-none focus:ring-2 disabled:bg-slate-100 disabled:text-slate-500 ${
                fieldErrors.topic
                  ? 'border-rose-400 focus:ring-rose-500'
                  : 'border-slate-300 focus:ring-blue-600'
              }`}
            >
              <option value="">
                {!form.category
                  ? 'Select a category first'
                  : loadingTopics
                  ? 'Loading topics...'
                  : topics.length === 0
                  ? 'No topics available for category'
                  : 'Select Topic'}
              </option>
              {topics.map((top) => (
                <option key={top._id} value={top._id}>
                  {top.name}
                </option>
              ))}
            </select>
            {fieldErrors.topic && <p className="mt-1 text-xs text-rose-600">{fieldErrors.topic}</p>}
          </div>

          <div>
            <label htmlFor="qb-difficulty" className="block text-sm font-medium text-slate-700 mb-1.5">
              Difficulty
            </label>
            <select
              id="qb-difficulty"
              value={form.difficulty}
              onChange={(e) => setForm((prev) => ({ ...prev, difficulty: e.target.value }))}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {QUESTION_DIFFICULTIES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="qb-type" className="block text-sm font-medium text-slate-700 mb-1.5">
              Question Type
            </label>
            <select
              id="qb-type"
              value={form.questionType}
              onChange={(e) => handleTypeChange(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {QUESTION_TYPES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="block text-sm font-medium text-slate-700">
                Answer Options &amp; Correct Key <span className="text-rose-600">*</span>
              </span>
              <p className="text-xs text-slate-500">
                {form.questionType === 'mcq_single'
                  ? 'Select the single correct option using the radio selector.'
                  : 'Check all correct options for this multiple-answer question.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone="teal">
                Correct: {form.correctAnswers.length ? form.correctAnswers.join(', ') : 'None'}
              </Badge>
              {form.options.length < OPTION_LETTERS.length && (
                <Button type="button" variant="secondary" size="sm" onClick={handleAddOption}>
                  <Plus className="w-3.5 h-3.5" /> Add Option
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            {form.options.map((opt, idx) => {
              const isSelected = form.correctAnswers.includes(opt.label);
              return (
                <div
                  key={opt.label}
                  className={`flex items-center gap-2.5 p-2 rounded-xl border transition-colors ${
                    isSelected
                      ? 'bg-teal-50/50 border-teal-300'
                      : 'bg-slate-50/60 border-slate-200'
                  }`}
                >
                  <label
                    className="flex items-center gap-2 cursor-pointer shrink-0 pl-1"
                    title={`Mark Option ${opt.label} as correct`}
                  >
                    <input
                      type={form.questionType === 'mcq_single' ? 'radio' : 'checkbox'}
                      name="correctAnswerSelector"
                      checked={isSelected}
                      onChange={() => handleToggleCorrect(opt.label)}
                      aria-label={`Mark option ${opt.label} as correct`}
                      className="w-4 h-4 text-teal-600 focus:ring-teal-500 cursor-pointer"
                    />
                    <span
                      className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center border ${
                        isSelected
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      {opt.label}
                    </span>
                  </label>

                  <input
                    type="text"
                    value={opt.text}
                    onChange={(e) => handleOptionTextChange(idx, e.target.value)}
                    placeholder={`Enter Option ${opt.label} text...`}
                    aria-label={`Option ${opt.label} text`}
                    className="flex-1 min-w-0 px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />

                  {isSelected && (
                    <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 pr-1">
                      <Check className="w-3.5 h-3.5" /> Correct
                    </span>
                  )}

                  {form.options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveOption(idx)}
                      aria-label={`Remove option ${opt.label}`}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {fieldErrors.options && <p className="text-xs text-rose-600">{fieldErrors.options}</p>}
          {fieldErrors.correctAnswer && (
            <p className="text-xs text-rose-600">{fieldErrors.correctAnswer}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="qb-marks" className="block text-sm font-medium text-slate-700 mb-1.5">
              Marks <span className="text-rose-600">*</span>
            </label>
            <input
              id="qb-marks"
              type="number"
              min="0.25"
              step="0.25"
              value={form.marks}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, marks: e.target.value }));
                clearFieldError('marks');
              }}
              aria-invalid={Boolean(fieldErrors.marks)}
              className={`w-full px-3 py-2 text-sm rounded-lg border focus:outline-none focus:ring-2 ${
                fieldErrors.marks
                  ? 'border-rose-400 focus:ring-rose-500'
                  : 'border-slate-300 focus:ring-blue-600'
              }`}
            />
            {fieldErrors.marks && <p className="mt-1 text-xs text-rose-600">{fieldErrors.marks}</p>}
          </div>

          <div>
            <label htmlFor="qb-neg-marks" className="block text-sm font-medium text-slate-700 mb-1.5">
              Negative Marks
            </label>
            <input
              id="qb-neg-marks"
              type="number"
              min="0"
              step="0.25"
              value={form.negativeMarks}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, negativeMarks: e.target.value }));
                clearFieldError('negativeMarks');
              }}
              aria-invalid={Boolean(fieldErrors.negativeMarks)}
              className={`w-full px-3 py-2 text-sm rounded-lg border focus:outline-none focus:ring-2 ${
                fieldErrors.negativeMarks
                  ? 'border-rose-400 focus:ring-rose-500'
                  : 'border-slate-300 focus:ring-blue-600'
              }`}
            />
            {fieldErrors.negativeMarks && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.negativeMarks}</p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="qb-explanation" className="block text-sm font-medium text-slate-700 mb-1.5">
            Explanation / Solution Notes
          </label>
          <textarea
            id="qb-explanation"
            rows={2}
            value={form.explanation}
            onChange={(e) => setForm((prev) => ({ ...prev, explanation: e.target.value }))}
            placeholder="Step-by-step solution shown after test submission..."
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div>
          <label htmlFor="qb-tags" className="block text-sm font-medium text-slate-700 mb-1.5">
            Company or Exam Tags
          </label>
          <div className="flex gap-2">
            <input
              id="qb-tags"
              type="text"
              value={form.tagDraft}
              onChange={(e) => setForm((prev) => ({ ...prev, tagDraft: e.target.value }))}
              onKeyDown={handleTagKeyDown}
              placeholder="e.g. TCS NQT, Infosys, CAT (press Enter or comma)"
              className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <Button type="button" variant="secondary" size="sm" onClick={handleAddTagClick}>
              Add Tag
            </Button>
          </div>
          {form.tags.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {form.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag)}
                    aria-label={`Remove tag ${tag}`}
                    className="hover:text-indigo-950 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
}
