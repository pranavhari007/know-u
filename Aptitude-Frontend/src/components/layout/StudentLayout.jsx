import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  Award,
  BarChart2,
  BookOpenCheck,
  ClipboardList,
  Compass,
  History,
  LogOut,
  Menu,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const STUDENT_NAV = [
  { to: '/student', label: 'Overview', icon: Activity, end: true },
  { to: '/student/tests', label: 'My Mock Tests', icon: ClipboardList },
  { to: '/student/history', label: 'Test History', icon: History },
  { to: '/student/analytics', label: 'Performance Analytics', icon: Award },
  { to: '/student/topics', label: 'Topic Analysis', icon: BookOpenCheck },
  { to: '/student/recommended', label: 'Recommended Practice', icon: Compass },
  { to: '/student/profile', label: 'Profile & Settings', icon: User },
];

export default function StudentLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
        <Link to="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-blue-700 text-white flex items-center justify-center">
            <BarChart2 className="w-4 h-4" />
          </div>
          <div>
            <span className="font-display font-bold text-base text-slate-900">KnowU</span>
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-blue-700">
              Student Portal
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {STUDENT_NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`
            }
          >
            <item.icon className="w-4 h-4 shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-slate-200 space-y-3">
        <div className="px-2 space-y-0.5">
          <p className="text-sm font-semibold text-slate-900 truncate">{user?.name}</p>
          <p className="text-xs text-slate-600 truncate" title={user?.email}>
            {user?.email}
          </p>
          <p className="text-[11px] text-slate-400 truncate">{user?.targetExam || 'Student'}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <aside className="hidden lg:block w-64 bg-white border-r border-slate-200 shrink-0">
        {navContent}
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-64 max-w-full bg-white h-full shadow-xl z-10">
            {navContent}
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open student menu"
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-sm sm:text-base font-semibold text-slate-800 truncate">
              Welcome back, {user?.name?.split(' ')[0] || 'Student'}
            </h1>
          </div>
          <Link to="/mock-tests" className="text-xs font-medium text-blue-700 hover:underline">
            Public Catalog →
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
