import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Badge, btnGhost, btnPrimary, ErrorBox, Field, inp, Loading, ModeButtons, card } from '../components/ui';
import { api } from '../api/client';
import { errMsg, fmtDate, label, today } from '../lib/format';
import { addTenure, fetchRec, fetchRecs, isRecType, REC_TABS, summary, type Rec, type RecType } from '../lib/records';
import { useDebounced, useLoad } from '../lib/useLoad';

const KINDS = { rentals: ['rent', 'deposit', 'accessories'], sales: ['sale'], 'sleep-studies': ['sleep_study'] } as const;

export function RecordPayment() {
  const [sp] = useSearchParams();
  const t = sp.get('type') ?? undefined;
  const id = sp.get('id');
  const { data: preset, loading } = useLoad(() => (isRecType(t) && id ? fetchRec(t, id) : Promise.resolve({ data: undefined, error: undefined })), [t, id]);
  const [picked, setPicked] = useState<Rec | null>(null);
  if (loading) return <Loading />;
  const rec = picked ?? preset ?? null;
  return (
    <div className="mx-auto max-w-lg space-y-4">
      <h1 className="text-xl font-semibold">Record payment</h1>
      {rec ? <PaymentForm rec={rec} onChange={preset ? undefined : () => setPicked(null)} /> : <Picker onPick={setPicked} />}
    </div>
  );
}

function Picker({ onPick }: { onPick: (r: Rec) => void }) {
  const [t, setT] = useState<RecType>('rentals');
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const { data, loading, error } = useLoad(() => (dq.length >= 2 ? fetchRecs(t, { q: dq, page: 1, size: 10 }) : Promise.resolve({ data: undefined, error: undefined })), [t, dq]);
  return (
    <div className="space-y-3">
      <p className="text-sm text-stone-600">Who is paying? Choose the record, then search by name or phone.</p>
      <div className="grid grid-cols-3 gap-2">
        {REC_TABS.map(([k, l]) => <button key={k} type="button" aria-pressed={t === k} onClick={() => setT(k)} className={`min-h-12 rounded-xl border-2 text-sm font-semibold ${t === k ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-stone-300 bg-white'}`}>{l}</button>)}
      </div>
      <input type="search" autoFocus placeholder="Type a name or phone" value={q} onChange={(e) => setQ(e.target.value)} className={inp + ' mt-0'} />
      <ErrorBox msg={error ? errMsg(error) : null} />
      {loading && dq.length >= 2 && <Loading />}
      <ul className="space-y-2">
        {data?.items.map((r) => {
          const s = summary(r);
          return (
            <li key={r.d.id}>
              <button type="button" onClick={() => onPick(r)} className={`${card} min-h-14 w-full text-left`}>
                <b>{s.name}</b> <span className="text-sm text-stone-600">{s.phone}</span>
                <span className="block text-sm text-stone-600">{s.line}</span>
              </button>
            </li>
          );
        })}
        {data && !data.items.length && <p className="text-sm text-stone-500">No {label(t).toLowerCase()} found.</p>}
      </ul>
    </div>
  );
}

function PaymentForm({ rec, onChange }: { rec: Rec; onChange?: () => void }) {
  const nav = useNavigate();
  const kinds = KINDS[rec.t];
  const s = summary(rec);
  const [kind, setKind] = useState<(typeof kinds)[number]>(kinds[0]);
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState<'cash' | 'upi' | 'transfer' | 'challan' | 'cheque' | 'other'>('cash');
  const [utr, setUtr] = useState('');
  const [challan, setChallan] = useState('');
  const rental = rec.t === 'rentals' ? rec.d : null;
  const [period, setPeriod] = useState(rental?.nextPaymentDue ?? today());
  const [date, setDate] = useState(today());
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const needUtr = mode === 'upi' || mode === 'transfer';

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const { data, error } = await api.POST('/api/payments', { body: {
      kind, amount: Number(amount), mode, subjectId: rec.d.id, receivedOn: date,
      utr: needUtr ? utr.trim() : undefined,
      challanRef: mode === 'challan' ? challan.trim() || undefined : undefined,
      period: kind === 'rent' ? period : undefined,
    } });
    setBusy(false);
    if (data) nav(`/payments/${data.id}`, { state: { fresh: true } });
    else setErr(errMsg(error));
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className={card}>
        <div className="flex items-start justify-between"><p className="font-semibold">{s.name}</p><Badge tone="blue">{label(rec.t === 'sleep-studies' ? 'sleep study' : rec.t.slice(0, -1))}</Badge></div>
        <p className="text-sm text-stone-600">{s.phone} · {s.line}</p>
        {onChange ? <button type="button" onClick={onChange} className="mt-1 text-sm text-brand-600 underline">Choose someone else</button>
          : <Link to={`/customers/${rec.t}/${rec.d.id}`} className="mt-1 inline-block text-sm text-brand-600 underline">Back to customer</Link>}
      </div>
      {kinds.length > 1 && (
        <div className="grid grid-cols-2 gap-2">
          {kinds.map((k) => <button type="button" key={k} aria-pressed={kind === k} onClick={() => { setKind(k); if (k === 'accessories' && rental) setAmount(String(rental.accessories.reduce((a, x) => a + x.amount, 0) || '')); }} className={`min-h-12 rounded-xl border-2 font-semibold ${kind === k ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-stone-300 bg-white'}`}>{label(k)}</button>)}
        </div>
      )}
      {kind === 'rent' && rental && (
        <Field label="This payment covers the tenure starting" hint={period ? `Covers until ${fmtDate(addTenure(period, rental.tenure))} (${label(rental.tenure)}); the next payment is due then.` : undefined}>
          <input type="date" required value={period} onChange={(e) => setPeriod(e.target.value)} className={inp} />
        </Field>
      )}
      <Field label="Amount (₹, whole rupees)"><input type="number" required min={1} step={1} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${inp} text-xl`} /></Field>
      <div>
        <p className="mb-1 text-sm font-medium text-stone-700">Paid by</p>
        <ModeButtons value={mode} onChange={setMode} />
      </div>
      {needUtr && <Field label={mode === 'upi' ? 'UPI transaction ID (UTR), required' : 'Bank reference (UTR), required'}><input required minLength={6} maxLength={40} value={utr} onChange={(e) => setUtr(e.target.value)} className={inp} /></Field>}
      {mode === 'challan' && <Field label="Challan reference"><input maxLength={60} value={challan} onChange={(e) => setChallan(e.target.value)} className={inp} /></Field>}
      <Field label="Received on"><input type="date" required max={today()} value={date} onChange={(e) => setDate(e.target.value)} className={inp} /></Field>
      <ErrorBox msg={err} />
      <button disabled={busy || !amount} className={`${btnPrimary} w-full text-base`}>{busy ? 'Saving…' : 'Record payment'}</button>
      <Link to="/payments" className={`${btnGhost} w-full`}>Cancel</Link>
    </form>
  );
}
