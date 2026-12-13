import { NavLink, Outlet } from 'react-router';
import { useAuth } from '../auth';
import { APP_TITLE, NAV } from '../config';

const link = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-11 items-center whitespace-nowrap rounded-lg px-3 text-sm ${isActive ? 'bg-brand-50 font-semibold text-brand-600' : 'text-stone-700 hover:bg-stone-100'}`;

export function Layout() {
  const { user, logout } = useAuth();
  const nav = NAV.filter((n) => n.any.some((p) => user?.permissions.includes(p)));
  const who = `${user?.name} · ${user?.branch ? user.branch.replace(/^./, (c) => c.toUpperCase()) : 'All branches'}`;
  return (
    <div className="min-h-dvh md:flex">
      {/* Desktop: sidebar */}
      <aside className="hidden w-56 shrink-0 flex-col border-r border-stone-200 bg-white print:hidden md:flex">
        <div className="p-4"><img src="/logo.jpg" alt="Life Plus Medical Equipment" className="w-full" /></div>
        <p className="px-4 pb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">{APP_TITLE}</p>
        <nav className="flex flex-1 flex-col gap-0.5 px-2">
          {nav.map((n) => <NavLink key={n.to} to={n.to} end={n.to === '/'} className={link}>{n.label}</NavLink>)}
        </nav>
        <div className="border-t border-stone-200 p-4 text-xs text-stone-600">
          <p className="truncate">{who}</p>
          <button onClick={logout} className="mt-1 min-h-11 text-sm font-medium text-brand-600 underline">Log out</button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        {/* Phone: top bar with a scrolling menu */}
        <header className="border-b border-stone-200 bg-white print:hidden md:hidden">
          <div className="flex items-center gap-3 px-4 py-2">
            <img src="/logo-mark.jpg" alt="" className="h-8 w-8 rounded" />
            <span className="whitespace-nowrap text-sm font-semibold text-ink">Life Plus · {APP_TITLE}</span>
            <button onClick={logout} className="ml-auto min-h-11 whitespace-nowrap text-sm text-stone-600 underline">Log out</button>
          </div>
          {nav.length > 1 && (
            <nav className="flex gap-1 overflow-x-auto px-2 pb-2">
              {nav.map((n) => <NavLink key={n.to} to={n.to} end={n.to === '/'} className={link}>{n.label}</NavLink>)}
            </nav>
          )}
        </header>
        <main className="mx-auto max-w-6xl p-4"><Outlet /></main>
      </div>
    </div>
  );
}
