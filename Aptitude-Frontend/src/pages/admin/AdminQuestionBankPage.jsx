import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Edit3,
  Eye,
  Filter,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Pagination from '../../components/ui/Pagination';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/ui/StateViews';
import QuestionFormModal from '../../components/admin/QuestionFormModal';
import QuestionDetailModal from '../../components/admin/QuestionDetailModal';
import {
  QUESTION_DIFFICULTIES,
  QUESTION_TYPES,
  deleteAdminQuestion,
  fetchAdminQuestions,
  fetchCategories,
  fetchTopics,
  formatCorrectAnswer,
  getQuestionTypeLabel,
} from '../../api/questionBankApi';

const DIFFICULTY_TONE = {
  easy: 'teal',
  medium: 'amber',
  hard: 'rose',
};

export default function AdminQuestionBankPage() {
  const [questions, setQuestions] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 });
  const [categories, setCategories] = useState([]);
  const [allTopics, setAllTopics] = useState([]);

  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState({
    search: '',
    category: '',
    topic: '',
    difficulty: '',
    questionType: '',
    page: 1,
    limit: 10,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toastMessage, setToastMessage] = useState('');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [viewingQuestion, setViewingQuestion] = useState(null);
  const [deletingQuestion, setDeletingQuestion] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Load categories & topics once from API
  useEffect(() => {
    let active = true;
    Promise.all([fetchCategories(), fetchTopics()])
      .then(([cats, tops]) => {
        if (!active) return;
        setCategories(cats);
        setAllTopics(tops);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Failed to load categories and topics.');
      });
    return () => {
      active = false;
    };
  }, []);

  // Debounce search input -> filters.search
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) => {
        if (prev.search === searchInput) return prev;
        return { ...prev, search: searchInput, page: 1 };
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchAdminQuestions(filters);
      // Defensive client-side guard if backend does not yet filter by questionType
      const items = filters.questionType
        ? result.items.filter((item) => item.questionType === filters.questionType)
        : result.items;

      setQuestions(items);
      setPagination(result.pagination);
    } catch (err) {
      setError(err.message || 'Failed to load questions.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  // Auto-dismiss success notice
  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = setTimeout(() => setToastMessage(''), 4000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const availableTopics = useMemo(() => {
    if (!filters.category) return allTopics;
    return allTopics.filter((topic) => (topic.category?._id || topic.category) === filters.category);
  }, [allTopics, filters.category]);

  const hasActiveFilters = Boolean(
    filters.search || filters.category || filters.topic || filters.difficulty || filters.questionType
  );

  const handleResetFilters = () => {
    setSearchInput('');
    setFilters((prev) => ({
      ...prev,
      search: '',
      category: '',
      topic: '',
      difficulty: '',
      questionType: '',
      page: 1,
    }));
  };

  const handleCategoryFilterChange = (categoryId) => {
    setFilters((prev) => ({
      ...prev,
      category: categoryId,
      topic: '',
      page: 1,
    }));
  };

  const handleOpenCreate = () => {
    setEditingQuestion(null);
    setFormModalOpen(true);
  };

  const handleOpenEdit = (question) => {
    setEditingQuestion(question);
    setFormModalOpen(true);
  };

  const handleSaved = (_savedQuestion, mode) => {
    setToastMessage(
      mode === 'updated' ? 'Question updated successfully.' : 'New question added to the bank.'
    );
    loadQuestions();
  };

  const handleConfirmDelete = async () => {
    if (!deletingQuestion) return;
    setDeleting(true);
    setError('');
    try {
      await deleteAdminQuestion(deletingQuestion._id);
      setToastMessage('Question deleted from the bank.');
      setDeletingQuestion(null);
      loadQuestions();
    } catch (err) {
      setError(err.message || 'Failed to delete question.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Question Bank</h2>
          <p className="text-sm text-slate-600">
            Browse, filter, create, edit, and curate aptitude questions across all categories.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/admin/import">
            <Button variant="secondary" size="sm">
              <Upload className="w-4 h-4" /> Bulk Import
            </Button>
          </Link>
          <Button size="sm" onClick={handleOpenCreate}>
            <Plus className="w-4 h-4" /> Add Question
          </Button>
        </div>
      </div>

      {toastMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
            <span>{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage('')}
            aria-label="Dismiss notification"
            className="text-teal-700 hover:text-teal-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <ErrorBanner message={error} onRetry={loadQuestions} />

      {/* Search & Filters */}
      <Card padding="p-4">
        <div className="space-y-3">
          <div className="flex flex-col lg:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="search"
                aria-label="Search questions"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by question text or company/exam tag..."
                className="w-full pl-9 pr-9 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={handleResetFilters} className="shrink-0">
                <RotateCcw className="w-3.5 h-3.5" /> Reset Filters
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="filter-category" className="block text-xs font-medium text-slate-600 mb-1">
                Category
              </label>
              <select
                id="filter-category"
                value={filters.category}
                onChange={(e) => handleCategoryFilterChange(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat._id} value={cat._id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-topic" className="block text-xs font-medium text-slate-600 mb-1">
                Topic
              </label>
              <select
                id="filter-topic"
                value={filters.topic}
                onChange={(e) => setFilters((prev) => ({ ...prev, topic: e.target.value, page: 1 }))}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="">
                  {filters.category ? 'All Topics in Category' : 'All Topics'}
                </option>
                {availableTopics.map((top) => (
                  <option key={top._id} value={top._id}>
                    {top.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-difficulty" className="block text-xs font-medium text-slate-600 mb-1">
                Difficulty
              </label>
              <select
                id="filter-difficulty"
                value={filters.difficulty}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, difficulty: e.target.value, page: 1 }))
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="">All Difficulties</option>
                {QUESTION_DIFFICULTIES.map((diff) => (
                  <option key={diff.value} value={diff.value}>
                    {diff.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-type" className="block text-xs font-medium text-slate-600 mb-1">
                Question Type
              </label>
              <select
                id="filter-type"
                value={filters.questionType}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, questionType: e.target.value, page: 1 }))
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="">All Question Types</option>
                {QUESTION_TYPES.map((qt) => (
                  <option key={qt.value} value={qt.value}>
                    {qt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </Card>

      {/* Table / Loading / Empty */}
      {loading ? (
        <LoadingState label="Loading question bank..." />
      ) : questions.length === 0 ? (
        <EmptyState
          title={hasActiveFilters ? 'No questions match your filters' : 'Your question bank is empty'}
          description={
            hasActiveFilters
              ? 'Try clearing or broadening your search and filter selections.'
              : 'Add your first aptitude question manually or upload an Excel/CSV file.'
          }
          action={
            hasActiveFilters ? (
              <Button variant="secondary" size="sm" onClick={handleResetFilters}>
                <Filter className="w-4 h-4" /> Clear All Filters
              </Button>
            ) : (
              <div className="flex flex-wrap justify-center gap-2">
                <Button size="sm" onClick={handleOpenCreate}>
                  <Plus className="w-4 h-4" /> Add Question
                </Button>
                <Link to="/admin/import">
                  <Button variant="secondary" size="sm">
                    <Upload className="w-4 h-4" /> Import Questions
                  </Button>
                </Link>
              </div>
            )
          }
        />
      ) : (
        <Card padding="p-0" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3 min-w-[280px]">Question</th>
                  <th className="px-4 py-3 whitespace-nowrap">Category &amp; Topic</th>
                  <th className="px-4 py-3 whitespace-nowrap">Type</th>
                  <th className="px-4 py-3 whitespace-nowrap">Difficulty</th>
                  <th className="px-4 py-3 whitespace-nowrap">Marks</th>
                  <th className="px-4 py-3 whitespace-nowrap">Answer</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {questions.map((q) => (
                  <tr key={q._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3.5 align-top">
                      <p className="font-medium text-slate-900 line-clamp-2">{q.questionText}</p>
                      {q.tags?.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {q.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px] font-medium"
                            >
                              {tag}
                            </span>
                          ))}
                          {q.tags.length > 3 && (
                            <span className="px-1.5 py-0.5 text-[11px] text-slate-500">
                              +{q.tags.length - 3} more
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-slate-800">
                          {q.category?.name || '—'}
                        </p>
                        <p className="text-xs text-slate-500">{q.topic?.name || '—'}</p>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <Badge tone={q.questionType === 'mcq_multiple' ? 'indigo' : 'slate'}>
                        {q.questionType === 'mcq_multiple'
                          ? 'Multi MCQ'
                          : q.questionType === 'mcq_single'
                          ? 'Single MCQ'
                          : getQuestionTypeLabel(q.questionType)}
                      </Badge>
                    </td>

                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <Badge tone={DIFFICULTY_TONE[q.difficulty] || 'slate'} className="capitalize">
                        {q.difficulty}
                      </Badge>
                    </td>

                    <td className="px-4 py-3.5 align-top whitespace-nowrap font-mono-metric text-xs text-slate-700">
                      +{q.marks ?? 1} / -{q.negativeMarks ?? 0}
                    </td>

                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <Badge tone="teal">{formatCorrectAnswer(q)}</Badge>
                    </td>

                    <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setViewingQuestion(q)}
                          aria-label="View question details"
                          title="View details"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(q)}
                          aria-label="Edit question"
                          title="Edit question"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-teal-700 hover:bg-teal-50 transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingQuestion(q)}
                          aria-label="Delete question"
                          title="Delete question"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            page={pagination.page}
            pages={pagination.pages}
            total={pagination.total}
            limit={filters.limit}
            onPageChange={(nextPage) => setFilters((prev) => ({ ...prev, page: nextPage }))}
            onLimitChange={(nextLimit) =>
              setFilters((prev) => ({ ...prev, limit: nextLimit, page: 1 }))
            }
          />
        </Card>
      )}

      {/* Create / Edit Question Modal */}
      <QuestionFormModal
        open={formModalOpen}
        onClose={() => {
          setFormModalOpen(false);
          setEditingQuestion(null);
        }}
        onSaved={handleSaved}
        question={editingQuestion}
        categories={categories}
      />

      {/* Question Details Modal */}
      <QuestionDetailModal
        open={Boolean(viewingQuestion)}
        onClose={() => setViewingQuestion(null)}
        question={viewingQuestion}
        onEdit={handleOpenEdit}
        onDelete={setDeletingQuestion}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deletingQuestion)}
        onClose={() => setDeletingQuestion(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Question"
        message="Are you sure you want to permanently remove this question from the Question Bank? This action cannot be undone."
        details={deletingQuestion?.questionText}
        confirmLabel="Delete Question"
        variant="danger"
        loading={deleting}
      />
    </div>
  );
}
