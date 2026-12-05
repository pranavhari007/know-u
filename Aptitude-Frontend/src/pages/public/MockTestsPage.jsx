import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, FileText } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/ui/StateViews';

export default function MockTestsPage() {
  const { isAuthenticated, user } = useAuth();
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadTests = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/mock-tests');
      setTests(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load mock tests.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTests();
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge tone="indigo">Assessment Catalog</Badge>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">Available Mock Tests</h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600">
            Inspect test duration, marking schemes, and launch timed mock assessments.
          </p>
        </div>
        {!isAuthenticated && (
          <Link to="/register">
            <Button variant="primary" size="sm">Register to Take Tests</Button>
          </Link>
        )}
      </div>

      <ErrorBanner message={error} onRetry={loadTests} />

      {loading ? (
        <LoadingState label="Loading mock test catalog..." />
      ) : tests.length === 0 ? (
        <EmptyState title="No mock tests published" description="Administrators have not published mock tests yet." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {tests.map((test) => (
            <Card key={test._id} className="flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge tone={test.difficulty === 'hard' ? 'rose' : 'blue'} className="capitalize">
                      {test.difficulty}
                    </Badge>
                    {test.isFeatured && <Badge tone="teal">Featured</Badge>}
                  </div>
                  <span className="text-xs font-mono-metric text-slate-500">
                    {test.negativeMarkingEnabled ? 'Negative Marking: On' : 'No Negative Marking'}
                  </span>
                </div>

                <h2 className="mt-3 text-xl font-bold text-slate-900">{test.title}</h2>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{test.description}</p>

                {test.companyTags?.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {test.companyTags.map((tag) => (
                      <Badge key={tag} tone="slate">{tag}</Badge>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-4 text-xs text-slate-600 font-mono-metric">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" /> {test.durationMinutes}m
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5 text-slate-400" /> {test.totalQuestions} Qs / {test.totalMarks} Marks
                  </span>
                </div>
                {isAuthenticated ? (
                  user?.role === 'student' ? (
                    <Link to={`/student/tests/${test._id}`}>
                      <Button size="sm" variant="primary">
                        Start Test →
                      </Button>
                    </Link>
                  ) : (
                    <Link to="/admin/mock-tests">
                      <Button size="sm" variant="secondary">
                        Manage in Admin
                      </Button>
                    </Link>
                  )
                ) : (
                  <Link to="/login" state={{ from: `/student/tests/${test._id}` }}>
                    <Button size="sm" variant="primary">
                      Sign in to Start →
                    </Button>
                  </Link>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
