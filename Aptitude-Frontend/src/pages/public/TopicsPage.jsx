import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Clock, HelpCircle } from 'lucide-react';
import { apiRequest } from '../../api/client';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/ui/StateViews';

export default function TopicsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedCategory = searchParams.get('category') || '';

  const [categories, setCategories] = useState([]);
  const [topics, setTopics] = useState([]);
  const [sampleQuestions, setSampleQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/categories')
      .then((res) => setCategories(res.data || []))
      .catch(() => {});
  }, []);

  const loadTopics = async () => {
    setLoading(true);
    setError('');
    try {
      const qs = selectedCategory ? `?category=${selectedCategory}` : '';
      const [topicRes, qRes] = await Promise.all([
        apiRequest(`/topics${qs}`),
        apiRequest(`/questions${qs ? `${qs}&limit=3` : '?limit=3'}`),
      ]);
      setTopics(topicRes.data || []);
      setSampleQuestions(qRes.items || []);
    } catch (err) {
      setError(err.message || 'Failed to load topics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTopics();
  }, [selectedCategory]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge tone="teal">Topic Directory</Badge>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">Aptitude Topics</h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600">
            Filter topics by category and review sample question structures.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSearchParams({})}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              !selectedCategory
                ? 'bg-blue-700 text-white border-blue-700'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            All Categories
          </button>
          {categories.map((c) => (
            <button
              key={c._id}
              type="button"
              onClick={() => setSearchParams({ category: c._id })}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                selectedCategory === c._id
                  ? 'bg-blue-700 text-white border-blue-700'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      <ErrorBanner message={error} onRetry={loadTopics} />

      {loading ? (
        <LoadingState label="Loading topics..." />
      ) : topics.length === 0 ? (
        <EmptyState title="No topics found" description="Try selecting another category filter." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {topics.map((topic) => (
            <Card key={topic._id} className="flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="blue">{topic.category?.name || 'General'}</Badge>
                  <Badge tone="slate" className="capitalize">{topic.difficultyFocus}</Badge>
                </div>
                <h2 className="mt-3 text-lg font-bold text-slate-900">{topic.name}</h2>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{topic.description}</p>
              </div>
              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> {topic.estimatedMinutes} min drill
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                  <HelpCircle className="w-3.5 h-3.5" /> {topic.questionCount} Qs
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      {sampleQuestions.length > 0 && (
        <section className="space-y-4 pt-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Sample Question Formats</h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Public preview only — answer keys and explanations are withheld outside test sessions.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4">
            {sampleQuestions.map((q, idx) => (
              <Card key={q.id}>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <Badge tone="slate">Sample #{idx + 1}</Badge>
                  <Badge tone="blue">{q.category?.name}</Badge>
                  <Badge tone="teal">{q.topic?.name}</Badge>
                  <Badge tone="amber" className="capitalize">{q.difficulty}</Badge>
                </div>
                <p className="text-sm sm:text-base font-medium text-slate-900">{q.questionText}</p>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options?.map((opt) => (
                    <div
                      key={opt.label}
                      className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs sm:text-sm text-slate-700"
                    >
                      <span className="font-semibold text-slate-900 mr-2">{opt.label}.</span>
                      {opt.text}
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
