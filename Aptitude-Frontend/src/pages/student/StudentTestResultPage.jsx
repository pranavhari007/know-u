import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  HelpCircle,
  Info,
  Target,
  XCircle,
} from 'lucide-react';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import StatCard from '../../components/ui/StatCard';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/ui/StateViews';
import {
  fetchPublicMockTests,
  fetchStudentAttempt,
  formatAnswerLabels,
  formatDurationSeconds,
  isQuestionAnswered,
} from '../../api/mockTestApi';

export default function StudentTestResultPage() {
  const { attemptId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [attempt, setAttempt] = useState(null);
  const [testMeta, setTestMeta] = useState(null);
  const [reviewFilter, setReviewFilter] = useState('all'); // all | correct | incorrect | unanswered
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([fetchStudentAttempt(attemptId), fetchPublicMockTests().catch(() => [])])
      .then(([attemptData, testsList]) => {
        if (!active) return;
        if (attemptData.status === 'in_progress') {
          navigate(`/student/attempts/${attemptId}`, { replace: true });
          return;
        }
        setAttempt(attemptData);
        const found = testsList.find((t) => String(t._id) === String(attemptData.mockTest));
        setTestMeta(found || null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load test results.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [attemptId, navigate]);

  const answers = attempt?.answers || [];
  const totalCount = answers.length || 1;

  const filteredAnswers = useMemo(() => {
    return answers
      .map((item, index) => ({ ...item, questionNumber: index + 1 }))
      .filter((item) => {
        const answered = isQuestionAnswered(item);
        if (reviewFilter === 'correct') return answered && item.isCorrect;
        if (reviewFilter === 'incorrect') return answered && !item.isCorrect;
        if (reviewFilter === 'unanswered') return !answered;
        return true;
      });
  }, [answers, reviewFilter]);

  if (loading) return <LoadingState label="Generating score report and explanations..." />;

  if (error || !attempt) {
    return (
      <div className="space-y-4">
        <ErrorBanner message={error || 'Result not found.'} />
        <Link to="/student/history">
          <Button variant="secondary" size="sm">
            <ArrowLeft className="w-4 h-4" /> Back to Test History
          </Button>
        </Link>
      </div>
    );
  }

  const wasTimedOut = attempt.status === 'timed_out' || Boolean(location.state?.autoSubmitted);
  const correctPct = Math.round(((attempt.correctCount || 0) / totalCount) * 100);
  const incorrectPct = Math.round(((attempt.incorrectCount || 0) / totalCount) * 100);
  const unansweredPct = Math.max(0, 100 - correctPct - incorrectPct);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link
            to="/student/history"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 mb-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Test History
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-bold text-slate-900">
              {testMeta?.title || 'Mock Test Result'}
            </h2>
            <Badge tone={attempt.status === 'timed_out' ? 'amber' : 'teal'}>
              {attempt.status === 'timed_out' ? 'Auto-Submitted (Time Expired)' : 'Submitted'}
            </Badge>
          </div>
          {attempt.submittedAt && (
            <p className="mt-1 text-xs text-slate-500">
              Completed on {new Date(attempt.submittedAt).toLocaleString()}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/student/tests">
            <Button variant="secondary" size="sm">
              Browse More Tests
            </Button>
          </Link>
          <Link to="/student/history">
            <Button size="sm">View All Attempts</Button>
          </Link>
        </div>
      </div>

      {wasTimedOut && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <Info className="w-4 h-4 mt-0.5 shrink-0 text-amber-700" />
          <span>
            The allocated test duration elapsed, so your attempt was automatically submitted and
            scored with all saved responses.
          </span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Score"
          value={`${attempt.score ?? 0} / ${attempt.maxScore ?? 0}`}
          subtitle="Net marks awarded"
          icon={Award}
          tone="blue"
        />
        <StatCard
          title="Percentage"
          value={`${attempt.percentage ?? 0}%`}
          subtitle="Of maximum marks"
          icon={Target}
          tone="indigo"
        />
        <StatCard
          title="Accuracy"
          value={`${attempt.accuracyPercentage ?? 0}%`}
          subtitle="Correct / attempted"
          icon={CheckCircle2}
          tone="teal"
        />
        <StatCard
          title="Time Taken"
          value={formatDurationSeconds(attempt.totalTimeSeconds)}
          subtitle={`Out of ${Math.round((new Date(attempt.expiresAt) - new Date(attempt.startedAt)) / 60000)}m`}
          icon={Clock}
          tone="amber"
        />
      </div>

      {/* Correct / Incorrect / Unanswered Breakdown */}
      <Card className="space-y-4">
        <h3 className="text-base font-bold text-slate-900">Response Breakdown</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">Correct</p>
              <p className="mt-1 text-2xl font-bold font-mono-metric text-teal-900">
                {attempt.correctCount ?? 0}
              </p>
            </div>
            <CheckCircle2 className="w-7 h-7 text-teal-600" />
          </div>
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">
                Incorrect
              </p>
              <p className="mt-1 text-2xl font-bold font-mono-metric text-rose-900">
                {attempt.incorrectCount ?? 0}
              </p>
            </div>
            <XCircle className="w-7 h-7 text-rose-600" />
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Unanswered
              </p>
              <p className="mt-1 text-2xl font-bold font-mono-metric text-slate-900">
                {attempt.unansweredCount ?? 0}
              </p>
            </div>
            <HelpCircle className="w-7 h-7 text-slate-400" />
          </div>
        </div>

        {/* Visual Distribution Bar */}
        <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden flex">
          {correctPct > 0 && (
            <div
              className="bg-teal-600 h-full"
              style={{ width: `${correctPct}%` }}
              title={`Correct: ${attempt.correctCount}`}
            />
          )}
          {incorrectPct > 0 && (
            <div
              className="bg-rose-500 h-full"
              style={{ width: `${incorrectPct}%` }}
              title={`Incorrect: ${attempt.incorrectCount}`}
            />
          )}
          {unansweredPct > 0 && (
            <div
              className="bg-slate-300 h-full"
              style={{ width: `${unansweredPct}%` }}
              title={`Unanswered: ${attempt.unansweredCount}`}
            />
          )}
        </div>
      </Card>

      {/* Question-wise Review & Explanations */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Question-wise Answer Review</h3>
            <p className="text-xs text-slate-500">
              Compare your selected responses against official answers and explanations.
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
            {[
              { key: 'all', label: `All (${answers.length})` },
              { key: 'correct', label: `Correct (${attempt.correctCount ?? 0})` },
              { key: 'incorrect', label: `Incorrect (${attempt.incorrectCount ?? 0})` },
              { key: 'unanswered', label: `Unanswered (${attempt.unansweredCount ?? 0})` },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setReviewFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  reviewFilter === tab.key
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredAnswers.length === 0 ? (
          <EmptyState
            title="No questions in this filter"
            description="Select another status tab to review questions."
          />
        ) : (
          <div className="space-y-4">
            {filteredAnswers.map((item) => {
              const answered = isQuestionAnswered(item);
              const statusBadge = !answered
                ? { tone: 'slate', label: 'Unanswered' }
                : item.isCorrect
                ? { tone: 'teal', label: 'Correct' }
                : { tone: 'rose', label: 'Incorrect' };

              const expectedSet = new Set(
                Array.isArray(item.correctAnswer)
                  ? item.correctAnswer.map((v) => String(v).toUpperCase())
                  : String(item.correctAnswer || '')
                      .split(/[|,]/)
                      .map((v) => v.trim().toUpperCase())
                      .filter(Boolean)
              );

              const selectedSet = new Set(
                Array.isArray(item.selectedAnswer)
                  ? item.selectedAnswer.map((v) => String(v).toUpperCase())
                  : item.selectedAnswer
                  ? [String(item.selectedAnswer).toUpperCase()]
                  : []
              );

              return (
                <Card key={item.question || item.questionNumber} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-800 font-mono-metric text-xs font-bold">
                        Q{item.questionNumber}
                      </span>
                      <Badge tone={statusBadge.tone}>{statusBadge.label}</Badge>
                      <Badge tone="slate">
                        {item.questionType === 'mcq_multiple' ? 'Multiple MCQ' : 'Single MCQ'}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3 text-xs font-mono-metric">
                      <span className="text-slate-500">Time: {item.timeSpentSeconds || 0}s</span>
                      <span
                        className={`font-bold ${
                          item.marksAwarded > 0
                            ? 'text-teal-700'
                            : item.marksAwarded < 0
                            ? 'text-rose-700'
                            : 'text-slate-600'
                        }`}
                      >
                        {item.marksAwarded > 0 ? `+${item.marksAwarded}` : item.marksAwarded ?? 0}{' '}
                        marks
                      </span>
                    </div>
                  </div>

                  <p className="text-sm sm:text-base font-medium text-slate-900 whitespace-pre-wrap">
                    {item.questionText}
                  </p>

                  <div className="grid grid-cols-1 gap-2">
                    {(item.options || []).map((opt) => {
                      const label = String(opt.label).toUpperCase();
                      const isCorrectOpt = expectedSet.has(label);
                      const isChosenOpt = selectedSet.has(label);

                      let boxStyle = 'bg-white border-slate-200 text-slate-700';
                      if (isCorrectOpt) {
                        boxStyle = 'bg-teal-50 border-teal-300 text-teal-950 font-medium';
                      } else if (isChosenOpt && !isCorrectOpt) {
                        boxStyle = 'bg-rose-50 border-rose-300 text-rose-900';
                      }

                      return (
                        <div
                          key={label}
                          className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-sm ${boxStyle}`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-6 h-6 rounded-md text-xs font-bold flex items-center justify-center shrink-0 ${
                                isCorrectOpt
                                  ? 'bg-teal-600 text-white'
                                  : isChosenOpt
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {label}
                            </span>
                            <span className="break-words">{opt.text}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 text-xs font-semibold">
                            {isChosenOpt && (
                              <span className={isCorrectOpt ? 'text-teal-700' : 'text-rose-700'}>
                                Your choice
                              </span>
                            )}
                            {isCorrectOpt && (
                              <span className="inline-flex items-center gap-1 text-teal-700">
                                <CheckCircle2 className="w-4 h-4" /> Correct
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap gap-4 text-xs text-slate-600">
                    <span>
                      Your Answer:{' '}
                      <strong className="text-slate-900">
                        {formatAnswerLabels(item.selectedAnswer)}
                      </strong>
                    </span>
                    <span>
                      Correct Answer:{' '}
                      <strong className="text-teal-700">
                        {formatAnswerLabels(item.correctAnswer)}
                      </strong>
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200/80">
                    <p className="text-xs font-semibold uppercase tracking-wider text-blue-800 mb-1">
                      Explanation
                    </p>
                    <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-wrap">
                      {item.explanation || 'No explanation provided for this question.'}
                    </p>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
