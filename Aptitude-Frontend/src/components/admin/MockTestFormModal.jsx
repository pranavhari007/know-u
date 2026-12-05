import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { ErrorBanner } from '../ui/StateViews';
import {
  TEST_DIFFICULTIES,
  createAdminMockTest,
  updateAdminMockTest,
} from '../../api/mockTestApi';

function buildInitialForm(test) {
  if (!test) {
    return {
      title: '',
      description: '',
      durationMinutes: 30,
      totalQuestions: 10,
      totalMarks: 10,
      negativeMarkingEnabled: true,
      difficulty: 'mixed',
      categories: [],
      topics: [],
      difficulties: [],
      shuffleQuestions: true,
      shuffleOptions: false,
      isFeatured: false,
      companyTags: [],
      tagDraft: '',
    };
  }

  const criteria = test.selectionCriteria || {};
  const initCats = criteria.categories?.length
    ? criteria.categories.map((c) => String(c._id || c))
    : test.category
    ? [String(test.category._id || test.category)]
    : [];

  const initTopics = (criteria.topics || []).map((t) => String(t._id || t));
  const initDiffs = criteria.difficulties?.length
    ? [...criteria.difficulties]
    : test.difficulty && test.difficulty !== 'mixed'
    ? [test.difficulty]
    : [];

  return {
    title: test.title || '',
    description: test.description || '',
    durationMinutes: test.durationMinutes ?? 30,
    totalQuestions: test.totalQuestions ?? 10,
    totalMarks: test.totalMarks ?? 10,
    negativeMarkingEnabled: test.negativeMarkingEnabled ?? true,
    difficulty: test.difficulty || 'mixed',
    categories: initCats,
    topics: initTopics,
    difficulties: initDiffs,
    shuffleQuestions: criteria.shuffleQuestions ?? true,
    shuffleOptions: criteria.shuffleOptions ?? false,
    isFeatured: Boolean(test.isFeatured),
    companyTags: Array.isArray(test.companyTags) ? test.companyTags : [],
    tagDraft: '',
  };
}

export default function MockTestFormModal({
  open,
  onClose,
  onSaved,
  mockTest = null,
  categories = [],
  topics = [],
}) {
  const isEditing = Boolean(mockTest?._id);
  const [form, setForm] = useState(() => buildInitialForm(mockTest));
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(buildInitialForm(mockTest));
    setFieldErrors({});
    setApiError('');
  }, [open, mockTest]);

  const availableTopics = useMemo(() => {
    if (form.categories.length === 0) return [];
    const selectedSet = new Set(form.categories);
    return topics.filter((t) => selectedSet.has(String(t.category?._id || t.category)));
  }, [topics, form.categories]);

  const toggleCategory = (catId) => {
    setForm((prev) => {
      const exists = prev.categories.includes(catId);
      const nextCats = exists
        ? prev.categories.filter((id) => id !== catId)
        : [...prev.categories, catId];
      const allowedTopics = new Set(
        topics
          .filter((t) => nextCats.includes(String(t.category?._id || t.category)))
          .map((t) => String(t._id))
      );
      return {
        ...prev,
        categories: nextCats,
        topics: prev.topics.filter((tId) => allowedTopics.has(tId)),
      };
    });
    if (fieldErrors.categories) {
      setFieldErrors((prev) => ({ ...prev, categories: '' }));
    }
  };

  const toggleTopic = (topicId) => {
    setForm((prev) => {
      const exists = prev.topics.includes(topicId);
      return {
        ...prev,
        topics: exists ? prev.topics.filter((id) => id !== topicId) : [...prev.topics, topicId],
      };
    });
  };

  const handleDifficultyChange = (nextDiff) => {
    setForm((prev) => ({
      ...prev,
      difficulty: nextDiff,
      difficulties: nextDiff === 'mixed' ? prev.difficulties : [nextDiff],
    }));
  };

  const toggleCriteriaDifficulty = (level) => {
    setForm((prev) => {
      const exists = prev.difficulties.includes(level);
      const next = exists
        ? prev.difficulties.filter((d) => d !== level)
        : [...prev.difficulties, level];
      return {
        ...prev,
        difficulties: next,
        difficulty: next.length === 1 ? next[0] : 'mixed',
      };
    });
  };

  const commitTags = (raw, existing) => {
    const incoming = raw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const merged = [...existing];
    incoming.forEach((tag) => {
      if (!merged.some((e) => e.toLowerCase() === tag.toLowerCase())) {
        merged.push(tag);
      }
    });
    return merged;
  };

  const handleAddTag = () => {
    if (!form.tagDraft.trim()) return;
    setForm((prev) => ({
      ...prev,
      companyTags: commitTags(prev.tagDraft, prev.companyTags),
      tagDraft: '',
    }));
  };

  const validate = () => {
    const errs = {};
    if (!form.title.trim()) errs.title = 'Test title is required.';
    const dur = Number(form.durationMinutes);
    if (!Number.isFinite(dur) || dur < 5 || dur > 240) {
      errs.durationMinutes = 'Duration must be between 5 and 240 minutes.';
    }
    const qCount = Number(form.totalQuestions);
    if (!Number.isFinite(qCount) || qCount < 1) {
      errs.totalQuestions = 'Total questions must be at least 1.';
    }
    const marks = Number(form.totalMarks);
    if (!Number.isFinite(marks) || marks < 1) {
      errs.totalMarks = 'Total marks must be at least 1.';
    }
    if (form.categories.length === 0 && !(mockTest?.questions?.length > 0)) {
      errs.categories = 'Select at least one category for question selection.';
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    if (!validate()) return;

    const finalTags = form.tagDraft.trim()
      ? commitTags(form.tagDraft, form.companyTags)
      : form.companyTags;

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.categories.length === 1 ? form.categories[0] : null,
      difficulty: form.difficulty,
      durationMinutes: Number(form.durationMinutes),
      totalQuestions: Number(form.totalQuestions),
      totalMarks: Number(form.totalMarks),
      negativeMarkingEnabled: Boolean(form.negativeMarkingEnabled),
      isFeatured: Boolean(form.isFeatured),
      companyTags: finalTags,
      selectionCriteria: {
        categories: form.categories,
        topics: form.topics,
        difficulties: form.difficulties,
        shuffleQuestions: Boolean(form.shuffleQuestions),
        shuffleOptions: Boolean(form.shuffleOptions),
      },
    };

    setSubmitting(true);
    try {
      const saved = isEditing
        ? await updateAdminMockTest(mockTest._id, payload)
        : await createAdminMockTest(payload);
      onSaved?.(saved, isEditing ? 'updated' : 'created');
      onClose?.();
    } catch (err) {
      setApiError(err.message || 'Unable to save mock test.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={submitting ? undefined : onClose}
      title={isEditing ? 'Edit Mock Test' : 'Create New Mock Test'}
      subtitle="Configure timing, question pool selection rules, marking scheme, and company tags."
      maxWidth="max-w-3xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="admin-mock-test-form" disabled={submitting}>
            {submitting
              ? isEditing
                ? 'Saving...'
                : 'Creating...'
              : isEditing
              ? 'Save Changes'
              : 'Create Draft Test'}
          </Button>
        </>
      }
    >
      <form id="admin-mock-test-form" onSubmit={handleSubmit} noValidate className="space-y-5">
        <ErrorBanner message={apiError} />

        <div>
          <label htmlFor="mt-title" className="block text-sm font-medium text-slate-700 mb-1.5">
            Test Title <span className="text-rose-600">*</span>
          </label>
          <input
            id="mt-title"
            type="text"
            value={form.title}
            onChange={(e) => {
              setForm((prev) => ({ ...prev, title: e.target.value }));
              if (fieldErrors.title) setFieldErrors((prev) => ({ ...prev, title: '' }));
            }}
            placeholder="e.g. Campus Placement Quantitative Sprint #02"
            className={`w-full px-3.5 py-2 text-sm rounded-lg border focus:outline-none focus:ring-2 ${
              fieldErrors.title
                ? 'border-rose-400 focus:ring-rose-500'
                : 'border-slate-300 focus:ring-blue-600'
            }`}
          />
          {fieldErrors.title && <p className="mt-1 text-xs text-rose-600">{fieldErrors.title}</p>}
        </div>

        <div>
          <label htmlFor="mt-desc" className="block text-sm font-medium text-slate-700 mb-1.5">
            Description &amp; Overview
          </label>
          <textarea
            id="mt-desc"
            rows={2}
            value={form.description}
            onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
            placeholder="Brief test summary shown to students..."
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        {/* Duration, Question Count, Marks, Difficulty */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
          <div>
            <label htmlFor="mt-duration" className="block text-xs font-medium text-slate-700 mb-1">
              Duration (mins) <span className="text-rose-600">*</span>
            </label>
            <input
              id="mt-duration"
              type="number"
              min={5}
              max={240}
              value={form.durationMinutes}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, durationMinutes: e.target.value }));
                if (fieldErrors.durationMinutes) {
                  setFieldErrors((prev) => ({ ...prev, durationMinutes: '' }));
                }
              }}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            {fieldErrors.durationMinutes && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.durationMinutes}</p>
            )}
          </div>

          <div>
            <label htmlFor="mt-questions" className="block text-xs font-medium text-slate-700 mb-1">
              Questions <span className="text-rose-600">*</span>
            </label>
            <input
              id="mt-questions"
              type="number"
              min={1}
              value={form.totalQuestions}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, totalQuestions: e.target.value }));
                if (fieldErrors.totalQuestions) {
                  setFieldErrors((prev) => ({ ...prev, totalQuestions: '' }));
                }
              }}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            {fieldErrors.totalQuestions && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.totalQuestions}</p>
            )}
          </div>

          <div>
            <label htmlFor="mt-marks" className="block text-xs font-medium text-slate-700 mb-1">
              Total Marks <span className="text-rose-600">*</span>
            </label>
            <input
              id="mt-marks"
              type="number"
              min={1}
              value={form.totalMarks}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, totalMarks: e.target.value }));
                if (fieldErrors.totalMarks) {
                  setFieldErrors((prev) => ({ ...prev, totalMarks: '' }));
                }
              }}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            {fieldErrors.totalMarks && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.totalMarks}</p>
            )}
          </div>

          <div>
            <label htmlFor="mt-difficulty" className="block text-xs font-medium text-slate-700 mb-1">
              Difficulty Label
            </label>
            <select
              id="mt-difficulty"
              value={form.difficulty}
              onChange={(e) => handleDifficultyChange(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {TEST_DIFFICULTIES.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Categories Selection */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-700">
              Question Categories <span className="text-rose-600">*</span>
            </span>
            <span className="text-xs text-slate-500">
              {form.categories.length} selected
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {categories.map((cat) => {
              const checked = form.categories.includes(cat._id);
              return (
                <label
                  key={cat._id}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-sm cursor-pointer transition-colors ${
                    checked
                      ? 'bg-blue-50 border-blue-300 text-blue-900 font-medium'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCategory(cat._id)}
                      className="w-4 h-4 text-blue-700 rounded cursor-pointer"
                    />
                    <span className="truncate">{cat.name}</span>
                  </span>
                  <span className="text-xs font-mono-metric text-slate-500 shrink-0">
                    {cat.questionCount ?? 0} Qs
                  </span>
                </label>
              );
            })}
          </div>
          {fieldErrors.categories && (
            <p className="text-xs text-rose-600">{fieldErrors.categories}</p>
          )}
        </div>

        {/* Dependent Topics Selection */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-700">
              Topics Filter (Optional)
            </span>
            <span className="text-xs text-slate-500">
              {form.topics.length === 0
                ? 'All topics in selected categories'
                : `${form.topics.length} topic(s) selected`}
            </span>
          </div>
          {form.categories.length === 0 ? (
            <p className="text-xs text-slate-500 p-3 rounded-lg bg-slate-50 border border-slate-200">
              Select at least one category above to filter by specific topics.
            </p>
          ) : availableTopics.length === 0 ? (
            <p className="text-xs text-slate-500 p-3 rounded-lg bg-slate-50 border border-slate-200">
              No topics found for the selected category.
            </p>
          ) : (
            <div className="max-h-40 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              {availableTopics.map((top) => {
                const checked = form.topics.includes(top._id);
                return (
                  <label
                    key={top._id}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
                      checked
                        ? 'bg-teal-50 border-teal-300 text-teal-900 font-medium'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleTopic(top._id)}
                        className="w-3.5 h-3.5 text-teal-600 rounded cursor-pointer"
                      />
                      <span className="truncate">{top.name}</span>
                    </span>
                    <span className="font-mono-metric text-[11px] text-slate-500">
                      {top.questionCount ?? 0}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        {/* Question Pool Difficulty Filter & Marking Options */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
          <div className="space-y-2">
            <span className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Pool Difficulty Filter
            </span>
            <div className="flex flex-wrap gap-3">
              {['easy', 'medium', 'hard'].map((level) => (
                <label
                  key={level}
                  className="inline-flex items-center gap-1.5 text-sm text-slate-700 capitalize cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={form.difficulties.includes(level)}
                    onChange={() => toggleCriteriaDifficulty(level)}
                    className="w-4 h-4 text-blue-700 rounded cursor-pointer"
                  />
                  {level}
                </label>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">
              Leave unchecked to include questions of any difficulty.
            </p>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Marking &amp; Delivery Rules
            </span>
            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.negativeMarkingEnabled}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, negativeMarkingEnabled: e.target.checked }))
                }
                className="w-4 h-4 text-blue-700 rounded cursor-pointer"
              />
              Enable negative marking
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.shuffleQuestions}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, shuffleQuestions: e.target.checked }))
                }
                className="w-4 h-4 text-blue-700 rounded cursor-pointer"
              />
              Shuffle question order per student
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.shuffleOptions}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, shuffleOptions: e.target.checked }))
                }
                className="w-4 h-4 text-blue-700 rounded cursor-pointer"
              />
              Shuffle answer option order
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) => setForm((prev) => ({ ...prev, isFeatured: e.target.checked }))}
                className="w-4 h-4 text-blue-700 rounded cursor-pointer"
              />
              Feature in catalog
            </label>
          </div>
        </div>

        {/* Company / Exam Tags */}
        <div>
          <label htmlFor="mt-tags" className="block text-sm font-medium text-slate-700 mb-1.5">
            Company / Exam Tags
          </label>
          <div className="flex gap-2">
            <input
              id="mt-tags"
              type="text"
              value={form.tagDraft}
              onChange={(e) => setForm((prev) => ({ ...prev, tagDraft: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault();
                  handleAddTag();
                }
              }}
              placeholder="e.g. TCS NQT, Amazon, CAT"
              className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <Button type="button" variant="secondary" size="sm" onClick={handleAddTag}>
              Add Tag
            </Button>
          </div>
          {form.companyTags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {form.companyTags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        companyTags: prev.companyTags.filter((t) => t !== tag),
                      }))
                    }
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
