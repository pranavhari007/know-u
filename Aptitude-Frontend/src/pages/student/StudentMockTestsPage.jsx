import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, FileText, Play, RotateCcw, Search, ShieldAlert } from 'lucide-react';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/ui/StateViews';
import { useAuth } from '../../context/AuthContext';
import { fetchCategories } from '../../api/questionBankApi';
import { fetchPublicMockTests, fetchStudentAttempts } from '../../api/mockTestApi';

export default function StudentMockTestsPage() {
  const { user } = useAuth();
  const isStudent = user?.role === 'student';

  const [tests, setTests] = useState([]);
  const [categories, setCategories] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [testsData, catsData, attemptsData] = await Promise.all([
        fetchPublicMockTests(),
        fetchCategories(),
        isStudent ? fetchStudentAttempts(50) : Promise.resolve([]),
      ]);
      setTests(testsData);
      setCategories(catsData);
      setAttempts(attemptsData);
    } catch (err) {
      setError(err.message || 'Unable to load available mock tests.');
    } finally {
      setLoading(false);
    }
  }, [isStudent]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeAttemptByTestId = useMemo(() => {
    const map = new Map();
    attempts.forEach((attempt) => {
      if (attempt.status === 'in_progress' && !map.has(String(attempt.mockTest))) {
        map.set(String(attempt.mockTest), attempt);
      }
    });
    return map;
  }, [attempts]);

  const completedCountByTestId = useMemo(() => {
    const map = new Map();
    attempts.forEach((attempt) => {
      if (attempt.status !== 'in_progress') {
        const key = String(attempt.mockTest);
        map.set(key, (map.get(key) || 0) + 1);
      }
    });
    return map;
  }, [attempts]);

  const activeAttemptsList = useMemo(
    () => attempts.filter((a) => a.status === 'in_progress'),
    [attempts]
  );

  const filteredTests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tests.filter((test) => {
      if (difficultyFilter && test.difficulty !== difficultyFilter) return false;
      if (categoryFilter) {
        const directCat = String(test.category?._id || test.category || '');
        const criteriaCats = (test.selectionCriteria?.categories || []).map(String);
        if (directCat !== categoryFilter && !criteriaCats.includes(categoryFilter)) {
          return false;
        }
      }
      if (q) {
        const hay = [
          test.title,
          test.description,
          test.category?.name,
          ...(test.companyTags || []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tests, search, categoryFilter, difficultyFilter]);

  const hasFilters = Boolean(search || categoryFilter || difficultyFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Available Mock Tests</h2>
          <p className="text-sm text-slate-600">
            Select a timed aptitude assessment, review test instructions, and start your attempt.
          </p>
        </div>
        <Link to="/student/history">
          <Button variant="secondary" size="sm">
            View Test History
          </Button>
        </Link>
      </div>

      {!isStudent && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-900">
          <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0 text-amber-700" />
          <span>
            You are signed in as an <strong>Admin</strong>. Test attempts and scoring are restricted
            to Student accounts.
          </span>
        </div>
      )}

      {activeAttemptsList.length > 0 && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-blue-950">
            <span className="font-semibold">Active Test In Progress:</span> You have{' '}
            {activeAttemptsList.length} ongoing test attempt
            {activeAttemptsList.length > 1 ? 's' : ''}. Resume before the server timer expires.
          </div>
          <Link to={`/student/attempts/${activeAttemptsList[0].id}`}>
            <Button size="sm">
              <Play className="w-3.5 h-3.5" /> Resume Active Test
            </Button>
          </Link>
        </div>
      )}

      {/* Search & Filters */}
      <Card padding="p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="relative md:col-span-5">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="search"
              aria-label="Search mock tests"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search mock tests or company tags..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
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

          <div className="md:col-span-2">
            <select
              aria-label="Filter by difficulty"
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="">All Levels</option>
              <option value="mixed">Mixed</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>

          <div className="md:col-span-2 flex justify-end">
            {hasFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch('');
                  setCategoryFilter('');
                  setDifficultyFilter('');
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </Button>
            )}
          </div>
        </div>
      </Card>

      <ErrorBanner message={error} onRetry={loadData} />

      {loading ? (
        <LoadingState label="Loading published mock tests..." />
      ) : filteredTests.length === 0 ? (
        <EmptyState
          title={hasFilters ? 'No matching mock tests' : 'No mock tests published yet'}
          description={
            hasFilters
              ? 'Try clearing your search or category/difficulty filters.'
              : 'Administrators have not published any mock tests yet.'
          }
          action={
            hasFilters && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearch('');
                  setCategoryFilter('');
                  setDifficultyFilter('');
                }}
              >
                Clear Filters
              </Button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredTests.map((test) => {
            const activeAttempt = activeAttemptByTestId.get(String(test._id));
            const completedCount = completedCountByTestId.get(String(test._id)) || 0;

            return (
              <Card key={test._id} className="flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        tone={test.difficulty === 'hard' ? 'rose' : 'blue'}
                        className="capitalize"
                      >
                        {test.difficulty}
                      </Badge>
                      {test.category?.name && <Badge tone="indigo">{test.category.name}</Badge>}
                      {test.isFeatured && <Badge tone="teal">Featured</Badge>}
                    </div>
                    <span className="text-xs font-mono-metric text-slate-500">
                      {test.negativeMarkingEnabled ? 'Negative Marking' : 'No Negative'}
                    </span>
                  </div>

                  <h3 className="mt-3 text-lg font-bold text-slate-900">{test.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-600 line-clamp-2">{test.description}</p>

                  {test.companyTags?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {test.companyTags.map((tag) => (
                        <Badge key={tag} tone="slate">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 font-mono-metric">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" /> {test.durationMinutes} mins
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5 text-slate-400" /> {test.totalQuestions} Qs ·{' '}
                      {test.totalMarks} Marks
                    </span>
                    {completedCount > 0 && (
                      <span className="text-teal-700 font-sans font-medium">
                        {completedCount} attempt{completedCount > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>

                  {activeAttempt ? (
                    <Link to={`/student/attempts/${activeAttempt.id}`}>
                      <Button size="sm" variant="primary">
                        <Play className="w-3.5 h-3.5" /> Resume Test
                      </Button>
                    </Link>
                  ) : isStudent ? (
                    <Link to={`/student/tests/${test._id}`}>
                      <Button size="sm" variant="primary">
                        Start Test →
                      </Button>
                    </Link>
                  ) : (
                    <Button size="sm" variant="subtle" disabled>
                      Student Only
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
