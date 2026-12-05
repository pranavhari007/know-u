import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileText,
  Play,
  ShieldCheck,
} from 'lucide-react';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/ui/StateViews';
import { useAuth } from '../../context/AuthContext';
import {
  fetchPublicMockTests,
  fetchStudentAttempts,
  startMockTestAttempt,
} from '../../api/mockTestApi';

export default function StudentTestInstructionsPage() {
  const { testId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isStudent = user?.role === 'student';

  const [test, setTest] = useState(null);
  const [activeAttempt, setActiveAttempt] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([
      fetchPublicMockTests(),
      isStudent ? fetchStudentAttempts(50) : Promise.resolve([]),
    ])
      .then(([tests, attempts]) => {
        if (!active) return;
        const found = tests.find((item) => String(item._id) === String(testId)) || null;
        setTest(found);
        const ongoing = attempts.find(
          (a) => String(a.mockTest) === String(testId) && a.status === 'in_progress'
        );
        setActiveAttempt(ongoing || null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load mock test instructions.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [testId, isStudent]);

  const handleStartTest = async () => {
    if (!test) return;
    if (activeAttempt) {
      navigate(`/student/attempts/${activeAttempt.id}`);
      return;
    }

    setStarting(true);
    setError('');
    try {
      const attempt = await startMockTestAttempt(test._id);
      navigate(`/student/attempts/${attempt.id}`);
    } catch (err) {
      setError(err.message || 'Failed to start mock test.');
      setStarting(false);
    }
  };

  if (loading) return <LoadingState label="Loading test instructions..." />;

  if (!test) {
    return (
      <div className="space-y-4">
        <ErrorBanner message={error} />
        <EmptyState
          title="Mock test not found"
          description="This test may have been archived or unpublished."
          action={
            <Link to="/student/tests">
              <Button variant="secondary" size="sm">
                <ArrowLeft className="w-4 h-4" /> Back to Mock Tests
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <Link
          to="/student/tests"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Available Mock Tests
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={test.difficulty === 'hard' ? 'rose' : 'blue'} className="capitalize">
            {test.difficulty}
          </Badge>
          {test.category?.name && <Badge tone="indigo">{test.category.name}</Badge>}
          {test.isFeatured && <Badge tone="teal">Featured</Badge>}
        </div>
        <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900">{test.title}</h2>
        {test.description && <p className="mt-1.5 text-sm text-slate-600">{test.description}</p>}
      </div>

      <ErrorBanner message={error} />

      {/* Key Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card padding="p-4">
          <p className="text-xs font-medium text-slate-500">Duration</p>
          <p className="mt-1 text-xl font-bold font-mono-metric text-slate-900 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-blue-600" /> {test.durationMinutes} mins
          </p>
        </Card>
        <Card padding="p-4">
          <p className="text-xs font-medium text-slate-500">Questions</p>
          <p className="mt-1 text-xl font-bold font-mono-metric text-slate-900 flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-indigo-600" /> {test.totalQuestions}
          </p>
        </Card>
        <Card padding="p-4">
          <p className="text-xs font-medium text-slate-500">Total Marks</p>
          <p className="mt-1 text-xl font-bold font-mono-metric text-slate-900">
            {test.totalMarks}
          </p>
        </Card>
        <Card padding="p-4">
          <p className="text-xs font-medium text-slate-500">Negative Marking</p>
          <p className="mt-1 text-base font-bold text-slate-900">
            {test.negativeMarkingEnabled ? (
              <span className="text-amber-700">Enabled</span>
            ) : (
              <span className="text-teal-700">Disabled</span>
            )}
          </p>
        </Card>
      </div>

      {/* Instructions Card */}
      <Card className="space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
          <ShieldCheck className="w-5 h-5 text-blue-700" />
          <h3 className="text-base font-bold text-slate-900">Assessment Instructions &amp; Rules</h3>
        </div>

        <ul className="space-y-2.5 text-sm text-slate-700 list-disc pl-5">
          <li>
            The countdown timer is synchronized with the server. Once you start, you will have{' '}
            <strong>{test.durationMinutes} minutes</strong> to complete{' '}
            <strong>{test.totalQuestions} questions</strong>.
          </li>
          <li>
            Each question appears one at a time. You can jump to any question anytime using the{' '}
            <strong>Question Palette</strong> or <strong>Previous / Next</strong> controls.
          </li>
          <li>
            Your selected answers and review flags are saved automatically to the server as you
            progress. Use <strong>Clear Answer</strong> to reset a response or{' '}
            <strong>Mark for Review</strong> to revisit a question later.
          </li>
          <li>
            {test.negativeMarkingEnabled
              ? 'Negative marking is active for wrong answers according to each question’s penalty rule. Unanswered questions carry zero penalty.'
              : 'Negative marking is disabled for this test. Unanswered or incorrect answers incur zero penalty.'}
          </li>
          <li>
            When the timer reaches <strong>00:00</strong>, the test will submit automatically and
            display your detailed score report and explanations.
          </li>
        </ul>

        {/* Palette Legend */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Question Palette Legend
          </p>
          <div className="flex flex-wrap gap-4 text-xs text-slate-700">
            <span className="inline-flex items-center gap-2">
              <span className="w-5 h-5 rounded-md bg-teal-600 text-white font-bold flex items-center justify-center">
                1
              </span>
              Answered
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-5 h-5 rounded-md bg-amber-100 text-amber-900 border border-amber-400 font-bold flex items-center justify-center">
                2
              </span>
              Marked for Review
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-5 h-5 rounded-md bg-white text-slate-700 border border-slate-300 font-bold flex items-center justify-center">
                3
              </span>
              Unanswered
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-5 h-5 rounded-md bg-blue-50 text-blue-800 ring-2 ring-blue-700 font-bold flex items-center justify-center">
                4
              </span>
              Current Question
            </span>
          </div>
        </div>

        {/* Start / Resume Confirmation */}
        {activeAttempt ? (
          <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-sm text-blue-950">
              <p className="font-semibold">You have an active in-progress attempt</p>
              <p className="text-xs text-blue-800">
                Started at {new Date(activeAttempt.startedAt).toLocaleTimeString()} · Server expiry:{' '}
                {new Date(activeAttempt.expiresAt).toLocaleTimeString()}
              </p>
            </div>
            <Button onClick={handleStartTest}>
              <Play className="w-4 h-4" /> Resume Attempt
            </Button>
          </div>
        ) : !isStudent ? (
          <div className="flex items-center gap-2 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-4">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Sign in with a student account to launch this mock test attempt.</span>
          </div>
        ) : (
          <div className="pt-2 border-t border-slate-200 space-y-4">
            <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
              />
              <span>
                I have read the instructions and marking scheme, and I am ready to start the timed
                mock test.
              </span>
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link to="/student/tests">
                <Button variant="secondary" disabled={starting}>
                  Cancel
                </Button>
              </Link>
              <Button onClick={handleStartTest} disabled={!confirmed || starting}>
                <CheckCircle2 className="w-4 h-4" />
                {starting ? 'Starting Test...' : 'Start Mock Test'}
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
