import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { btnGhost, btnPrimary, card, ErrorBox, Field, inp, Loading } from '../components/ui';
import { errMsg, inr, today } from '../lib/format';
import { useDebounced, useLoad } from '../lib/useLoad';

type DType = 'transport' | 'damage' | 'other';
type Ded = { type: DType; amount: string; note: string };

export function NewRefund() {
  const { user } = useAuth();
  const prefill = useLocation().state as { q?: string; subjectId?: string } | null; // set by "Start refund" on an ended rental
  const [q, setQ] = useState(prefill?.q ?? '');
  const dq = useDebounced(q);
  const { data, loading, error } = useLoad(() => (dq.length >= 2 ? api.GET('/api/refunds/candidates', { params: { query: { q: dq } } }) : Promise.resolve({ data: undefined, error: undefined })), [dq]);
  const [subject, setSubject] = useState<{ subjectType: 'rental' | 'sale'; subjectId: string } | null>(null);
  useEffect(() => {
    const m = data?.items.find((c) => c.subjectId === prefill?.subjectId);
    if (m && !subject) setSubject({ subjectType: m.subjectType, subjectId: m.subjectId });
  }, [data, prefill, subject]);
  const cand = data?.items.find((c) => c.subjectId === subject?.subjectId);

  const [returnedOn, setReturnedOn] = useState(today());
  const [reason, setReason] = useState('');
  const [problems, setProblems] = useState('');
  const [deds, setDeds] = useState<Ded[]>([]);
  const [bank, setBank] = useState({ accountName: '', accountNumber: '', again: '', ifsc: '', bankName: '' });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const deducted = deds.reduce((s, d) => s + (Number(d.amount) || 0), 0);
  const refund = (cand?.depositAmount ?? 0) - deducted;
  const ifsc = bank.ifsc.trim().toUpperCase();
  const problem =
    !cand ? 'Choose the customer first.'
    : refund < 0 ? 'Deductions are more than the deposit.'
    : !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc) ? 'IFSC looks wrong (like SBIN0001234).'
    : bank.accountNumber !== bank.again ? 'Account numbers do not match.'
    : null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (problem || !subject) return setErr(problem);
    setBusy(true);
    setErr(null);
    const { error } = await api.POST('/api/refunds', { body: {
      ...subject, reason: reason.trim(), returnedOn, problems: problems.trim() || undefined,
      deductions: deds.filter((d) => Number(d.amount) > 0).map((d) => ({ type: d.type, amount: Number(d.amount), note: d.note.trim() || undefined })),
      bank: { accountName: bank.accountName.trim(), accountNumber: bank.accountNumber.trim(), ifsc, bankName: bank.bankName.trim() },
    } });
    setBusy(false);
    if (error) setErr(errMsg(error));
    else setDone(true);
  }

  if (done) {
    return (
      <div className="mx-auto max-w-lg space-y-3 text-center">
        <p className="rounded-xl bg-green-100 p-6 text-lg font-semibold text-green-900">Refund request sent for {cand?.patientName}. An approver will review it.</p>
        <button className={`${btnPrimary} w-full`} onClick={() => location.assign('/refunds/new')}>New refund</button>
        {user?.permissions.includes('refunds:read') && <Link to="/refunds" className={`${btnGhost} w-full`}>All refunds</Link>}
      </div>
    );
  }

  const setDed = (i: number, p: Partial<Ded>) => setDeds(deds.map((d, j) => (j === i ? { ...d, ...p } : d)));
  return (
    <form onSubmit={submit} className="mx-auto max-w-lg space-y-4">
      <h1 className="text-xl font-semibold">New refund</h1>
      {!cand ? (
        <div className="space-y-2">
          <Field label="Find the customer (name or phone)"><input type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} className={inp} /></Field>
          <ErrorBox msg={error ? errMsg(error) : null} />
          {loading && dq.length >= 2 && <Loading />}
          <ul className="space-y-2">
            {data?.items.map((c) => (
              <li key={c.subjectId}>
                <button type="button" className={`${card} min-h-14 w-full text-left`} onClick={() => setSubject({ subjectType: c.subjectType, subjectId: c.subjectId })}>
                  <b>{c.patientName}</b> · {c.patientPhone}<span className="block text-sm text-stone-600">{c.label} · deposit {inr(c.depositAmount)}</span>
                </button>
              </li>
            ))}
          </ul>
          {data && !data.items.length && <p className="text-sm text-stone-500">No ended rentals or sales found.</p>}
        </div>
      ) : (
        <div className={card}>
          <p className="font-semibold">{cand.patientName} · {cand.patientPhone}</p>
          <p className="text-sm text-stone-600">{cand.label} · deposit <b>{inr(cand.depositAmount)}</b></p>
          <button type="button" className="mt-1 text-sm text-brand-600 underline" onClick={() => setSubject(null)}>Choose someone else</button>
        </div>
      )}
      {cand && <>
        <Field label="Returned on"><input type="date" required max={today()} value={returnedOn} onChange={(e) => setReturnedOn(e.target.value)} className={inp} /></Field>
        <Field label="Reason for return"><textarea required rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className={inp} /></Field>
        <Field label="Problems with the machine (optional)"><textarea rows={2} value={problems} onChange={(e) => setProblems(e.target.value)} className={inp} /></Field>
        <section className="space-y-2">
          <h2 className="font-semibold">Deductions</h2>
          {deds.map((d, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr] gap-2 rounded-lg bg-white p-2 ring-1 ring-stone-200">
              <select aria-label="Deduction type" value={d.type} onChange={(e) => setDed(i, { type: e.target.value as DType })} className={inp + ' mt-0'}>
                <option value="transport">Transport</option><option value="damage">Damage</option><option value="other">Other</option>
              </select>
              <input aria-label="Amount" type="number" min={1} inputMode="numeric" placeholder="₹ amount" value={d.amount} onChange={(e) => setDed(i, { amount: e.target.value })} className={inp + ' mt-0'} />
              <input aria-label="Note" placeholder="Note" value={d.note} onChange={(e) => setDed(i, { note: e.target.value })} className={inp + ' mt-0'} />
              <button type="button" className={btnGhost} onClick={() => setDeds(deds.filter((_, j) => j !== i))}>Remove</button>
            </div>
          ))}
          <button type="button" className={`${btnGhost} w-full`} onClick={() => setDeds([...deds, { type: 'transport', amount: '', note: '' }])}>+ Add deduction</button>
        </section>
        <div className={`rounded-xl p-4 text-center ${refund < 0 ? 'bg-red-100 text-red-900' : 'bg-brand-50 text-brand-800'}`}>
          <p className="text-sm">Refund amount = deposit {inr(cand.depositAmount)} − deductions {inr(deducted)}</p>
          <p className="text-3xl font-bold">{inr(refund)}</p>
        </div>
        <section className="space-y-2">
          <h2 className="font-semibold">Customer's bank details</h2>
          <Field label="Account holder name"><input required value={bank.accountName} onChange={(e) => setBank({ ...bank, accountName: e.target.value })} className={inp} /></Field>
          <Field label="Account number"><input required inputMode="numeric" autoComplete="off" value={bank.accountNumber} onChange={(e) => setBank({ ...bank, accountNumber: e.target.value })} className={inp} /></Field>
          <Field label="Type the account number again"><input required inputMode="numeric" autoComplete="off" value={bank.again} onChange={(e) => setBank({ ...bank, again: e.target.value })} className={inp} /></Field>
          <Field label="IFSC"><input required maxLength={11} autoCapitalize="characters" value={bank.ifsc} onChange={(e) => setBank({ ...bank, ifsc: e.target.value.toUpperCase() })} className={inp} /></Field>
          <Field label="Bank name"><input required value={bank.bankName} onChange={(e) => setBank({ ...bank, bankName: e.target.value })} className={inp} /></Field>
        </section>
        <ErrorBox msg={err ?? (reason && bank.again ? problem : null)} />
        <button disabled={busy || !!problem || !reason.trim()} className={`${btnPrimary} w-full text-base`}>{busy ? 'Sending…' : 'Send refund request'}</button>
      </>}
    </form>
  );
}
