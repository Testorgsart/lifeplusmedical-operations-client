import { Link, useLocation, useParams } from 'react-router';
import { api } from '../api/client';
import { btnGhost, btnPrimary, ErrorBox, Loading } from '../components/ui';
import { fmtDate, inr, label } from '../lib/format';
import { rentPeriod } from '../lib/records';
import { useLoad } from '../lib/useLoad';

// Receipt for one payment. Shown right after recording (banner) and from the payments list. Print uses the @media print rule in index.css.
export function PaymentReceipt() {
  const { id = '' } = useParams();
  const fresh = (useLocation().state as { fresh?: boolean } | null)?.fresh;
  const { data: p, error, loading } = useLoad(() => api.GET('/api/payments/{id}', { params: { path: { id } } }), [id]);
  if (loading) return <Loading />;
  if (!p) return <ErrorBox msg={error} />;
  const rows: [string, string][] = [
    ['Received from', `${p.patientName} (${p.patientPhone})`],
    ['For', label(p.kind) + (p.period ? ` · ${rentPeriod(p.period)}` : '')],
    ['Amount', inr(p.amount)],
    ['Paid by', label(p.mode)],
    ...(p.utr ? [['UTR / reference', p.utr] as [string, string]] : []),
    ...(p.challanRef ? [['Challan ref', p.challanRef] as [string, string]] : []),
    ['Received on', fmtDate(p.receivedOn)],
    ['Received by', p.receivedByName ?? '—'],
    ['Branch', label(p.branch)],
  ];
  return (
    <div className="mx-auto max-w-lg space-y-3">
      {fresh && <p className="rounded-lg bg-green-100 p-3 text-center font-medium text-green-900 print:hidden">Payment recorded.</p>}
      <div id="receipt" className="rounded-xl border bg-white p-5">
        <p className="text-sm text-stone-600">Life Plus Medical Equipments · Payment receipt</p>
        <p className="my-2 text-4xl font-bold tracking-tight">{p.receiptNo}</p>
        <dl className="divide-y text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-stone-600">{k}</dt><dd className="text-right font-medium">{v}</dd></div>
          ))}
        </dl>
      </div>
      <div className="grid grid-cols-2 gap-2 print:hidden">
        <button className={btnPrimary} onClick={() => window.print()}>Print receipt</button>
        <Link to={`/payments`} className={btnGhost}>All payments</Link>
      </div>
    </div>
  );
}
