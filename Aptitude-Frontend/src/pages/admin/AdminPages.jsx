import { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ClipboardList,
  Database,
  FolderTree,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import StatCard from '../../components/ui/StatCard';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { ErrorBanner, LoadingState } from '../../components/ui/StateViews';

export { default as AdminQuestionBankPage } from './AdminQuestionBankPage';
export { default as AdminImportQuestionsPage } from './AdminImportQuestionsPage';
export { default as AdminMockTestsPage } from './AdminMockTestsPage';

export function AdminOverviewPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/admin/overview')
      .then((res) => setStats(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState label="Loading platform telemetry..." />;
  if (error) return <ErrorBanner message={error} />;

  const c = stats?.counts || {};
  const diff = stats?.difficultyBreakdown || {};

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Admin Dashboard Overview</h2>
        <p className="text-sm text-slate-600">Live database counts across question bank, curriculum, and users.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard title="Published Questions" value={c.totalQuestions ?? 0} icon={Database} tone="blue" />
        <StatCard title="Categories" value={c.totalCategories ?? 0} icon={FolderTree} tone="teal" />
        <StatCard title="Topics" value={c.totalTopics ?? 0} icon={BookOpen} tone="indigo" />
        <StatCard title="Mock Tests" value={c.totalMockTests ?? 0} icon={ClipboardList} tone="amber" />
        <StatCard title="Registered Students" value={c.totalStudents ?? 0} icon={Users} tone="blue" />
        <StatCard title="Recorded Attempts" value={c.totalAttempts ?? 0} icon={BarChart3} tone="slate" />
      </div>

      <Card>
        <h3 className="text-base font-semibold text-slate-900">Question Bank Difficulty Distribution</h3>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {['easy', 'medium', 'hard'].map((level) => (
            <div key={level} className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{level}</p>
              <p className="mt-1 text-2xl font-bold font-mono-metric text-slate-900">{diff[level] ?? 0}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function AdminCategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    apiRequest('/categories').then((r) => setCategories(r.data || [])).catch((e) => setError(e.message));
  };

  useEffect(load, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/categories', { method: 'POST', body: JSON.stringify({ name, description }) });
      setName('');
      setDescription('');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id) => {
    setError('');
    try {
      await apiRequest(`/categories/${id}`, { method: 'DELETE' });
      load();
    } catch (err) {
      setError(err.message || 'Failed to delete category.');
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-slate-900">Categories Management</h2>
      <ErrorBanner message={error} />
      <Card>
        <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input required placeholder="Category Name" value={name} onChange={(e) => setName(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input required placeholder="Description" value={description} onChange={(e) => setDescription(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <Button type="submit"><Plus className="w-4 h-4" /> Add Category</Button>
        </form>
      </Card>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {categories.map((c) => (
          <Card key={c._id} className="flex items-start justify-between gap-4">
            <div>
              <h3 className="font-bold text-slate-900">{c.name}</h3>
              <p className="text-sm text-slate-600 mt-1">{c.description}</p>
              <p className="text-xs text-slate-500 mt-2">{c.topicCount} topics · {c.questionCount} questions</p>
            </div>
            <button type="button" onClick={() => handleDelete(c._id)} className="p-2 text-slate-400 hover:text-rose-600 cursor-pointer">
              <Trash2 className="w-4 h-4" />
            </button>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function AdminTopicsPage() {
  const [topics, setTopics] = useState([]);
  const [categories, setCategories] = useState([]);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const [tRes, cRes] = await Promise.all([apiRequest('/topics'), apiRequest('/categories')]);
      setTopics(tRes.data || []);
      setCategories(cRes.data || []);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => { load(); }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/topics', { method: 'POST', body: JSON.stringify({ name, category, description }) });
      setName('');
      setDescription('');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-slate-900">Topics Management</h2>
      <ErrorBanner message={error} />
      <Card>
        <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input required placeholder="Topic Name" value={name} onChange={(e) => setName(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <select required value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
            <option value="">Select Category</option>
            {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
          <input placeholder="Short Description" value={description} onChange={(e) => setDescription(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <Button type="submit"><Plus className="w-4 h-4" /> Add Topic</Button>
        </form>
      </Card>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {topics.map((t) => (
          <Card key={t._id}>
            <Badge tone="blue">{t.category?.name}</Badge>
            <h3 className="mt-2 font-bold text-slate-900">{t.name}</h3>
            <p className="mt-1 text-xs text-slate-600">{t.description}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function AdminStudentsPage() {
  const [students, setStudents] = useState([]);
  const [error, setError] = useState('');

  const load = () => {
    apiRequest('/admin/students').then((r) => setStudents(r.data || [])).catch((e) => setError(e.message));
  };

  useEffect(load, []);

  const toggleStatus = async (id) => {
    setError('');
    try {
      await apiRequest(`/admin/students/${id}/toggle-status`, { method: 'PATCH' });
      load();
    } catch (err) {
      setError(err.message || 'Failed to update student status.');
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-slate-900">Student Management</h2>
      <ErrorBanner message={error} />
      <Card padding="p-0" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Email</th>
                <th className="px-5 py-3">Target Exam</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.map((s) => (
                <tr key={s.id}>
                  <td className="px-5 py-3 font-medium text-slate-900">{s.name}</td>
                  <td className="px-5 py-3 text-slate-600">{s.email}</td>
                  <td className="px-5 py-3 text-slate-600">{s.targetExam}</td>
                  <td className="px-5 py-3">
                    <Badge tone={s.isActive ? 'teal' : 'rose'}>{s.isActive ? 'Active' : 'Suspended'}</Badge>
                  </td>
                  <td className="px-5 py-3">
                    <Button size="sm" variant="secondary" onClick={() => toggleStatus(s.id)}>
                      {s.isActive ? 'Suspend' : 'Activate'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export function AdminPlatformAnalyticsPage() {
  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-slate-900">Platform Analytics</h2>
      <Card>
        <p className="text-sm text-slate-600">
          Platform-wide attempt throughput, average percentile curves, and cohort drop-off metrics
          will populate here once Phase 2 live test submissions are enabled.
        </p>
      </Card>
    </div>
  );
}

export function AdminSettingsPage() {
  const { user } = useAuth();

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Admin Profile &amp; Platform Settings</h2>
        <p className="text-sm text-slate-600">
          Account identity and security configuration for KnowU Admin Console.
        </p>
      </div>

      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <h3 className="text-base font-bold text-slate-900">Admin Account</h3>
          <Badge tone="teal" className="uppercase">
            {user?.role || 'admin'}
          </Badge>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-xs font-medium text-slate-500">Full Name</dt>
            <dd className="mt-1 font-semibold text-slate-900">{user?.name || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Account Email</dt>
            <dd className="mt-1 font-semibold text-slate-900 break-all">{user?.email || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Account Status</dt>
            <dd className="mt-1">
              <Badge tone={user?.isActive === false ? 'rose' : 'teal'}>
                {user?.isActive === false ? 'Inactive' : 'Active'}
              </Badge>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Last Sign-In</dt>
            <dd className="mt-1 text-slate-700 font-mono-metric text-xs">
              {user?.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : 'Current session'}
            </dd>
          </div>
        </dl>
      </Card>

      <Card className="space-y-3">
        <h3 className="text-base font-bold text-slate-900">Platform Security</h3>
        <p className="text-sm text-slate-700">
          JWT role-based access control is active. Public question endpoints automatically strip
          answer keys and explanations.
        </p>
        <p className="text-xs text-slate-500">
          Environment secrets (MongoDB URI, JWT Secret) are managed exclusively on the backend server.
        </p>
      </Card>
    </div>
  );
}
