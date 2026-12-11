import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eraser,
  Flag,
  LayoutGrid,
  LogOut,
  X,
} from 'lucide-react';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Card from '../../components/ui/Card';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { ErrorBanner, LoadingState } from '../../components/ui/StateViews';
import { getServerNowMs } from '../../api/client';
import {
  fetchPublicMockTests,
  fetchStudentAttempt,
  formatDurationSeconds,
  isQuestionAnswered,
  saveAttemptAnswer,
  submitStudentAttempt,
} from '../../api/mockTestApi';

export default function StudentTestRunnerPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();

  const [attempt, setAttempt] = useState(null);
  const [testMeta, setTestMeta] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingStatus, setSavingStatus] = useState('idle'); // idle | saving | saved | error
  const [error, setError] = useState('');

  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [lastFailedSave, setLastFailedSave] = useState(null);

  const questionEnteredAtRef = useRef(Date.now());
  const autoSubmitTriggeredRef = useRef(false);
  const latestSaveSeqByQuestionRef = useRef(new Map());

  const loadAttempt = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [attemptData, testsList] = await Promise.all([
        fetchStudentAttempt(attemptId),
        fetchPublicMockTests().catch(() => []),
      ]);

      if (attemptData.status !== 'in_progress') {
        navigate(`/student/attempts/${attemptId}/result`, { replace: true });
        return;
      }

      setAttempt(attemptData);
      const foundTest = testsList.find((t) => String(t._id) === String(attemptData.mockTest));
      setTestMeta(foundTest || null);

      const expiresMs = new Date(attemptData.expiresAt).getTime();
      setRemainingSeconds(Math.max(0, Math.floor((expiresMs - getServerNowMs()) / 1000)));
      questionEnteredAtRef.current = Date.now();
    } catch (err) {
      if (err.status === 401) {
        setSessionExpired(true);
        setError('Your session has expired. Please sign in again to continue your test.');
      } else {
        setError(err.message || 'Unable to load test attempt.');
      }
    } finally {
      setLoading(false);
    }
  }, [attemptId, navigate]);

  useEffect(() => {
    loadAttempt();
  }, [loadAttempt]);

  const handleAutoSubmit = useCallback(async () => {
    if (autoSubmitTriggeredRef.current) return;
    autoSubmitTriggeredRef.current = true;
    setSubmitting(true);

    try {
      await submitStudentAttempt(attemptId);
    } catch (err) {
      if (err.status !== 409) {
        setError(err.message || 'Auto-submission encountered an issue.');
      }
    }

    navigate(`/student/attempts/${attemptId}/result`, {
      replace: true,
      state: { autoSubmitted: true },
    });
  }, [attemptId, navigate]);

  // Synchronized server-expiry countdown timer
  useEffect(() => {
    if (!attempt || attempt.status !== 'in_progress') return undefined;

    const expiresMs = new Date(attempt.expiresAt).getTime();
    const tick = () => {
      const secs = Math.max(0, Math.floor((expiresMs - getServerNowMs()) / 1000));
      setRemainingSeconds(secs);
      if (secs <= 0) {
        handleAutoSubmit();
      }
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [attempt, handleAutoSubmit]);

  // Prevent accidental tab close / page reload during an active attempt
  useEffect(() => {
    if (!attempt || attempt.status !== 'in_progress') return undefined;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [attempt]);

  const answers = attempt?.answers || [];
  const currentQuestion = answers[currentIndex] || null;

  const stats = useMemo(() => {
    let answered = 0;
    let marked = 0;
    answers.forEach((item) => {
      if (isQuestionAnswered(item)) answered += 1;
      if (item.markedForReview) marked += 1;
    });
    return {
      total: answers.length,
      answered,
      unanswered: Math.max(0, answers.length - answered),
      marked,
    };
  }, [answers]);

  const getUpdatedTimeSpent = (item) => {
    const delta = Math.max(0, Math.round((Date.now() - questionEnteredAtRef.current) / 1000));
    questionEnteredAtRef.current = Date.now();
    return (item?.timeSpentSeconds || 0) + delta;
  };

  const persistAnswerUpdate = async (questionIndex, patch) => {
    const target = attempt?.answers?.[questionIndex];
    if (!target || submitting) return;

    const nextTime = getUpdatedTimeSpent(target);
    const updatedAnswerItem = {
      ...target,
      ...patch,
      timeSpentSeconds: nextTime,
    };

    const qKey = String(target.question);
    const seq = (latestSaveSeqByQuestionRef.current.get(qKey) || 0) + 1;
    latestSaveSeqByQuestionRef.current.set(qKey, seq);

    // Optimistic UI update
    setAttempt((prev) => {
      if (!prev) return prev;
      const nextAnswers = prev.answers.map((item, idx) =>
        idx === questionIndex ? updatedAnswerItem : item
      );
      return { ...prev, answers: nextAnswers };
    });

    setSavingStatus('saving');
    setError('');
    setLastFailedSave(null);

    const requestPayload = {
      questionId: target.question,
      selectedAnswer: updatedAnswerItem.selectedAnswer,
      markedForReview: updatedAnswerItem.markedForReview,
      timeSpentSeconds: nextTime,
    };

    try {
      const serverAttempt = await saveAttemptAnswer(attemptId, requestPayload);
      // Only update the saved question from serverAttempt if no newer edit happened on it
      setAttempt((prev) => {
        if (!prev) return serverAttempt;
        const latestSeq = latestSaveSeqByQuestionRef.current.get(qKey);
        if (latestSeq !== seq) return prev;
        const serverItem = (serverAttempt.answers || []).find(
          (item) => String(item.question) === qKey
        );
        if (!serverItem) return prev;
        return {
          ...prev,
          expiresAt: serverAttempt.expiresAt || prev.expiresAt,
          answers: prev.answers.map((item) =>
            String(item.question) === qKey ? serverItem : item
          ),
        };
      });
      setSavingStatus('saved');
    } catch (err) {
      if (err.status === 409) {
        // Server auto-submitted on time expiry
        handleAutoSubmit();
        return;
      }
      if (err.status === 401) {
        setSessionExpired(true);
        setSavingStatus('error');
        setError('Your session expired while saving. Sign in again to resume your attempt.');
        return;
      }
      setSavingStatus('error');
      setLastFailedSave({ questionIndex, patch });
      setError(err.message || 'Network error while saving your response. You can retry below.');
    }
  };

  const handleSelectOption = (label) => {
    if (!currentQuestion) return;
    if (currentQuestion.questionType === 'mcq_multiple') {
      const existing = Array.isArray(currentQuestion.selectedAnswer)
        ? currentQuestion.selectedAnswer
        : [];
      const exists = existing.includes(label);
      const nextList = exists
        ? existing.filter((item) => item !== label)
        : [...existing, label].sort();
      persistAnswerUpdate(currentIndex, {
        selectedAnswer: nextList.length > 0 ? nextList : null,
      });
    } else {
      persistAnswerUpdate(currentIndex, { selectedAnswer: label });
    }
  };

  const handleClearAnswer = () => {
    if (!currentQuestion) return;
    persistAnswerUpdate(currentIndex, { selectedAnswer: null });
  };

  const handleToggleMarkForReview = () => {
    if (!currentQuestion) return;
    persistAnswerUpdate(currentIndex, { markedForReview: !currentQuestion.markedForReview });
  };

  const handleNavigateQuestion = useCallback(
    (nextIndex) => {
      if (nextIndex < 0 || nextIndex >= answers.length || nextIndex === currentIndex) return;
      // Record local elapsed time before moving
      const current = answers[currentIndex];
      if (current) {
        const nextTime = getUpdatedTimeSpent(current);
        setAttempt((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            answers: prev.answers.map((item, idx) =>
              idx === currentIndex ? { ...item, timeSpentSeconds: nextTime } : item
            ),
          };
        });
      }
      setCurrentIndex(nextIndex);
      setPaletteOpen(false);
    },
    [answers, currentIndex]
  );

  // Keyboard navigation (ArrowLeft / ArrowRight)
  useEffect(() => {
    if (!attempt || submitModalOpen || exitModalOpen) return undefined;
    const onKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'ArrowLeft') {
        handleNavigateQuestion(currentIndex - 1);
      } else if (e.key === 'ArrowRight') {
        handleNavigateQuestion(currentIndex + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [attempt, currentIndex, handleNavigateQuestion, submitModalOpen, exitModalOpen]);

  const handleManualSubmit = async () => {
    if (submitting || autoSubmitTriggeredRef.current) return;
    autoSubmitTriggeredRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      await submitStudentAttempt(attemptId);
      setSubmitModalOpen(false);
      navigate(`/student/attempts/${attemptId}/result`, { replace: true });
    } catch (err) {
      if (err.status === 409) {
        navigate(`/student/attempts/${attemptId}/result`, { replace: true });
        return;
      }
      autoSubmitTriggeredRef.current = false;
      if (err.status === 401) {
        setSessionExpired(true);
        setError('Your session has expired. Sign in again to submit or resume your attempt.');
      } else {
        setError(err.message || 'Unable to submit mock test.');
      }
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <LoadingState label="Preparing your mock test session..." />
        </div>
      </div>
    );
  }

  if (!attempt || !currentQuestion) {
    return (
      <div className="min-h-screen bg-slate-50 p-6 max-w-2xl mx-auto space-y-4">
        <ErrorBanner message={error || 'Test session unavailable.'} onRetry={loadAttempt} />
        <Button variant="secondary" onClick={() => navigate('/student/tests')}>
          Back to Mock Tests
        </Button>
      </div>
    );
  }

  const isMulti = currentQuestion.questionType === 'mcq_multiple';
  const selectedList = Array.isArray(currentQuestion.selectedAnswer)
    ? currentQuestion.selectedAnswer
    : currentQuestion.selectedAnswer
    ? [String(currentQuestion.selectedAnswer)]
    : [];

  const isUrgent = remainingSeconds !== null && remainingSeconds < 60;
  const isWarning = remainingSeconds !== null && remainingSeconds >= 60 && remainingSeconds < 300;

  const paletteContent = (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-900">Question Palette</h3>
        <span className="text-xs font-mono-metric text-slate-500">
          {stats.answered}/{stats.total} Answered
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="p-2 rounded-lg bg-teal-50 border border-teal-200">
          <p className="font-bold font-mono-metric text-teal-900">{stats.answered}</p>
          <p className="text-[11px] text-teal-700">Answered</p>
        </div>
        <div className="p-2 rounded-lg bg-amber-50 border border-amber-200">
          <p className="font-bold font-mono-metric text-amber-900">{stats.marked}</p>
          <p className="text-[11px] text-amber-700">Review</p>
        </div>
        <div className="p-2 rounded-lg bg-slate-100 border border-slate-200">
          <p className="font-bold font-mono-metric text-slate-900">{stats.unanswered}</p>
          <p className="text-[11px] text-slate-600">Unanswered</p>
        </div>
      </div>

      <div className="grid grid-cols-5 gap-2" role="navigation" aria-label="Question numbers">
        {answers.map((item, idx) => {
          const answered = isQuestionAnswered(item);
          const marked = Boolean(item.markedForReview);
          const isCurrent = idx === currentIndex;

          let toneClass = 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100';
          if (marked && answered) {
            toneClass = 'bg-teal-600 text-white border-amber-400 ring-2 ring-amber-400/70';
          } else if (marked) {
            toneClass = 'bg-amber-100 text-amber-900 border-amber-400';
          } else if (answered) {
            toneClass = 'bg-teal-600 text-white border-teal-600';
          }

          const statusDesc = `${answered ? 'Answered' : 'Unanswered'}${
            marked ? ', marked for review' : ''
          }${isCurrent ? ', current' : ''}`;

          return (
            <button
              key={item.question || idx}
              type="button"
              onClick={() => handleNavigateQuestion(idx)}
              aria-label={`Question ${idx + 1}: ${statusDesc}`}
              aria-current={isCurrent ? 'step' : undefined}
              className={`relative h-10 rounded-lg border text-xs font-bold font-mono-metric transition-colors cursor-pointer ${toneClass} ${
                isCurrent ? 'ring-2 ring-offset-2 ring-blue-700' : ''
              }`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      <div className="pt-3 border-t border-slate-200 space-y-2 text-[11px] text-slate-600">
        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-teal-600 inline-block" /> Answered
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-amber-200 border border-amber-400 inline-block" />{' '}
            Marked
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-white border border-slate-300 inline-block" />{' '}
            Unanswered
          </span>
        </div>
      </div>

      <Button
        variant="primary"
        className="w-full"
        onClick={() => setSubmitModalOpen(true)}
        disabled={submitting}
      >
        <CheckCircle2 className="w-4 h-4" /> Submit Test
      </Button>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Sticky Top Exam Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setExitModalOpen(true)}
              className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              title="Exit to dashboard"
              aria-label="Exit to dashboard"
            >
              <LogOut className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                {testMeta?.title || 'Mock Test Assessment'}
              </h1>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>
                  Question {currentIndex + 1} of {stats.total}
                </span>
                <span>·</span>
                <span>
                  {savingStatus === 'saving'
                    ? 'Saving...'
                    : savingStatus === 'saved'
                    ? 'Saved'
                    : savingStatus === 'error'
                    ? 'Save failed'
                    : 'Auto-save ready'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              role="timer"
              aria-live="off"
              aria-label="Time remaining"
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border font-mono-metric text-sm sm:text-base font-bold ${
                isUrgent
                  ? 'bg-rose-50 border-rose-300 text-rose-700'
                  : isWarning
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-slate-900 border-slate-900 text-white'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>{formatDurationSeconds(remainingSeconds)}</span>
            </div>

            <Button
              variant="secondary"
              size="sm"
              className="lg:hidden"
              onClick={() => setPaletteOpen(true)}
            >
              <LayoutGrid className="w-4 h-4" /> Palette ({stats.answered}/{stats.total})
            </Button>

            <Button
              size="sm"
              onClick={() => setSubmitModalOpen(true)}
              disabled={submitting}
              className="hidden sm:inline-flex"
            >
              Submit Test
            </Button>
          </div>
        </div>
      </header>

      {/* Main Test Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-4">
        <ErrorBanner
          message={error}
          onRetry={
            lastFailedSave
              ? () => persistAnswerUpdate(lastFailedSave.questionIndex, lastFailedSave.patch)
              : undefined
          }
        />

        {sessionExpired && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <span>Re-authenticate to restore your session and continue this attempt.</span>
            <Link to="/login" state={{ from: `/student/attempts/${attemptId}` }}>
              <Button size="sm">Sign in</Button>
            </Link>
          </div>
        )}

        {isUrgent && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs sm:text-sm text-rose-800">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>Less than 1 minute remaining. Your test will submit automatically when time expires.</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Active Question Panel */}
          <Card className="lg:col-span-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 font-mono-metric text-xs font-bold border border-blue-200">
                  Question {currentIndex + 1}
                </span>
                <Badge tone={isMulti ? 'indigo' : 'slate'}>
                  {isMulti ? 'Multiple-answer MCQ' : 'Single-answer MCQ'}
                </Badge>
                {currentQuestion.markedForReview && (
                  <Badge tone="amber">
                    <Flag className="w-3 h-3" /> Marked for Review
                  </Badge>
                )}
              </div>
              <span className="text-xs text-slate-500">
                {isMulti ? 'Select all applicable options' : 'Select one option'}
              </span>
            </div>

            <div className="text-base sm:text-lg font-medium text-slate-900 leading-relaxed whitespace-pre-wrap">
              {currentQuestion.questionText}
            </div>

            {/* Options */}
            <fieldset className="space-y-3" aria-label={`Options for question ${currentIndex + 1}`}>
              <legend className="sr-only">Answer choices</legend>
              {(currentQuestion.options || []).map((opt) => {
                const label = String(opt.label).toUpperCase();
                const checked = selectedList.includes(label);
                const inputId = `q-${currentIndex}-opt-${label}`;

                return (
                  <label
                    key={label}
                    htmlFor={inputId}
                    className={`flex items-start gap-3.5 p-4 rounded-xl border cursor-pointer transition-colors ${
                      checked
                        ? 'bg-blue-50/80 border-blue-600 ring-1 ring-blue-600'
                        : 'bg-white border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                    }`}
                  >
                    <input
                      id={inputId}
                      type={isMulti ? 'checkbox' : 'radio'}
                      name={`question-${currentIndex}`}
                      checked={checked}
                      onChange={() => handleSelectOption(label)}
                      className="mt-1 w-4 h-4 text-blue-700 focus:ring-blue-600 cursor-pointer shrink-0"
                    />
                    <span
                      className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 border ${
                        checked
                          ? 'bg-blue-700 text-white border-blue-700'
                          : 'bg-slate-100 text-slate-700 border-slate-300'
                      }`}
                    >
                      {label}
                    </span>
                    <span className="text-sm sm:text-base text-slate-800 pt-0.5 break-words">
                      {opt.text}
                    </span>
                  </label>
                );
              })}
            </fieldset>

            {/* Bottom Controls */}
            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleClearAnswer}
                  disabled={!isQuestionAnswered(currentQuestion) || submitting}
                >
                  <Eraser className="w-3.5 h-3.5" /> Clear Answer
                </Button>
                <Button
                  variant={currentQuestion.markedForReview ? 'dark' : 'secondary'}
                  size="sm"
                  onClick={handleToggleMarkForReview}
                  disabled={submitting}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  {currentQuestion.markedForReview ? 'Marked for Review' : 'Mark for Review'}
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleNavigateQuestion(currentIndex - 1)}
                  disabled={currentIndex === 0}
                >
                  <ChevronLeft className="w-4 h-4" /> Previous
                </Button>
                {currentIndex < stats.total - 1 ? (
                  <Button
                    size="sm"
                    onClick={() => handleNavigateQuestion(currentIndex + 1)}
                  >
                    Next <ChevronRight className="w-4 h-4" />
                  </Button>
                ) : (
                  <Button size="sm" onClick={() => setSubmitModalOpen(true)}>
                    Review &amp; Submit
                  </Button>
                )}
              </div>
            </div>
          </Card>

          {/* Desktop Question Palette */}
          <aside className="hidden lg:block lg:col-span-4 sticky top-20">
            <Card>{paletteContent}</Card>
          </aside>
        </div>
      </main>

      {/* Mobile / Tablet Palette Drawer */}
      {paletteOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setPaletteOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-80 max-w-full bg-white h-full p-5 overflow-y-auto shadow-2xl">
            <div className="flex justify-end mb-2">
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                aria-label="Close question palette"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {paletteContent}
          </div>
        </div>
      )}

      {/* Submit Confirmation Dialog */}
      <ConfirmDialog
        open={submitModalOpen}
        onClose={() => setSubmitModalOpen(false)}
        onConfirm={handleManualSubmit}
        variant="primary"
        title="Submit Mock Test?"
        message="Once submitted, you cannot change your answers. Your final score and detailed explanations will be generated immediately."
        details={`Answered: ${stats.answered} / ${stats.total} · Unanswered: ${stats.unanswered} · Marked for Review: ${stats.marked}`}
        confirmLabel="Confirm & Submit Test"
        cancelLabel="Continue Test"
        loading={submitting}
      />

      {/* Leave Attempt Confirmation Dialog */}
      <ConfirmDialog
        open={exitModalOpen}
        onClose={() => setExitModalOpen(false)}
        onConfirm={() => navigate('/student/tests')}
        variant="danger"
        title="Leave Active Test?"
        message="Your saved answers are preserved, but the countdown timer continues running on the server until expiry. You can resume from My Mock Tests."
        confirmLabel="Leave Test Screen"
        cancelLabel="Stay in Test"
      />
    </div>
  );
}
