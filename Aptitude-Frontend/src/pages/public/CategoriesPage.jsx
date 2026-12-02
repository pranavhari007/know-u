import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BarChart3, BookOpen, Calculator, GitBranch } from 'lucide-react';
import { apiRequest } from '../../api/client';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/ui/StateViews';

const ICON_MAP = { Calculator, GitBranch, BookOpen, BarChart3 };

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/categories');
      setCategories(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load categories.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="max-w-2xl">
        <Badge tone="blue">Open Curriculum</Badge>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">Aptitude Categories</h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600">
          Explore our four core aptitude domains. Select any category to inspect its topics and
          sample question formats without logging in.
        </p>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {loading ? (
        <LoadingState label="Loading aptitude categories..." />
      ) : categories.length === 0 ? (
        <EmptyState title="No categories available" description="Check back soon for updated curriculum categories." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {categories.map((cat) => {
            const Icon = ICON_MAP[cat.iconName] || Calculator;
            return (
              <Card key={cat._id} className="flex flex-col justify-between hover:border-blue-300 transition-colors">
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex gap-2">
                      <Badge tone="slate">{cat.topicCount} Topics</Badge>
                      <Badge tone="teal">{cat.questionCount} Questions</Badge>
                    </div>
                  </div>
                  <h2 className="mt-4 text-xl font-bold text-slate-900">{cat.name}</h2>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{cat.description}</p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <Link
                    to={`/topics?category=${cat._id}`}
                    className="text-sm font-semibold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1.5"
                  >
                    Explore {cat.name} Topics <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
