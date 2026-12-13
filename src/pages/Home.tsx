import { useState, type ReactNode } from 'react';
import { Link, Navigate } from 'react-router';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { RENTAL_RULE, SERVICE_RULE, TaskCard } from '../components/TaskCard';
import { btnGhost, card, Empty, ErrorBox, Loading, PageTitle } from '../components/ui';
import { NAV } from '../config';
import type { Task } from '../lib/types';
import { useLoad } from '../lib/useLoad';

export function Home() {
  const { user } = useAuth();
  if (user?.permissions.includes('tasks:read')) return <Dashboard />;
  // Staff without the dashboard (e.g. refund pickup) land on the first screen they may open.
  const first = NAV.find((n) => n.to !== '/' && n.any.some((p) => user?.permissions.includes(p)));
  return first ? <Navigate to={first.to} replace /> : <p>Your account has no screens in this interface yet. Ask an admin.</p>;
}

function Dashboard() {
  const { user } = useAuth();
  const can = (...p: string[]) => p.some((x) => user?.permissions.includes(x));
  const [notice, setNotice] = useState<string | null>(null);
  const overdue = useLoad(() => api.GET('/api/tasks', { params: { query: { bucket: 'overdue' } } }), []);
  const todays = useLoad(() => api.GET('/api/tasks', { params: { query: { bucket: 'today' } } }), []);
  const stats = useLoad(() => api.GET('/api/dashboard/operations'), []);
  const s = stats.data;

  const tasks = [...(overdue.data?.items ?? []), ...(todays.data?.items ?? [])];
  const by = (f: (t: Task) => boolean) => tasks.filter(f);
  const groups: { title: string; hint?: string; items: Task[] }[] = [
    { title: 'Rental payment follow-ups / tenure ending', items: by((t) => t.ruleCode === RENTAL_RULE) },
    { title: 'Sales service reminders', items: by((t) => t.ruleCode === SERVICE_RULE) },
    { title: 'Other follow-ups', items: by((t) => t.ruleCode !== RENTAL_RULE && t.ruleCode !== SERVICE_RULE) },
  ];
  const reload = (m?: string) => { setNotice(m ?? null); overdue.reload(); todays.reload(); stats.reload(); };
  const canAct = can('tasks:write');

  const link = (to: string, perms: string[]) => (can(...perms) ? to : null);
  const overview: [string, number | undefined, string | null][] = [
    ['Active rentals', s?.activeRentals, link('/rentals', ['customers:read'])],
    ['Active sleep study cases', s?.activeSleepStudies, link('/sleep-studies', ['customers:read'])],
    ['Completed sales', s?.completedSales, link('/sales', ['customers:read'])],
    ['Rentals ending in 7 days', s?.rentalsEndingSoon, link('/rentals?filter=ending', ['customers:read'])],
    ['Rental payments due', s?.rentalPaymentsDue, link('/rentals?filter=due', ['customers:read'])],
    ['Services due (30 days)', s?.servicesDueSoon, link('/sales?filter=service', ['customers:read'])],
    ['Pending refunds', s?.pendingRefunds, link('/refunds', ['refunds:read', 'refunds:request'])],
    ['Pending follow-ups', s?.pendingFollowUps, '/tasks'],
  ];
  const actions: [string, string][] = [
    ...(can('leads:read') ? [['View leads', '/leads'], ['Convert a lead', '/leads']] as [string, string][] : []),
    ...(can('customers:read') ? [['View rentals', '/rentals'], ['View sleep studies', '/sleep-studies'], ['View sales', '/sales'], ['Returned patients', '/returns']] as [string, string][] : []),
    ...(can('returns:report') ? [['Download return report', '/returns']] as [string, string][] : []),
  ];

  const loading = (overdue.loading || todays.loading) && !tasks.length;
  const total = tasks.length;
  return (
    <div className="space-y-6">
      <PageTitle>Today</PageTitle>

      <section className="space-y-3" aria-label="Today's tasks">
        {notice && <p role="status" className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
        <ErrorBox msg={overdue.error ?? todays.error} />
        {loading ? <Loading /> : (
          <>
            {total === 0 && !overdue.error && !todays.error && <Empty>Nothing due today</Empty>}
            {groups.filter((g) => g.items.length).map((g) => (
              <div key={g.title} className="space-y-2">
                <h2 className="text-base font-semibold text-ink">{g.title} <span className="font-normal text-stone-500">({g.items.length})</span></h2>
                <ul className="space-y-3">{g.items.map((t) => <TaskCard key={t.id} t={t} canAct={canAct} onChange={reload} />)}</ul>
              </div>
            ))}
          </>
        )}
        {can('refunds:read') && s && s.pendingRefunds > 0 && (
          <p className={card}>
            <Link to="/refunds" className="font-medium text-brand-600 underline">{s.pendingRefunds} pending refund{s.pendingRefunds === 1 ? '' : 's'}</Link>
          </p>
        )}
      </section>

      <Section title="Quick overview">
        <ErrorBox msg={stats.error} />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {overview.map(([l, n, to]) => {
            const body = <><span className="block text-2xl font-semibold text-ink">{n ?? '—'}</span><span className="text-xs text-stone-600">{l}</span></>;
            return to
              ? <Link key={l} to={to} className={`${card} block min-h-11 hover:bg-stone-50`}>{body}</Link>
              : <div key={l} className={card}>{body}</div>;
          })}
        </div>
      </Section>

      {actions.length > 0 && (
        <Section title="Quick actions">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {actions.map(([l, to]) => <Link key={l} to={to} className={btnGhost}>{l}</Link>)}
          </div>
        </Section>
      )}
    </div>
  );
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-2"><h2 className="text-base font-semibold text-ink">{title}</h2>{children}</section>
);
