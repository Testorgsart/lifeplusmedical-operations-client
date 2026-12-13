import { useState } from 'react';
import { Link, Navigate } from 'react-router';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { Badge, btnGhost, btnPrimary, btnDanger, card, Empty, ErrorBox, Field, inp, Loading, Pager, Tabs } from '../components/ui';
import { errMsg, fmtDate, inr, label, today } from '../lib/format';
import type { Refund } from '../lib/types';
import { useDebounced, useLoad } from '../lib/useLoad';

type Status = 'pending' | 'approved' | 'paid' | 'rejected';
const TABS: [Status, string][] = [['pending', 'Pending'], ['approved', 'Approved'], ['paid', 'Paid'], ['rejected', 'Rejected']];
const SIZE = 25;

export function Refunds() {
  const { user } = useAuth();
  const can = (p: string) => !!user?.permissions.includes(p);
  const [status, setStatus] = useState<Status>('pending');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const { data, error, loading, reload } = useLoad(
    () => (can('refunds:read') ? api.GET('/api/refunds', { params: { query: { status, q: dq || undefined, page, pageSize: SIZE } } }) : Promise.resolve({ data: undefined, error: undefined })),
    [status, dq, page],
  );
  if (!can('refunds:read')) return can('refunds:request') ? <Navigate to="/refunds/new" replace /> : <p>You cannot see refunds.</p>;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Refunds</h1>
        {can('refunds:request') && <Link to="/refunds/new" className={btnPrimary}>New refund</Link>}
      </div>
      <Tabs tabs={TABS} value={status} onChange={(v) => { setStatus(v); setPage(1); }} />
      <input type="search" placeholder="Search name or phone" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className={inp + ' mt-0'} />
      <ErrorBox msg={error} />
      {loading ? <Loading /> : !data?.items.length ? <Empty>No {status} refunds.</Empty> : (
        <>
          <ul className="grid gap-3 md:grid-cols-2">
            {data.items.map((r) => <RefundCard key={r.id} r={r} approver={can('refunds:approve')} onChange={reload} />)}
          </ul>
          <Pager page={page} total={data.total} size={SIZE} onChange={setPage} />
        </>
      )}
    </div>
  );
}

type Act = 'reject' | 'paid' | 'bank' | null;

function RefundCard({ r, approver, onChange }: { r: Refund; approver: boolean; onChange: () => void }) {
  const [open, setOpen] = useState(false);
  const [act, setAct] = useState<Act>(null);
  const [reason, setReason] = useState('');
  const [utr, setUtr] = useState('');
  const [date, setDate] = useState(today());
  const [challan, setChallan] = useState('');
  const [bank, setBank] = useState<{ accountName: string; accountNumber: string; ifsc: string; bankName: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const deductions = r.deductions.reduce((s, d) => s + d.amount, 0);
  const params = { params: { path: { id: r.id } } };

  async function run(call: () => Promise<{ error?: unknown }>) {
    setBusy(true);
    setErr(null);
    const res = await call();
    setBusy(false);
    if (res.error) return setErr(errMsg(res.error));
    setAct(null);
    onChange();
  }
  async function showBank() {
    setBusy(true);
    const { data, error } = await api.GET('/api/refunds/{id}/bank-details', params);
    setBusy(false);
    if (data) setBank(data);
    else setErr(errMsg(error));
  }

  return (
    <li className={card}>
      <div className="flex items-start justify-between gap-2">
        <div><p className="font-medium">{r.patientName}</p><p className="text-sm text-stone-600">{r.patientPhone} · returned {fmtDate(r.returnedOn)}</p></div>
        <Badge>{r.status}</Badge>
      </div>
      <dl className="mt-2 grid grid-cols-3 gap-2 text-center text-sm">
        <div><dt className="text-xs text-stone-500">Deposit</dt><dd className="font-medium">{inr(r.depositAmount)}</dd></div>
        <div><dt className="text-xs text-stone-500">Deductions</dt><dd className="font-medium">{inr(deductions)}</dd></div>
        <div><dt className="text-xs text-stone-500">Refund</dt><dd className="text-base font-bold">{inr(r.refundAmount)}</dd></div>
      </dl>
      <p className="mt-1 text-sm text-stone-600">Account XXXX{r.bankAccountLast4}</p>
      <button className="mt-1 min-h-11 text-sm text-brand-600 underline" onClick={() => setOpen(!open)}>{open ? 'Hide details' : 'Show details'}</button>
      {open && (
        <div className="space-y-1 text-sm">
          <p><b>Reason:</b> {r.reason}</p>
          {r.problems && <p><b>Problems:</b> {r.problems}</p>}
          {r.deductions.map((d, i) => <p key={i}>{label(d.type)}: {inr(d.amount)}{d.note && ` (${d.note})`}</p>)}
          <p className="text-stone-600">Collected by {r.collectedByName ?? '—'} · {label(r.branch)}</p>
          {r.approvedByName && <p className="text-stone-600">{r.status === 'rejected' ? 'Rejected' : 'Approved'} by {r.approvedByName} on {fmtDate(r.approvedAt)}</p>}
          {r.rejectedReason && <p><b>Rejection reason:</b> {r.rejectedReason}</p>}
          {r.status === 'paid' && <p className="text-stone-600">Paid {fmtDate(r.refundedOn)} · NEFT {r.neftUtr}{r.challanRef && ` · challan ${r.challanRef}`}</p>}
        </div>
      )}
      {approver && !act && (
        <div className="mt-2 grid grid-cols-2 gap-2">
          {r.status === 'pending' && <>
            <button className={btnPrimary} disabled={busy} onClick={() => run(() => api.POST('/api/refunds/{id}/approve', { ...params, body: {} }))}>Approve</button>
            <button className={btnGhost} onClick={() => setAct('reject')}>Reject</button>
          </>}
          {r.status === 'approved' && <button className={`${btnPrimary} col-span-2`} onClick={() => setAct('paid')}>Mark paid</button>}
          <button className={`${btnGhost} col-span-2`} onClick={() => setAct('bank')}>View bank details</button>
        </div>
      )}
      {act === 'reject' && (
        <div className="mt-3 space-y-2 rounded-lg bg-stone-50 p-3">
          <Field label="Reason for rejecting (required)"><textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className={inp} /></Field>
          <div className="flex gap-2">
            <button className={btnDanger} disabled={busy || !reason.trim()} onClick={() => run(() => api.POST('/api/refunds/{id}/reject', { ...params, body: { reason: reason.trim() } }))}>Reject refund</button>
            <button className={btnGhost} onClick={() => setAct(null)}>Back</button>
          </div>
        </div>
      )}
      {act === 'paid' && (
        <div className="mt-3 space-y-2 rounded-lg bg-stone-50 p-3">
          <Field label="NEFT UTR (required)"><input minLength={6} maxLength={40} value={utr} onChange={(e) => setUtr(e.target.value)} className={inp} /></Field>
          <Field label="Refunded on"><input type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} className={inp} /></Field>
          <Field label="Challan ref (optional)"><input maxLength={60} value={challan} onChange={(e) => setChallan(e.target.value)} className={inp} /></Field>
          <div className="flex gap-2">
            <button className={btnPrimary} disabled={busy || utr.trim().length < 6} onClick={() => run(() => api.POST('/api/refunds/{id}/paid', { ...params, body: { neftUtr: utr.trim(), refundedOn: date, challanRef: challan.trim() || undefined } }))}>Save payment</button>
            <button className={btnGhost} onClick={() => setAct(null)}>Back</button>
          </div>
        </div>
      )}
      {act === 'bank' && (
        <div className="mt-3 space-y-2 rounded-lg bg-amber-50 p-3 text-sm">
          {!bank ? (
            <>
              <p>Viewing the full bank details is recorded in the audit log with your name. Only continue if you need them to pay this refund.</p>
              <div className="flex gap-2">
                <button className={btnPrimary} disabled={busy} onClick={showBank}>Show bank details</button>
                <button className={btnGhost} onClick={() => setAct(null)}>Back</button>
              </div>
            </>
          ) : (
            <>
              <p><b>Account name:</b> {bank.accountName}</p>
              <p><b>Account number:</b> {bank.accountNumber}</p>
              <p><b>IFSC:</b> {bank.ifsc}</p>
              <p><b>Bank:</b> {bank.bankName}</p>
              <button className={btnGhost} onClick={() => { setBank(null); setAct(null); }}>Hide</button>
            </>
          )}
        </div>
      )}
      <div className="mt-2"><ErrorBox msg={err} /></div>
    </li>
  );
}
