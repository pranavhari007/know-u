import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Clock, Target, AlertTriangle, TrendingUp } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { DEMO_DATA_BANNER, DEMO_STUDENT_METRICS } from '../../data/demoAnalytics';
import StatCard from '../../components/ui/StatCard';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { DemoDataNotice, ErrorBanner, LoadingState } from '../../components/ui/StateViews';
import { DifficultyBreakdownCard, ScoreTrendChart, TopicAccuracyBars } from '../../components/ui/Charts';
import { useAuth } from '../../context/AuthContext';

export function StudentOverviewPage() {
  const [backendStatus, setBackendStatus] = useState({ hasRealAttempts: false });
  const metrics = DEMO_STUDENT_METRICS;

  useEffect(() => {
    apiRequest('/student/analytics')
      .then((res) => setBackendStatus(res.data || { hasRealAttempts: false }))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Student Overview</h2>
        <p className="text-sm text-slate-600">
          Your preparation summary, recent score trajectory, and priority focus areas.
        </p>
      </div>

      {!backendStatus.hasRealAttempts && <DemoDataNotice message={DEMO_DATA_BANNER} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Tests Completed"
          value={metrics.kpis.totalTestsCompleted}
          subtitle="Demo baseline"
          icon={CheckCircle2}
          tone="blue"
        />
        <StatCard
          title="Average Score"
          value={`${metrics.kpis.averageScorePercent}%`}
          trend="+4.2%"
          subtitle="vs. first 3 mocks (demo)"
          icon={Award}
          tone="indigo"
        />
        <StatCard
          title="Accuracy Percentage"
          value={`${metrics.kpis.accuracyPercentage}%`}
          subtitle="Correct / attempted (demo)"
          icon={Target}
          tone="teal"
        />
        <StatCard
          title="Total Practice Time"
          value={`${Math.floor(metrics.kpis.totalPracticeTimeMinutes / 60)}h ${metrics.kpis.totalPracticeTimeMinutes % 60}m`}
          subtitle="Timed sessions (demo)"
          icon={Clock}
          tone="amber"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <ScoreTrendChart data={metrics.scoreProgression} />
        </div>
        <div className="lg:col-span-5">
          <DifficultyBreakdownCard items={metrics.difficultyPerformance} />
        </div>
      </div>

      <TopicAccuracyBars items={metrics.topicPerformance} />
    </div>
  );
}

export function StudentMockTestsPage() {
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/mock-tests')
      .then((res) => setTests(res.data || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">My Mock Tests</h2>
        <p className="text-sm text-slate-600">
          Published mock tests available to your account. Interactive test engine arrives in Phase 2.
        </p>
      </div>
      <ErrorBanner message={error} />
      {loading ? (
        <LoadingState label="Loading mock tests..." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {tests.map((test) => (
            <Card key={test._id} className="flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="blue" className="capitalize">{test.difficulty}</Badge>
                  <span className="text-xs font-mono-metric text-slate-500">{test.durationMinutes} mins</span>
                </div>
                <h3 className="mt-3 text-lg font-bold text-slate-900">{test.title}</h3>
                <p className="mt-1.5 text-sm text-slate-600">{test.description}</p>
              </div>
              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-500 font-mono-metric">
                  {test.totalQuestions} Qs · {test.totalMarks} Marks
                </span>
                <Button size="sm" variant="subtle" disabled title="Test runner launches in Phase 2">
                  Phase 2 Runner
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function StudentHistoryPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Test History</h2>
        <p className="text-sm text-slate-600">Chronological log of completed mock test attempts.</p>
      </div>
      <DemoDataNotice message={DEMO_DATA_BANNER} />
      <Card padding="p-0" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3.5">Mock Test</th>
                <th className="px-5 py-3.5">Date</th>
                <th className="px-5 py-3.5">Score</th>
                <th className="px-5 py-3.5">Accuracy</th>
                <th className="px-5 py-3.5">Time Taken</th>
                <th className="px-5 py-3.5">Percentile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {DEMO_STUDENT_METRICS.recentHistory.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 font-medium text-slate-900">{row.testTitle}</td>
                  <td className="px-5 py-3.5 text-slate-600 font-mono-metric text-xs">{row.date}</td>
                  <td className="px-5 py-3.5 font-mono-metric font-semibold text-slate-900">{row.score}</td>
                  <td className="px-5 py-3.5">
                    <Badge tone="teal">{row.accuracy}</Badge>
                  </td>
                  <td className="px-5 py-3.5 text-slate-600 font-mono-metric text-xs">{row.duration}</td>
                  <td className="px-5 py-3.5 font-mono-metric text-blue-700 font-semibold">{row.percentile}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export function StudentAnalyticsPage() {
  const tm = DEMO_STUDENT_METRICS.timeManagement;
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Performance Analytics</h2>
        <p className="text-sm text-slate-600">Score progression, difficulty breakdown, and time management.</p>
      </div>
      <DemoDataNotice message={DEMO_DATA_BANNER} />
      <ScoreTrendChart data={DEMO_STUDENT_METRICS.scoreProgression} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <DifficultyBreakdownCard items={DEMO_STUDENT_METRICS.difficultyPerformance} />
        <Card>
          <h3 className="text-base font-semibold text-slate-900">Time Management Quadrant</h3>
          <p className="text-xs text-slate-500 mb-4">
            Target pace: {tm.targetSecondsPerQuestion}s/Q · Your demo avg: {tm.actualAvgSecondsPerQuestion}s/Q
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-xl bg-teal-50 border border-teal-200">
              <p className="text-xs font-medium text-teal-800">Fast & Accurate</p>
              <p className="mt-1 text-2xl font-bold font-mono-metric text-teal-900">{tm.fastAccuratePercent}%</p>
            </div>
            <div className="p-4 rounded-xl bg-blue-50 border border-blue-200">
              <p className="text-xs font-medium text-blue-800">Slow & Accurate</p>
              <p className="mt-1 text-2xl font-bold font-mono-metric text-blue-900">{tm.slowAccuratePercent}%</p>
            </div>
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
              <p className="text-xs font-medium text-amber-800">Fast & Inaccurate</p>
              <p className="mt-1 text-2xl font-bold font-mono-metric text-amber-900">{tm.fastInaccuratePercent}%</p>
            </div>
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200">
              <p className="text-xs font-medium text-rose-800">Slow & Inaccurate</p>
              <p className="mt-1 text-2xl font-bold font-mono-metric text-rose-900">{tm.slowInaccuratePercent}%</p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

export function StudentTopicAnalysisPage() {
  const strong = DEMO_STUDENT_METRICS.topicPerformance.filter((t) => t.status === 'strong');
  const weak = DEMO_STUDENT_METRICS.topicPerformance.filter((t) => t.status === 'weak');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Topic Analysis</h2>
        <p className="text-sm text-slate-600">Strong vs. weak topic diagnostics across aptitude categories.</p>
      </div>
      <DemoDataNotice message={DEMO_DATA_BANNER} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card>
          <div className="flex items-center gap-2 text-teal-700 font-semibold text-sm mb-3">
            <TrendingUp className="w-4 h-4" /> Strong Topics (≥ 80% Accuracy)
          </div>
          <div className="space-y-2.5">
            {strong.map((t) => (
              <div key={t.topic} className="flex items-center justify-between p-3 rounded-lg bg-teal-50/70 border border-teal-100">
                <span className="text-sm font-medium text-slate-900">{t.topic}</span>
                <Badge tone="teal">{t.accuracy}%</Badge>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-2 text-amber-700 font-semibold text-sm mb-3">
            <AlertTriangle className="w-4 h-4" /> Weak Topics (&lt; 70% Accuracy)
          </div>
          <div className="space-y-2.5">
            {weak.map((t) => (
              <div key={t.topic} className="flex items-center justify-between p-3 rounded-lg bg-amber-50/70 border border-amber-100">
                <span className="text-sm font-medium text-slate-900">{t.topic}</span>
                <Badge tone="amber">{t.accuracy}%</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
      <TopicAccuracyBars items={DEMO_STUDENT_METRICS.topicPerformance} />
    </div>
  );
}

export function StudentRecommendedPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Recommended Practice</h2>
        <p className="text-sm text-slate-600">Targeted drills prioritized from your accuracy and speed gaps.</p>
      </div>
      <DemoDataNotice message={DEMO_DATA_BANNER} />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {DEMO_STUDENT_METRICS.recommendedPractice.map((rec) => (
          <Card key={rec.id} className="flex flex-col justify-between">
            <div>
              <Badge tone={rec.priority.includes('High') ? 'rose' : 'amber'}>{rec.priority}</Badge>
              <h3 className="mt-3 text-lg font-bold text-slate-900">{rec.topic}</h3>
              <p className="mt-2 text-sm text-slate-600">{rec.reason}</p>
            </div>
            <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700">{rec.suggestedCount}</span>
              <Button size="sm" variant="subtle" disabled title="Practice drill engine launches in Phase 2">
                Phase 2 Drill
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function StudentProfilePage() {
  const { user, refreshUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [targetExam, setTargetExam] = useState(user?.targetExam || 'Campus Placements');
  const [college, setCollege] = useState(user?.college || '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      await apiRequest('/student/profile', {
        method: 'PUT',
        body: JSON.stringify({ name, targetExam, college }),
      });
      await refreshUser();
      setMessage('Profile updated successfully.');
    } catch (err) {
      setError(err.message || 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Profile & Settings</h2>
        <p className="text-sm text-slate-600">Manage your student profile and exam target preferences.</p>
      </div>
      <Card>
        <form onSubmit={handleSave} className="space-y-4">
          <ErrorBanner message={error} />
          {message && (
            <div className="rounded-lg bg-teal-50 border border-teal-200 px-4 py-2.5 text-sm text-teal-800">
              {message}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <input
              value={user?.email || ''}
              disabled
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-100 text-slate-500"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Target Exam</label>
              <input
                value={targetExam}
                onChange={(e) => setTargetExam(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">College / Institution</label>
              <input
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
