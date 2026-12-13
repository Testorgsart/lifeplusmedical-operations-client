import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { DocumentsPanel } from '../components/Documents';
import { BankFields, bankProblem, cleanBank, ConfirmButton, emptyBank } from '../components/RecordBits';
import { Badge, btnGhost, btnPrimary, card, Empty, ErrorBox, Field, inp, Loading } from '../components/ui';
import { errMsg, fmtDate, fmtDateTime, inr, label, today, waLink } from '../lib/format';
import { fetchRec, isRecType, PAY_TONE, rentPeriod, SUBJECT, summary, type Rec } from '../lib/records';
import { useLoad } from '../lib/useLoad';

const BACK = { rentals: ['/rentals', 'Rentals'], sales: ['/sales', 'Sales'], 'sleep-studies': ['/sleep-studies', 'Sleep studies'] } as const;
const TONE = { ok: 'green', due_soon: 'amber', overdue: 'red' } as const;

function Details({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
      {rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-stone-600">{k}</dt><dd className="font-medium">{v || '—'}</dd></div>)}
    </dl>
  );
}

function rows(rec: Rec): [string, ReactNode][] {
  if (rec.t === 'rentals') {
    const d = rec.d;
    return [
      ['Machine', d.machine], ['Machine / serial no.', d.serialNo], ['Tenure', label(d.tenure)], ['Rental start date', fmtDate(d.startDate)], ['Rental end date', fmtDate(d.endDate)],
      ['Rent amount', inr(d.monthlyRent)], ['Deposit amount', inr(d.deposit)],
      ...(d.accessories.length ? [['Accessories', d.accessories.map((x) => `${x.name} ${inr(x.amount)}`).join(', ')]] as [string, ReactNode][] : []),
      ...(d.status === 'returned' ? [] : [['Next payment due', fmtDate(d.nextPaymentDue)], ['Payment status', <Badge key="p" tone={PAY_TONE[d.paymentStatus]}>{d.paymentStatus}</Badge>]] as [string, ReactNode][]),
      ['Doctor', d.doctorName], ['Remarks', d.remarks],
    ];
  }
  if (rec.t === 'sales') {
    const d = rec.d;
    return [
      ['Product / machine', d.machine], ['Serial no.', d.serialNo], ['Sales date', fmtDate(d.soldOn)], ['Sale amount', inr(d.machinePrice)],
      ['Payment', <><Badge tone={PAY_TONE[d.paymentStatus]}>{d.paymentStatus}</Badge> {inr(d.amountPaid)} paid</>],
      ['Last service', fmtDate(d.lastServiceOn)], ['Next service', d.nextServiceOn ? <>{fmtDate(d.nextServiceOn)} <Badge tone={TONE[d.serviceStatus]}>{d.serviceStatus}</Badge></> : '—'],
      ['Consumables', d.consumables], ['Doctor', d.doctorName], ['Remarks', d.remarks],
    ];
  }
  const d = rec.d;
  return [
    ['Study date', d.doneOn ? fmtDate(d.doneOn) : d.scheduledAt ? fmtDateTime(d.scheduledAt) : 'Not scheduled'], ['Machine / equipment', d.equipment], ['Age', d.age?.toString()], ['Weight', d.weightKg ? `${d.weightKg} kg` : null], ['Height', d.height], ['Price', inr(d.price)], ['Doctor', d.doctorName], ['Remarks', d.remarks],
  ];
}

export function CustomerDetail() {
  const { type, id = '' } = useParams();
  const { user } = useAuth();
  const can = (p: string) => !!user?.permissions.includes(p);
  const t = isRecType(type) ? type : 'rentals';
  const { data: rec, error, loading, reload } = useLoad(() => fetchRec(t, id), [t, id]);
  const pays = useLoad(() => (can('payments:read') ? api.GET('/api/payments', { params: { query: { subjectId: id, pageSize: 100 } } }) : Promise.resolve({ data: undefined, error: undefined })), [id]);
  if (loading && !rec) return <Loading />;
  if (!rec) return <ErrorBox msg={error} />;
  const s = summary(rec);
  const write = can('customers:write');
  const returned = rec.t === 'rentals' && rec.d.status === 'returned';
  return (
    <div className="space-y-3">
      <Link to={BACK[t][0]} className="text-sm text-brand-600">← {BACK[t][1]}</Link>
      <div className={card}>
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-xl font-semibold text-ink">{s.name}</h1>
          {s.badge && <Badge tone={s.badge[1] || undefined}>{s.badge[0]}</Badge>}
        </div>
        <p className="text-sm text-stone-600">{label(SUBJECT[t])} · {label(rec.d.branch)}</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <a href={`tel:${s.phone}`} className={btnPrimary}>Call {s.phone}</a>
          <a href={waLink(s.phone)} target="_blank" rel="noreferrer" className={btnGhost}>WhatsApp</a>
        </div>
        <Details rows={rows(rec)} />
        {rec.d.leadId && can('leads:read') && <Link to={`/leads/${rec.d.leadId}`} className="mt-2 inline-block text-sm text-brand-600">Open the original lead</Link>}
      </div>

      {rec.t === 'rentals' && !returned && write && can('refunds:request') && rec.d.status === 'active' && (
        <Link to={`/rentals/${rec.d.id}/return`} className={`${btnPrimary} w-full text-base`}>Return machine</Link>
      )}
      {rec.t === 'rentals' && returned && <ReturnedSummary rec={rec} />}
      {rec.t === 'rentals' && write && rec.d.status === 'active' && <RentalActions rec={rec} onSaved={reload} />}
      {rec.t === 'sales' && write && <ServiceDone id={rec.d.id} onSaved={reload} />}
      {rec.t === 'sleep-studies' && write && !rec.d.doneOn && <MarkDone id={rec.d.id} onSaved={reload} />}

      <section className={card}><DocumentsPanel type={SUBJECT[t]} id={id} onChange={reload} /></section>

      <section className={card}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-semibold">Payments</h2>
          {can('payments:write') && !returned && <Link to={`/payments/new?type=${t}&id=${id}`} className={btnPrimary}>Record payment</Link>}
        </div>
        {pays.error && <ErrorBox msg={pays.error} />}
        {!pays.data?.items.length ? <Empty>No payments yet.</Empty> : (
          <ul className="divide-y text-sm">
            {pays.data.items.map((p) => (
              <li key={p.id}>
                <Link to={`/payments/${p.id}`} className="flex min-h-11 items-center justify-between gap-2">
                  <span>{label(p.kind)}{p.period && ` · ${rentPeriod(p.period)}`} · {label(p.mode)}<br /><span className="text-xs text-stone-500">{p.receiptNo} · {fmtDate(p.receivedOn)}</span></span>
                  <b>{inr(p.amount)}</b>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// Refund details come from the returns list (searched by phone, matched by rental id).
function ReturnedSummary({ rec }: { rec: Extract<Rec, { t: 'rentals' }> }) {
  const r = rec.d;
  const { data, error } = useLoad(() => api.GET('/api/returns', { params: { query: { q: r.patientPhone, pageSize: 100 } } }), [r.id]);
  const ret = data?.items.find((x) => x.rentalId === r.id);
  return (
    <section className={card}>
      <h2 className="mb-1 font-semibold">Returned</h2>
      <ErrorBox msg={error} />
      <Details rows={[
        ['Return date', fmtDate(r.returnedOn)], ['Machine condition', label(r.machineCondition)],
        ...(ret ? [['Refund amount', inr(ret.refundAmount)], ['Refund status', label(ret.refundStatus === 'not_applicable' ? 'not applicable' : ret.refundStatus)], ['Remarks', ret.remarks]] as [string, ReactNode][] : []),
      ]} />
    </section>
  );
}

function RentalActions({ rec, onSaved }: { rec: Extract<Rec, { t: 'rentals' }>; onSaved: () => void }) {
  const r = rec.d;
  const [mode, setMode] = useState<'extend' | 'bank' | null>(null);
  const [end, setEnd] = useState(r.endDate);
  const [bank, setBank] = useState(emptyBank);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function extend() {
    setBusy(true); setErr(null);
    const { error } = await api.PATCH('/api/rentals/{id}', { params: { path: { id: r.id } }, body: { endDate: end } });
    setBusy(false);
    if (error) return setErr(errMsg(error));
    setMode(null);
    onSaved();
  }
  async function saveBank(e: FormEvent) {
    e.preventDefault();
    const p = bankProblem(bank);
    if (p) return setErr(p);
    setBusy(true); setErr(null);
    const { error } = await api.PUT('/api/rentals/{id}/bank-details', { params: { path: { id: r.id } }, body: cleanBank(bank) });
    setBusy(false);
    if (error) return setErr(errMsg(error));
    setBank(emptyBank); setMode(null);
    onSaved();
  }
  return (
    <section className={card}>
      <h2 className="mb-2 font-semibold">Rental</h2>
      <p className={`mb-2 text-sm ${r.bankOnFile ? 'text-green-800' : 'text-amber-800'}`}>{r.bankOnFile ? 'Bank details on file ✓' : 'No bank details on file. They are needed for the deposit refund.'}</p>
      {!mode && (
        <div className="grid grid-cols-2 gap-2">
          <button className={btnGhost} onClick={() => setMode('extend')}>Extend</button>
          <button className={btnGhost} onClick={() => setMode('bank')}>{r.bankOnFile ? 'Replace bank details' : 'Add bank details'}</button>
        </div>
      )}
      {mode === 'extend' && (
        <div className="space-y-2">
          <Field label="New end date"><input type="date" min={r.endDate} value={end} onChange={(e) => setEnd(e.target.value)} className={inp} /></Field>
          <div className="flex gap-2"><button className={btnPrimary} disabled={busy || end <= r.endDate} onClick={extend}>Extend rental</button><button className={btnGhost} onClick={() => setMode(null)}>Back</button></div>
        </div>
      )}
      {mode === 'bank' && (
        <form onSubmit={saveBank} className="space-y-2">
          <BankFields value={bank} onChange={setBank} />
          <div className="flex gap-2"><button className={btnPrimary} disabled={busy}>{busy ? 'Saving…' : 'Save bank details'}</button><button type="button" className={btnGhost} onClick={() => setMode(null)}>Back</button></div>
        </form>
      )}
      <div className="mt-2"><ErrorBox msg={err} /></div>
    </section>
  );
}

function ServiceDone({ id, onSaved }: { id: string; onSaved: () => void }) {
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true); setErr(null);
    const { error } = await api.POST('/api/sales/{id}/service-done', { params: { path: { id } }, body: {} });
    setBusy(false);
    if (error) setErr(errMsg(error)); else onSaved();
  }
  return (
    <section className={card}>
      <h2 className="mb-2 font-semibold">Service</h2>
      <ConfirmButton ask="Service done today? The next one moves 6 months on." busy={busy} onConfirm={save}>Service done</ConfirmButton>
      <div className="mt-2"><ErrorBox msg={err} /></div>
    </section>
  );
}

function MarkDone({ id, onSaved }: { id: string; onSaved: () => void }) {
  const [date, setDate] = useState(today());
  const [err, setErr] = useState<string | null>(null);
  async function save() {
    const { error } = await api.PATCH('/api/sleep-studies/{id}', { params: { path: { id } }, body: { doneOn: date } });
    if (error) return setErr(errMsg(error));
    onSaved();
  }
  return (
    <section className={card}>
      <h2 className="mb-2 font-semibold">Sleep study</h2>
      <Field label="Done on"><input type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} className={inp} /></Field>
      <ErrorBox msg={err} />
      <button className={`${btnPrimary} mt-2 w-full`} onClick={save}>Mark done</button>
    </section>
  );
}
