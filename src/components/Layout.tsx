import { NavLink, Outlet } from 'react-router';
import { useAuth } from '../auth';
import { APP_TITLE, NAV } from '../config';

export function Layout() {
  const { user, logout } = useAuth();
  const nav = NAV.filter((n) => n.any.some((p) => user?.permissions.includes(p)));
  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="border-b bg-white print:hidden">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-2">
          <span className="whitespace-nowrap text-sm font-semibold">Life Plus · {APP_TITLE}</span>
          <span className="ml-auto min-w-0 truncate text-xs text-slate-600">
            {user?.name} · {user?.branch ?? 'All branches'}
          </span>
          <button onClick={logout} className="min-h-11 whitespace-nowrap text-sm text-slate-600 underline">Log out</button>
        </div>
        {nav.length > 1 && (
          <nav className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-2 pb-2 text-sm">
            {nav.map((n) => (
              <NavLink key={n.to} to={n.to} className={({ isActive }) => `flex min-h-11 items-center whitespace-nowrap rounded-lg px-3 ${isActive ? 'bg-blue-50 font-medium text-blue-800' : 'text-slate-600'}`}>
                {n.label}
              </NavLink>
            ))}
          </nav>
        )}
      </header>
      <main className="mx-auto max-w-5xl p-4">
        <Outlet />
      </main>
    </div>
  );
}
