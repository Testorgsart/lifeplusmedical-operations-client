import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { btnPrimary, card, Empty, ErrorBox, inp, Loading, Pager } from '../components/ui';
import { fmtDate, inr, label } from '../lib/format';
import { rentPeriod } from '../lib/records';
import { useDebounced, useLoad } from '../lib/useLoad';

const KINDS = ['rent', 'deposit', 'sleep_study', 'sale', 'service'] as const;
const SIZE = 25;

export function Payments() {
  const { user } = useAuth();
  const [f, setF] = useState({ kind: '', from: '', to: '', q: '' });
  const [page, setPage] = useState(1);
  const q = useDebounced(f.q);
  const set = (k: keyof typeof f, v: string) => { setF({ ...f, [k]: v }); setPage(1); };
  const { data, error, loading } = useLoad(
    () => api.GET('/api/payments', { params: { query: { page, pageSize: SIZE, q: q || undefined, kind: (f.kind || undefined) as (typeof KINDS)[number] | undefined, from: f.from || undefined, to: f.to || undefined } } }),
    [page, q, f.kind, f.from, f.to],
  );
  const pageTotal = data?.items.reduce((s, p) => s + p.amount, 0) ?? 0;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Payments</h1>
        {user?.permissions.includes('payments:write') && <Link to="/payments/new" className={btnPrimary}>Record payment</Link>}
      </div>
      <input type="search" placeholder="Search name, phone or receipt no." value={f.q} onChange={(e) => set('q', e.target.value)} className={inp + ' mt-0'} />
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
        <select aria-label="Kind" value={f.kind} onChange={(e) => set('kind', e.target.value)} className={inp + ' mt-0 col-span-2 md:col-span-1'}>
          <option value="">Any kind</option>
          {KINDS.map((k) => <option key={k} value={k}>{label(k)}</option>)}
        </select>
        <label className="text-xs text-stone-600">From<input type="date" value={f.from} onChange={(e) => set('from', e.target.value)} className={inp + ' mt-0'} /></label>
        <label className="text-xs text-stone-600">To<input type="date" value={f.to} onChange={(e) => set('to', e.target.value)} className={inp + ' mt-0'} /></label>
      </div>
      <ErrorBox msg={error} />
      {loading ? <Loading /> : !data?.items.length ? <Empty>No payments match.</Empty> : (
        <>
          <ul className="space-y-2 md:hidden">
            {data.items.map((p) => (
              <li key={p.id} className={card}>
                <Link to={`/payments/${p.id}`} className="block">
                  <div className="flex justify-between gap-2"><b>{p.patientName}</b><b>{inr(p.amount)}</b></div>
                  <p className="text-sm text-stone-600">{label(p.kind)}{p.period && ` · ${rentPeriod(p.period)}`} · {label(p.mode)} · {fmtDate(p.receivedOn)}</p>
                  <p className="text-xs text-stone-500">{p.receiptNo}</p>
                </Link>
              </li>
            ))}
          </ul>
          <table className="hidden w-full rounded-xl border bg-white text-sm md:table">
            <thead className="bg-stone-100 text-left text-stone-600">
              <tr>{['Receipt', 'Date', 'Patient', 'Kind', 'Mode', 'Reference', 'Branch', 'Amount'].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody>
              {data.items.map((p) => (
                <tr key={p.id} className="border-t hover:bg-stone-50">
                  <td className="px-3 py-2"><Link to={`/payments/${p.id}`} className="text-brand-600 underline">{p.receiptNo}</Link></td>
                  <td className="px-3 py-2">{fmtDate(p.receivedOn)}</td>
                  <td className="px-3 py-2">{p.patientName}</td>
                  <td className="px-3 py-2">{label(p.kind)}{p.period && ` · ${rentPeriod(p.period)}`}</td>
                  <td className="px-3 py-2">{label(p.mode)}</td>
                  <td className="px-3 py-2">{p.utr ?? p.challanRef ?? '—'}</td>
                  <td className="px-3 py-2">{label(p.branch)}</td>
                  <td className="px-3 py-2 text-right font-medium">{inr(p.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="rounded-xl bg-stone-100 p-3 text-sm">
            {data.total} payment{data.total === 1 ? '' : 's'} in total · <b>{inr(pageTotal)}</b> on this page
          </div>
          <Pager page={page} total={data.total} size={SIZE} onChange={setPage} />
        </>
      )}
    </div>
  );
}
