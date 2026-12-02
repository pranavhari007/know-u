import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { BarChart2, Menu, X, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Button from '../ui/Button';

const NAV_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/categories', label: 'Categories' },
  { to: '/topics', label: 'Topics' },
  { to: '/mock-tests', label: 'Mock Tests' },
];

export default function PublicLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isAuthenticated, user, logout } = useAuth();
  const dashboardPath = user?.role === 'admin' ? '/admin' : '/student';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-lg bg-blue-700 text-white flex items-center justify-center shadow-xs">
              <BarChart2 className="w-5 h-5" />
            </div>
            <div>
              <span className="font-display font-bold text-lg text-slate-900">PrepMetric</span>
              <span className="hidden sm:inline-block ml-2 text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                Aptitude
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            {isAuthenticated ? (
              <>
                <Link to={dashboardPath}>
                  <Button size="sm" variant="primary">
                    {user?.role === 'admin' ? 'Admin Console' : 'Student Dashboard'}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
                <Button size="sm" variant="ghost" onClick={logout}>
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <Link to="/login">
                  <Button size="sm" variant="ghost">
                    Sign in
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm" variant="primary">
                    Create Free Account
                  </Button>
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block px-3 py-2 rounded-lg text-sm font-medium ${
                    isActive ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-100'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="pt-3 mt-2 border-t border-slate-100 flex flex-col gap-2">
              {isAuthenticated ? (
                <>
                  <Link to={dashboardPath} onClick={() => setMobileOpen(false)}>
                    <Button className="w-full" size="sm">
                      Go to Dashboard
                    </Button>
                  </Link>
                  <Button className="w-full" size="sm" variant="secondary" onClick={logout}>
                    Sign out
                  </Button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileOpen(false)}>
                    <Button className="w-full" size="sm" variant="secondary">
                      Sign in
                    </Button>
                  </Link>
                  <Link to="/register" onClick={() => setMobileOpen(false)}>
                    <Button className="w-full" size="sm">
                      Create Free Account
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-slate-900 text-slate-300 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2 text-white font-display font-bold text-lg">
              <BarChart2 className="w-5 h-5 text-blue-400" />
              PrepMetric
            </div>
            <p className="mt-2.5 text-sm text-slate-400 max-w-md leading-relaxed">
              Structured aptitude preparation, topic-level diagnostics, and placement-grade mock tests
              built for quantitative, logical, verbal, and data interpretation mastery.
            </p>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Explore</h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link to="/categories" className="hover:text-white transition-colors">Aptitude Categories</Link></li>
              <li><Link to="/topics" className="hover:text-white transition-colors">Topic Directory</Link></li>
              <li><Link to="/mock-tests" className="hover:text-white transition-colors">Available Mock Tests</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Platform</h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link to="/login" className="hover:text-white transition-colors">Student & Admin Login</Link></li>
              <li><Link to="/register" className="hover:text-white transition-colors">Student Registration</Link></li>
              <li className="text-slate-500">Phase 1 Foundation</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-800 py-4 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} PrepMetric Aptitude Platform. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
