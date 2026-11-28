import { NavLink, Outlet } from 'react-router';
import { useAuth } from '../auth';
import { APP_TITLE, NAV } from '../config';

export function Layout() {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b bg-white px-4 py-3">
        <span className="font-semibold">Life Plus · {APP_TITLE}</span>
        <nav className="flex gap-3 text-sm">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end className={({ isActive }) => (isActive ? 'font-medium text-blue-700' : 'text-slate-600')}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <span className="ml-auto text-sm text-slate-600">
          {user?.name} · {user?.branch ?? 'All branches'}
        </span>
        <button onClick={logout} className="text-sm text-slate-600 underline">Log out</button>
      </header>
      <main className="mx-auto max-w-5xl p-4">
        <Outlet />
      </main>
    </div>
  );
}
