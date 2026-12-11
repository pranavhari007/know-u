import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, History, Play } from 'lucide-react';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/ui/StateViews';
import { useAuth } from '../../context/AuthContext';
import {
  fetchPublicMockTests,
  fetchStudentAttempts,
  formatDurationSeconds,
} from '../../api/mockTestApi';

const STATUS_BADGE = {
  submitted: { tone: 'teal', label: 'Submitted' },
  timed_out: { tone: 'amber', label: 'Timed Out' },
  in_progress: { tone: 'blue', label: 'In Progress' },
};

export default function StudentHistoryPage() {
  const { user } = useAuth();
  const isStudent = user?.role === 'student';

  const [attempts, setAttempts] = useState([]);
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [attemptsData, testsData] = await Promise.all([
        isStudent ? fetchStudentAttempts(50) : Promise.resolve([]),
        fetchPublicMockTests().catch(() => []),
      ]);
      setAttempts(attemptsData);
      setTests(testsData);
    } catch (err) {
      setError(err.message || 'Unable to load test history.');
    } finally {
      setLoading(false);
    }
  }, [isStudent]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const testTitleById = useMemo(() => {
    const map = new Map();
    tests.forEach((t) => map.set(String(t._id), t.title));
    return map;
  }, [tests]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Test History</h2>
          <p className="text-sm text-slate-600">
            Chronological log of your mock test attempts, scores, accuracy, and detailed reviews.
          </p>
        </div>
        <Link to="/student/tests">
          <Button size="sm">Take a Mock Test</Button>
        </Link>
      </div>

      <ErrorBanner message={error} onRetry={loadHistory} />

      {loading ? (
        <LoadingState label="Loading your test attempts..." />
      ) : !isStudent ? (
        <EmptyState
          title="Student History Only"
          description="Sign in with a student account to view mock test attempt history."
        />
      ) : attempts.length === 0 ? (
        <EmptyState
          title="No test attempts yet"
          description="Launch your first timed mock test to start tracking scores, accuracy, and explanations."
          action={
            <Link to="/student/tests">
              <Button size="sm">
                <History className="w-4 h-4" /> Browse Mock Tests
              </Button>
            </Link>
          }
        />
      ) : (
        <Card padding="p-0" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3.5">Mock Test</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Started</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Status</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Score</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Accuracy</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Time Taken</th>
                  <th className="px-5 py-3.5 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attempts.map((attempt) => {
                  const statusMeta = STATUS_BADGE[attempt.status] || STATUS_BADGE.submitted;
                  const title =
                    testTitleById.get(String(attempt.mockTest)) || 'Mock Test Assessment';
                  const inProgress = attempt.status === 'in_progress';

                  return (
                    <tr key={attempt.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5 font-medium text-slate-900">{title}</td>
                      <td className="px-5 py-3.5 text-slate-600 font-mono-metric text-xs whitespace-nowrap">
                        {new Date(attempt.startedAt).toLocaleString()}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      </td>
                      <td className="px-5 py-3.5 font-mono-metric font-semibold text-slate-900 whitespace-nowrap">
                        {inProgress
                          ? 'Pending'
                          : `${attempt.score ?? 0} / ${attempt.maxScore ?? 0} (${attempt.percentage ?? 0}%)`}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {inProgress ? (
                          <span className="text-xs text-slate-400">—</span>
                        ) : (
                          <Badge tone="teal">{attempt.accuracyPercentage ?? 0}%</Badge>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 font-mono-metric text-xs whitespace-nowrap">
                        {inProgress ? 'Active' : formatDurationSeconds(attempt.totalTimeSeconds)}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {inProgress ? (
                          <Link to={`/student/attempts/${attempt.id}`}>
                            <Button size="sm">
                              <Play className="w-3.5 h-3.5" /> Resume
                            </Button>
                          </Link>
                        ) : (
                          <Link to={`/student/attempts/${attempt.id}/result`}>
                            <Button size="sm" variant="secondary">
                              <Eye className="w-3.5 h-3.5" /> View Result
                            </Button>
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
