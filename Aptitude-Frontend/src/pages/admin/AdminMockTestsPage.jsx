import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Clock,
  Edit3,
  FileText,
  Globe,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/ui/StateViews';
import MockTestFormModal from '../../components/admin/MockTestFormModal';
import { fetchCategories, fetchTopics } from '../../api/questionBankApi';
import {
  archiveAdminMockTest,
  deleteAdminMockTest,
  fetchAdminMockTests,
  publishAdminMockTest,
} from '../../api/mockTestApi';

function getTestStatus(test) {
  if (test.isArchived) return { key: 'archived', label: 'Archived', tone: 'slate' };
  if (test.isPublished) return { key: 'published', label: 'Published', tone: 'teal' };
  return { key: 'draft', label: 'Draft', tone: 'amber' };
}

export default function AdminMockTestsPage() {
  const [tests, setTests] = useState([]);
  const [categories, setCategories] = useState([]);
  const [topics, setTopics] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all | published | draft | archived

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingTest, setEditingTest] = useState(null);
  const [archivingTest, setArchivingTest] = useState(null);
  const [deletingTest, setDeletingTest] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [testsData, catsData, topicsData] = await Promise.all([
        fetchAdminMockTests(),
        fetchCategories(),
        fetchTopics(),
      ]);
      setTests(testsData);
      setCategories(catsData);
      setTopics(topicsData);
    } catch (err) {
      setError(err.message || 'Failed to load mock tests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const categoryNameById = useMemo(() => {
    const map = new Map();
    categories.forEach((c) => map.set(String(c._id), c.name));
    return map;
  }, [categories]);

  const filteredTests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tests.filter((test) => {
      const st = getTestStatus(test).key;
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (q) {
        const hay = [test.title, test.description, ...(test.companyTags || [])]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tests, search, statusFilter]);

  const handlePublish = async (test) => {
    setError('');
    try {
      await publishAdminMockTest(test._id);
      setToast(`Published "${test.title}".`);
      loadAll();
    } catch (err) {
      setError(err.message || 'Unable to publish mock test.');
    }
  };

  const handleConfirmArchive = async () => {
    if (!archivingTest) return;
    setActionBusy(true);
    setError('');
    try {
      await archiveAdminMockTest(archivingTest._id);
      setToast(`Archived "${archivingTest.title}".`);
      setArchivingTest(null);
      loadAll();
    } catch (err) {
      setError(err.message || 'Unable to archive mock test.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTest) return;
    setActionBusy(true);
    setError('');
    try {
      await deleteAdminMockTest(deletingTest._id);
      setToast(`Deleted "${deletingTest.title}".`);
      setDeletingTest(null);
      loadAll();
    } catch (err) {
      setDeletingTest(null);
      setError(err.message || 'Unable to delete mock test.');
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Mock Test Management</h2>
          <p className="text-sm text-slate-600">
            Create, configure, publish, and archive timed mock tests across categories and topics.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setEditingTest(null);
            setFormOpen(true);
          }}
        >
          <Plus className="w-4 h-4" /> Create Mock Test
        </Button>
      </div>

      {toast && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
            <span>{toast}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast('')}
            aria-label="Dismiss notification"
            className="text-teal-700 hover:text-teal-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <ErrorBanner message={error} onRetry={loadAll} />

      {/* Search & Status Tabs */}
      <Card padding="p-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="search"
              aria-label="Search mock tests"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search mock tests by title or tag..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
            {[
              { key: 'all', label: `All (${tests.length})` },
              {
                key: 'published',
                label: `Published (${tests.filter((t) => getTestStatus(t).key === 'published').length})`,
              },
              {
                key: 'draft',
                label: `Draft (${tests.filter((t) => getTestStatus(t).key === 'draft').length})`,
              },
              {
                key: 'archived',
                label: `Archived (${tests.filter((t) => getTestStatus(t).key === 'archived').length})`,
              },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  statusFilter === tab.key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {loading ? (
        <LoadingState label="Loading mock tests..." />
      ) : filteredTests.length === 0 ? (
        <EmptyState
          title="No mock tests found"
          description="Create a new mock test blueprint or clear your search/status filter."
          action={
            <Button
              size="sm"
              onClick={() => {
                setEditingTest(null);
                setFormOpen(true);
              }}
            >
              <Plus className="w-4 h-4" /> Create Mock Test
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTests.map((test) => {
            const st = getTestStatus(test);
            const criteriaCats = (test.selectionCriteria?.categories || [])
              .map((id) => categoryNameById.get(String(id)))
              .filter(Boolean);
            const categoryLabel = test.category?.name
              ? test.category.name
              : criteriaCats.length > 0
              ? criteriaCats.join(', ')
              : 'Multi-category / Explicit';

            return (
              <Card key={test._id} className="flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={st.tone}>{st.label}</Badge>
                      <Badge tone="blue" className="capitalize">
                        {test.difficulty}
                      </Badge>
                      {test.isFeatured && <Badge tone="indigo">Featured</Badge>}
                    </div>
                    <span className="text-xs font-mono-metric text-slate-500">
                      {test.negativeMarkingEnabled ? 'Negative: On' : 'Negative: Off'}
                    </span>
                  </div>

                  <h3 className="mt-3 text-base sm:text-lg font-bold text-slate-900">
                    {test.title}
                  </h3>
                  {test.description && (
                    <p className="mt-1 text-xs sm:text-sm text-slate-600 line-clamp-2">
                      {test.description}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-600 font-mono-metric">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" /> {test.durationMinutes} mins
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5 text-slate-400" /> {test.totalQuestions} Qs
                      · {test.totalMarks} Marks
                    </span>
                  </div>

                  <p className="mt-2 text-xs text-slate-500">
                    <strong>Categories:</strong> {categoryLabel}
                  </p>

                  {test.companyTags?.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {test.companyTags.map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px] font-medium"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setEditingTest(test);
                        setFormOpen(true);
                      }}
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </Button>

                    {!test.isPublished && (
                      <Button size="sm" onClick={() => handlePublish(test)}>
                        <Globe className="w-3.5 h-3.5" /> Publish
                      </Button>
                    )}

                    {!test.isArchived && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setArchivingTest(test)}
                      >
                        <Archive className="w-3.5 h-3.5" /> Archive
                      </Button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setDeletingTest(test)}
                    aria-label={`Delete ${test.title}`}
                    title="Delete mock test"
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <MockTestFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingTest(null);
        }}
        onSaved={(_saved, mode) => {
          setToast(
            mode === 'updated'
              ? 'Mock test updated successfully.'
              : 'Mock test draft created. Publish it when ready.'
          );
          loadAll();
        }}
        mockTest={editingTest}
        categories={categories}
        topics={topics}
      />

      <ConfirmDialog
        open={Boolean(archivingTest)}
        onClose={() => setArchivingTest(null)}
        onConfirm={handleConfirmArchive}
        variant="primary"
        title="Archive Mock Test"
        message={`Archiving "${archivingTest?.title}" will unpublish it from the student catalog while preserving existing student attempt records.`}
        confirmLabel="Archive Test"
        loading={actionBusy}
      />

      <ConfirmDialog
        open={Boolean(deletingTest)}
        onClose={() => setDeletingTest(null)}
        onConfirm={handleConfirmDelete}
        variant="danger"
        title="Delete Mock Test"
        message={`Permanently delete "${deletingTest?.title}"? Tests with existing student attempts cannot be deleted and must be archived instead.`}
        confirmLabel="Delete Test"
        loading={actionBusy}
      />
    </div>
  );
}
