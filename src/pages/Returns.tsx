import { useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { PersonCell } from '../components/RecordBits';
import { Badge, btnPrimary, card, Empty, ErrorBox, Field, inp, Loading, Pager, PageTitle, TableWrap, td, th } from '../components/ui';
import { errMsg, fmtDate, inr, label, today } from '../lib/format';
import { useDebounced, useLoad } from '../lib/useLoad';

type RStatus = 'pending' | 'processed' | 'not_applicable';
type Cond = 'good' | 'damaged' | 'needs_servicing';
const SIZE = 25;
const HEAD = ['Patient', 'Machine', 'Serial no.', 'Rental start', 'Return date', 'Condition', 'Deposit', 'Refund amount', 'Refund status', 'Remarks'];
const STATUS_LABEL: Record<RStatus, string> = { pending: 'Refund pending', processed: 'Refund processed', not_applicable: 'Refund not applicable' };
const STATUS_TONE: Record<RStatus, string> = { pending: 'amber', processed: 'green', not_applicable: 'slate' };

export function Returns() {
  const { user } = useAuth();
  const [f, setF] = useState({ from: '', to: '', q: '', status: '', cond: '' });
  const [page, setPage] = useState(1);
  const q = useDebounced(f.q);
  const set = (k: keyof typeof f) => (v: string) => { setF({ ...f, [k]: v }); setPage(1); };
  const { data, error, loading } = useLoad(
    () => api.GET('/api/returns', { params: { query: {
      page, pageSize: SIZE, q: q || undefined, from: f.from || undefined, to: f.to || undefined,
      refundStatus: (f.status || undefined) as RStatus | undefined, condition: (f.cond || undefined) as Cond | undefined,
    } } }),
    [page, q, f.from, f.to, f.status, f.cond],
  );
  const count = (s: RStatus) => api.GET('/api/returns', { params: { query: { refundStatus: s, pageSize: 1 } } });
  const pending = useLoad(() => count('pending'), []);
  const processed = useLoad(() => count('processed'), []);
  return (
    <div className="space-y-3">
      <PageTitle>Returned patients</PageTitle>
      {user?.permissions.includes('returns:report') && <ReportPanel />}
      <div className="grid grid-cols-2 gap-2">
        <div className={card}><p className="text-sm text-stone-600">Pending refunds</p><p className="text-2xl font-semibold text-ink">{pending.data?.total ?? '—'}</p></div>
        <div className={card}><p className="text-sm text-stone-600">Completed refunds</p><p className="text-2xl font-semibold text-ink">{processed.data?.total ?? '—'}</p></div>
      </div>
      <input type="search" placeholder="Search patient name or phone" value={f.q} onChange={(e) => set('q')(e.target.value)} className={inp + ' mt-0'} />
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <label className="text-xs text-stone-600">Returned from<input type="date" value={f.from} max={f.to || undefined} onChange={(e) => set('from')(e.target.value)} className={inp + ' mt-0'} /></label>
        <label className="text-xs text-stone-600">Returned to<input type="date" value={f.to} min={f.from || undefined} onChange={(e) => set('to')(e.target.value)} className={inp + ' mt-0'} /></label>
        <label className="text-xs text-stone-600">Refund status
          <select value={f.status} onChange={(e) => set('status')(e.target.value)} className={inp + ' mt-0'}>
            <option value="">Any</option>
            {(Object.keys(STATUS_LABEL) as RStatus[]).map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </select>
        </label>
        <label className="text-xs text-stone-600">Machine condition
          <select value={f.cond} onChange={(e) => set('cond')(e.target.value)} className={inp + ' mt-0'}>
            <option value="">Any</option>
            <option value="good">Good condition</option><option value="damaged">Damaged</option><option value="needs_servicing">Requires servicing</option>
          </select>
        </label>
      </div>
      <ErrorBox msg={error} />
      {loading ? <Loading /> : !data?.items.length ? <Empty>No returned patients match.</Empty> : (
        <>
          <TableWrap>
            <thead><tr>{HEAD.map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
            <tbody>
              {data.items.map((r) => (
                <tr key={r.rentalId}>
                  <td className={td}><PersonCell name={r.patientName} phone={r.patientPhone} to={`/customers/rentals/${r.rentalId}`} /></td>
                  <td className={td}>{r.machine ?? '—'}</td>
                  <td className={td}>{r.serialNo ?? '—'}</td>
                  <td className={`${td} whitespace-nowrap`}>{fmtDate(r.startDate)}</td>
                  <td className={`${td} whitespace-nowrap`}>{fmtDate(r.returnedOn)}</td>
                  <td className={td}>{label(r.machineCondition)}</td>
                  <td className={td}>{inr(r.deposit)}</td>
                  <td className={td}>{inr(r.refundAmount)}</td>
                  <td className={td}><Badge tone={STATUS_TONE[r.refundStatus]}>{STATUS_LABEL[r.refundStatus]}</Badge></td>
                  <td className={`${td} max-w-60 whitespace-normal`}>{r.remarks ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <Pager page={page} total={data.total} size={SIZE} onChange={setPage} />
        </>
      )}
    </div>
  );
}

// The CSV is built by the server (exact columns, bank details, audit log). We only fetch it and save the file.
function ReportPanel() {
  const [date, setDate] = useState(today());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  async function download() {
    setBusy(true); setErr(null); setNote(null);
    try {
      const res = await fetch(`/api/returns/report.csv?${new URLSearchParams({ date })}`, { credentials: 'include' });
      if (!res.ok) { setErr(errMsg(await res.json().catch(() => null))); return; }
      const blob = await res.blob();
      const lines = (await blob.text()).split(/\r?\n/).filter((l) => l.trim());
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `returns-${date}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
      if (lines.length <= 1) setNote('No returns on this date (the file has only the header row).');
    } catch {
      setErr('Could not download the report. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={`${card} space-y-2`}>
      <h2 className="font-semibold text-ink">Return report</h2>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Report date"><input type="date" required max={today()} value={date} onChange={(e) => setDate(e.target.value)} className={inp + ' w-auto'} /></Field>
        <button type="button" disabled={busy || !date} onClick={download} className={btnPrimary}>{busy ? 'Preparing…' : 'Download report'}</button>
      </div>
      <p className="text-xs text-stone-500">Includes bank details. Every download is recorded in the audit log.</p>
      <ErrorBox msg={err} />
      {note && <p role="status" className="text-sm text-amber-800">{note}</p>}
    </section>
  );
}
