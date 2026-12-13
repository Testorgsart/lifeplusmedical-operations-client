import type { ReactNode } from 'react';
import { useAuth } from '../auth';
import { label } from '../lib/format';

export const btn = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium disabled:opacity-50';
export const btnPrimary = `${btn} bg-brand-600 text-white`;
export const btnGhost = `${btn} border border-stone-300 bg-white text-stone-800`;
export const btnDanger = `${btn} bg-red-700 text-white`;
export const inp = 'mt-1 min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base';
export const card = 'rounded-xl border border-stone-200 bg-white p-4';

export function Field({ label: l, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block text-sm font-medium text-stone-700">
      {l}
      {children}
      {hint && <span className="mt-1 block text-xs font-normal text-stone-500">{hint}</span>}
    </label>
  );
}

const TONES: Record<string, string> = {
  red: 'bg-red-100 text-red-800',
  green: 'bg-green-100 text-green-800',
  amber: 'bg-amber-100 text-amber-800',
  blue: 'bg-stone-200 text-stone-800',
  slate: 'bg-stone-100 text-stone-700',
};
const STATUS_TONE: Record<string, string> = {
  new: 'blue', contacted: 'blue', follow_up: 'amber', quoted: 'amber', scheduled: 'blue', converted: 'green', not_interested: 'slate', lost: 'slate',
  pending: 'amber', approved: 'blue', paid: 'green', rejected: 'red', due: 'amber', active: 'green', ended: 'slate', done: 'green', open: 'blue',
};

export function Badge({ children, tone }: { children: string; tone?: string }) {
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${TONES[tone ?? STATUS_TONE[children] ?? 'slate']}`}>{label(children)}</span>;
}

export const ErrorBox = ({ msg }: { msg?: string | null }) =>
  msg ? <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{msg}</p> : null;

export const Loading = () => <p className="py-6 text-center text-sm text-stone-500">Loading…</p>;
export const Empty = ({ children }: { children: ReactNode }) => <p className="py-8 text-center text-sm text-stone-500">{children}</p>;

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto rounded-xl bg-stone-200 p-1">
      {tabs.map(([k, l]) => (
        <button key={k} role="tab" aria-selected={value === k} onClick={() => onChange(k)} className={`min-h-11 flex-1 whitespace-nowrap rounded-lg px-3 text-sm font-medium ${value === k ? 'bg-white shadow' : 'text-stone-600'}`}>
          {l}
        </button>
      ))}
    </div>
  );
}

export function Pager({ page, total, size, onChange }: { page: number; total: number; size: number; onChange: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between py-3 text-sm">
      <button className={btnGhost} disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
      <span>Page {page} of {pages}</span>
      <button className={btnGhost} disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button>
    </div>
  );
}

// Only for users who see all branches (user.branch is empty).
export function BranchSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { user } = useAuth();
  if (user?.branch) return null;
  return (
    <select aria-label="Branch" value={value} onChange={(e) => onChange(e.target.value)} className={inp + ' mt-0'}>
      <option value="">All branches</option>
      <option value="udupi">Udupi</option>
      <option value="mangalore">Mangalore</option>
      <option value="shimoga">Shimoga</option>
    </select>
  );
}

export const Call = ({ phone, className = '' }: { phone: string; className?: string }) => (
  <a href={`tel:${phone}`} className={`text-brand-600 underline ${className}`}>{phone}</a>
);

export const MODES = ['cash', 'upi', 'transfer', 'challan', 'cheque', 'other'] as const;
export function ModeButtons({ value, onChange }: { value: string; onChange: (m: (typeof MODES)[number]) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {MODES.map((m) => (
        <button type="button" key={m} aria-pressed={value === m} onClick={() => onChange(m)} className={`min-h-14 rounded-xl border-2 text-base font-semibold ${value === m ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-stone-300 bg-white'}`}>
          {m === 'upi' ? 'UPI' : label(m)}
        </button>
      ))}
    </div>
  );
}

// Tables: keep one look everywhere. Wide tables scroll sideways on phones.
export const TableWrap = ({ children }: { children: ReactNode }) => (
  <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white"><table className="w-full min-w-max text-left text-sm">{children}</table></div>
);
export const th = 'whitespace-nowrap border-b border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-stone-600';
export const td = 'border-b border-stone-100 px-3 py-2 align-top';
export const btnSm = 'inline-flex min-h-9 items-center justify-center whitespace-nowrap rounded-lg border border-stone-300 bg-white px-3 text-sm font-medium text-stone-800 disabled:opacity-50';
export const btnSmPrimary = 'inline-flex min-h-9 items-center justify-center whitespace-nowrap rounded-lg bg-brand-600 px-3 text-sm font-medium text-white disabled:opacity-50';

export const PageTitle = ({ children, actions }: { children: ReactNode; actions?: ReactNode }) => (
  <div className="mb-4 flex flex-wrap items-center gap-3">
    <h1 className="text-xl font-semibold text-ink">{children}</h1>
    {actions && <div className="ml-auto flex flex-wrap gap-2">{actions}</div>}
  </div>
);
