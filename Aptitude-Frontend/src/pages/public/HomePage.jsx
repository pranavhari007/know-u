import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Calculator,
  CheckCircle2,
  Clock,
  GitBranch,
  Layers,
  ShieldCheck,
  Target,
  TrendingUp,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { DEMO_STUDENT_METRICS } from '../../data/demoAnalytics';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import { ScoreTrendChart } from '../../components/ui/Charts';

const ICON_MAP = {
  Calculator,
  GitBranch,
  BookOpen,
  BarChart3,
};

const FEATURES = [
  {
    icon: Target,
    title: 'Topic-Granular Question Bank',
    description: 'Questions tagged by difficulty, company pattern, and conceptual sub-topic for focused drilling.',
  },
  {
    icon: Clock,
    title: 'Time-Per-Question Telemetry',
    description: 'Track speed vs. accuracy quadrants so you know when to solve fast and when to skip.',
  },
  {
    icon: Layers,
    title: 'Placement-Grade Mock Structure',
    description: 'Sectional timers, negative marking rules, and multi-category benchmarks modeled on real drives.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-Separated Workspaces',
    description: 'Dedicated Student Analytics Portal and Admin Question Bank Console with strict access control.',
  },
];

export default function HomePage() {
  const [categories, setCategories] = useState([]);
  const [mockTests, setMockTests] = useState([]);

  useEffect(() => {
    apiRequest('/categories')
      .then((res) => setCategories(res.data || []))
      .catch(() => setCategories([]));

    apiRequest('/mock-tests')
      .then((res) => setMockTests((res.data || []).slice(0, 3)))
      .catch(() => setMockTests([]));
  }, []);

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <Badge tone="blue" className="bg-blue-950/80 text-blue-200 border-blue-800">
              Placement & Competitive Aptitude Readiness
            </Badge>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12]">
              Master Aptitude with{' '}
              <span className="text-blue-400">Precision Diagnostics</span> & Structured Mocks
            </h1>
            <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
              Prepare systematically across Quantitative Aptitude, Logical Reasoning, Verbal Ability,
              and Data Interpretation. Explore topics freely, benchmark with timed mocks, and uncover
              your exact weak spots.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to="/register">
                <Button size="lg" variant="primary" className="bg-blue-600 hover:bg-blue-500">
                  Start Preparing Free
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link to="/categories">
                <Button size="lg" variant="dark">
                  Explore Categories
                </Button>
              </Link>
            </div>
            <div className="pt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs sm:text-sm text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-teal-400" /> Free public topic directory
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-teal-400" /> Company-tagged question bank
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-teal-400" /> Topic & time analytics
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-slate-800/80 border border-slate-700 p-6 space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Sample Readiness Snapshot
                </span>
                <Badge tone="amber">Demo Preview</Badge>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-700/80">
                  <p className="text-xs text-slate-400">Avg. Accuracy</p>
                  <p className="mt-1 text-2xl font-bold font-mono-metric text-teal-400">81.2%</p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-700/80">
                  <p className="text-xs text-slate-400">Avg. Pace</p>
                  <p className="mt-1 text-2xl font-bold font-mono-metric text-blue-400">53s / Q</p>
                </div>
              </div>
              <div className="space-y-2.5 pt-1">
                {DEMO_STUDENT_METRICS.topicPerformance.slice(0, 3).map((t) => (
                  <div key={t.topic} className="space-y-1">
                    <div className="flex justify-between text-xs text-slate-300">
                      <span>{t.topic}</span>
                      <span className="font-mono-metric">{t.accuracy}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-700 overflow-hidden">
                      <div className="h-full bg-teal-400 rounded-full" style={{ width: `${t.accuracy}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Aptitude Category Overview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Curriculum</p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-slate-900">Aptitude Categories</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Browse core assessment pillars and topic roadmaps without signing in.
            </p>
          </div>
          <Link to="/categories">
            <Button variant="secondary" size="sm">
              View All Categories <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {categories.map((cat) => {
            const Icon = ICON_MAP[cat.iconName] || Calculator;
            return (
              <Link key={cat._id} to={`/topics?category=${cat._id}`} className="group">
                <Card className="h-full flex flex-col justify-between group-hover:border-blue-300 group-hover:shadow-sm transition-all">
                  <div>
                    <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="mt-4 text-base font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
                      {cat.name}
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed line-clamp-3">
                      {cat.description}
                    </p>
                  </div>
                  <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span>{cat.topicCount} Topics</span>
                    <span className="font-medium text-blue-700 inline-flex items-center gap-1">
                      Explore <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Platform Features */}
      <section className="bg-white border-y border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">Platform Architecture</p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-slate-900">
              Built for Measurable Score Improvement
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {FEATURES.map((f) => (
              <div key={f.title} className="p-5 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 text-blue-700 flex items-center justify-center">
                  <f.icon className="w-4 h-4" />
                </div>
                <h3 className="mt-4 text-sm font-bold text-slate-900">{f.title}</h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{f.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Mock Test Introduction */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Timed Assessments</p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-slate-900">Featured Mock Tests</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Review test blueprints, sectional durations, and company tags before attempting.
            </p>
          </div>
          <Link to="/mock-tests">
            <Button variant="secondary" size="sm">
              Browse Mock Catalog <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {mockTests.map((test) => (
            <Card key={test._id} className="flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Badge tone={test.difficulty === 'hard' ? 'rose' : 'blue'} className="capitalize">
                    {test.difficulty}
                  </Badge>
                  <span className="text-xs font-mono-metric text-slate-500">{test.durationMinutes} mins</span>
                </div>
                <h3 className="mt-3 text-base font-bold text-slate-900">{test.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{test.description}</p>
              </div>
              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                <span>{test.totalQuestions} Questions · {test.totalMarks} Marks</span>
                <Link to="/mock-tests" className="font-semibold text-blue-700 hover:underline">
                  Details
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Student Performance Analytics Preview */}
      <section className="bg-slate-100/80 border-t border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-4">
            <Badge tone="amber">Analytics Preview (Demo Data)</Badge>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              See Every Bottleneck Before Exam Day
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Your Student Dashboard tracks score progression, topic-level accuracy, difficulty
              drop-off, and time management so every practice hour targets your highest-leverage gaps.
            </p>
            <div className="pt-2">
              <Link to="/register">
                <Button variant="primary">
                  <TrendingUp className="w-4 h-4" />
                  Create Student Account
                </Button>
              </Link>
            </div>
          </div>
          <div className="lg:col-span-7">
            <ScoreTrendChart data={DEMO_STUDENT_METRICS.scoreProgression} />
          </div>
        </div>
      </section>
    </div>
  );
}
