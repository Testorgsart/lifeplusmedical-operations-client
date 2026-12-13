import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { BankFields, bankProblem, cleanBank, emptyBank } from '../components/RecordBits';
import { btnGhost, btnPrimary, card, ErrorBox, Field, inp, Loading } from '../components/ui';
import { errMsg, fmtDate, inr, label, today } from '../lib/format';
import type { Rental } from '../lib/types';
import { useLoad } from '../lib/useLoad';

const CONDITIONS = [['good', 'Good condition'], ['damaged', 'Damaged'], ['needs_servicing', 'Requires servicing']] as const;
type Condition = (typeof CONDITIONS)[number][0];
type RefundStatus = 'pending' | 'processed' | 'not_applicable';
type Result = { refundId: string | null; refundAmount: number; status: RefundStatus };

const choice = (on: boolean, extra = '') => `min-h-14 rounded-xl border-2 px-2 text-base font-semibold ${extra} ${on ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-stone-300 bg-white'}`;

export function ReturnMachine() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const { data: r, error, loading } = useLoad(() => api.GET('/api/rentals/{id}', { params: { path: { id } } }), [id]);
  if (loading) return <Loading />;
  if (!r) return <ErrorBox msg={error} />;
  const can = (p: string) => !!user?.permissions.includes(p);
  return (
    <div className="mx-auto max-w-lg space-y-4">
      <Link to="/rentals" className="text-sm text-brand-600">← Rentals</Link>
      <h1 className="text-xl font-semibold text-ink">Return machine</h1>
      {r.status === 'returned' ? (
        <div className={card}>
          <p className="font-semibold">This machine was already returned{r.returnedOn ? ` on ${fmtDate(r.returnedOn)}` : ''}.</p>
          <Link to={`/customers/rentals/${r.id}`} className={`${btnGhost} mt-3 w-full`}>Open rental details</Link>
        </div>
      ) : r.status !== 'active' ? (
        <div className={card}><p>This rental is already ended, so it cannot be returned here.</p><Link to={`/customers/rentals/${r.id}`} className={`${btnGhost} mt-3 w-full`}>Open rental details</Link></div>
      ) : !can('customers:write') || !can('refunds:request') ? (
        <p className="rounded-lg border border-stone-200 bg-white p-3 text-sm">You do not have permission to return machines.</p>
      ) : <ReturnForm r={r} canApprove={can('refunds:approve')} />}
    </div>
  );
}

function ReturnForm({ r, canApprove }: { r: Rental; canApprove: boolean }) {
  const [returnedOn, setReturnedOn] = useState(today());
  const [cond, setCond] = useState<Condition | null>(null);
  const [refund, setRefund] = useState(String(r.deposit));
  const [rstatus, setRstatus] = useState<RefundStatus>(r.deposit === 0 ? 'not_applicable' : 'pending'); // no deposit, nothing to refund
  const [utr, setUtr] = useState('');
  const [refundedOn, setRefundedOn] = useState(today());
  const [remarks, setRemarks] = useState('');
  const [bank, setBank] = useState(emptyBank);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<Result | null>(null);

  const na = rstatus === 'not_applicable';
  const amount = na ? 0 : Number(refund);
  const needBank = !r.bankOnFile && !na;
  const problem =
    !cond ? 'Choose the machine condition.'
    : returnedOn < r.startDate ? 'The return date cannot be before the rental start date.'
    : returnedOn > today() ? 'The return date cannot be in the future.'
    : !na && (refund === '' || !Number.isInteger(amount) || amount < 0) ? 'Enter the refund amount in whole rupees.'
    : amount > r.deposit ? `The refund cannot be more than the deposit (${inr(r.deposit)}).`
    : rstatus === 'processed' && utr.trim().length < 6 ? 'Enter the bank reference (at least 6 characters).'
    : rstatus === 'processed' && !refundedOn ? 'Enter the refund date.'
    : needBank ? bankProblem(bank)
    : null;

  function review(e: FormEvent) {
    e.preventDefault();
    if (problem) return setErr(problem);
    setErr(null);
    setConfirming(true);
  }

  async function submit() {
    if (busy || problem || !cond) return;
    setBusy(true); setErr(null);
    const { data, error } = await api.POST('/api/rentals/{id}/return', { params: { path: { id: r.id } }, body: {
      returnedOn, machineCondition: cond, refundStatus: rstatus,
      refundAmount: na ? undefined : amount,
      neftUtr: rstatus === 'processed' ? utr.trim() : undefined,
      refundedOn: rstatus === 'processed' ? refundedOn : undefined,
      remarks: remarks.trim() || undefined,
      bank: needBank ? cleanBank(bank) : undefined,
    } });
    setBusy(false);
    if (data) setDone({ refundId: data.refundId, refundAmount: data.refundAmount, status: rstatus });
    else { setErr(errMsg(error)); setConfirming(false); }
  }

  if (done) {
    return (
      <div className="space-y-3">
        <p role="status" className="rounded-xl bg-green-100 p-5 text-green-900">
          <b className="block text-lg">Machine returned</b>
          {r.patientName} · {r.machine ?? 'machine'}{r.serialNo ? ` (${r.serialNo})` : ''}<br />
          {done.refundId
            ? <>Refund requested: <b>{inr(done.refundAmount)}</b> · {done.status === 'processed' ? 'Refund processed' : 'Refund pending'}</>
            : 'No refund was raised (not applicable).'}
        </p>
        <Link to="/rentals" className={`${btnPrimary} w-full`}>Back to Rentals</Link>
        <Link to="/returns" className={`${btnGhost} w-full`}>Returned patients</Link>
      </div>
    );
  }

  const deductions = r.deposit - amount;
  return (
    <form onSubmit={review} className="space-y-4">
      <dl className={`${card} grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm`}>
        {([['Patient', r.patientName], ['WhatsApp number', r.patientPhone], ['Machine', r.machine ?? '—'], ['Machine / serial no.', r.serialNo ?? '—'], ['Rental start date', fmtDate(r.startDate)]] as const).map(([k, v]) => (
          <div key={k} className="contents"><dt className="text-stone-600">{k}</dt><dd className="font-medium">{v}</dd></div>
        ))}
      </dl>

      <Field label="Actual return date"><input type="date" required min={r.startDate} max={today()} value={returnedOn} onChange={(e) => setReturnedOn(e.target.value)} className={inp} /></Field>

      <div>
        <p className="mb-1 text-sm font-medium text-stone-700">Machine condition</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {CONDITIONS.map(([k, l]) => <button type="button" key={k} aria-pressed={cond === k} onClick={() => setCond(k)} className={choice(cond === k)}>{l}</button>)}
        </div>
      </div>

      <div>
        <p className="mb-1 text-sm font-medium text-stone-700">Refund status</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {([['pending', 'Refund pending'], ['processed', 'Refund processed'], ['not_applicable', 'Refund not applicable']] as const).map(([k, l]) => (
            <button type="button" key={k} aria-pressed={rstatus === k} disabled={k === 'processed' && !canApprove} onClick={() => setRstatus(k)} className={choice(rstatus === k, 'disabled:opacity-40')}>{l}</button>
          ))}
        </div>
        <p className="mt-1 text-xs text-stone-500">{canApprove ? 'Choose Processed only if the refund has already been paid.' : 'Refund is raised as Pending; an approver pays it later on the Refunds screen.'}</p>
      </div>

      {na ? <p className="rounded-lg bg-stone-100 p-3 text-sm">No refund will be raised for this return. Deposit: {inr(r.deposit)}.</p> : (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-3">
            <div><p className="text-sm font-medium text-stone-700">Deposit amount</p><p className="mt-1 flex min-h-11 items-center rounded-lg bg-stone-100 px-3 text-base">{inr(r.deposit)}</p></div>
            <Field label="Refund amount (₹)"><input type="number" required min={0} max={r.deposit} step={1} inputMode="numeric" value={refund} onChange={(e) => setRefund(e.target.value)} className={inp} /></Field>
          </div>
          <p className={`text-sm ${deductions > 0 ? 'font-medium text-amber-800' : 'text-stone-600'}`}>{deductions >= 0 ? `Deductions ${inr(deductions)}` : 'Refund is more than the deposit'}</p>
        </div>
      )}

      {rstatus === 'processed' && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Bank reference (UTR)"><input required minLength={6} maxLength={40} value={utr} onChange={(e) => setUtr(e.target.value)} className={inp} /></Field>
          <Field label="Refund date"><input type="date" required max={today()} value={refundedOn} onChange={(e) => setRefundedOn(e.target.value)} className={inp} /></Field>
        </div>
      )}

      <Field label="Remarks (optional)"><textarea rows={2} maxLength={1000} value={remarks} onChange={(e) => setRemarks(e.target.value)} className={inp} /></Field>

      {!na && (r.bankOnFile
        ? <p className="rounded-lg bg-green-50 p-3 text-sm text-green-900">Bank details on file ✓ The refund will use them.</p>
        : (
          <section className="space-y-2">
            <h2 className="text-sm font-semibold text-stone-700">Patient bank details (none on file)</h2>
            <BankFields value={bank} onChange={setBank} />
          </section>
        ))}

      <ErrorBox msg={err} />
      {confirming ? (
        <div ref={(el) => el?.scrollIntoView({ block: 'nearest' })} className="space-y-2 rounded-xl border-2 border-brand-600 bg-brand-50 p-4">
          <p className="text-sm font-medium text-brand-800">Return {r.patientName}&apos;s machine on {fmtDate(returnedOn)} ({label(cond)})? This ends the rental and removes its pending follow-ups.</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={busy} onClick={submit} className={btnPrimary}>{busy ? 'Saving…' : 'Confirm return'}</button>
            <button type="button" disabled={busy} onClick={() => setConfirming(false)} className={btnGhost}>Go back</button>
          </div>
        </div>
      ) : <button className={`${btnPrimary} w-full text-base`}>Return machine</button>}
    </form>
  );
}
