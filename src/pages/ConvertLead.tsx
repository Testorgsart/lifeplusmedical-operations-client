import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../api/client';
import { btnPrimary, ErrorBox, Field, inp, Loading } from '../components/ui';
import { errMsg, fromLocalInput, label, toLocalInput, today } from '../lib/format';
import { useLoad } from '../lib/useLoad';

type Kind = 'rental' | 'sale' | 'sleep_study';
const KINDS: [Kind, string][] = [['rental', 'Rental'], ['sale', 'Sale'], ['sleep_study', 'Sleep study']];
const PATH = { rental: 'rentals', sale: 'sales', sleep_study: 'sleep-studies' };

export function ConvertLead() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const { data: lead, error, loading } = useLoad(() => api.GET('/api/leads/{id}', { params: { path: { id } } }), [id]);
  const [kind, setKind] = useState<Kind | null>(null);
  const [typed, setV] = useState<Record<string, string>>({ startDate: today(), soldOn: today() });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (loading) return <Loading />;
  if (!lead) return <ErrorBox msg={error} />;
  // Prefill from the branch-head details saved on the lead; anything typed wins.
  const d = lead.details;
  const defaults: Record<string, string | undefined> = {
    monthlyRent: d?.rentalPrice?.toString(), deposit: d?.deposit?.toString() ?? '0', machinePrice: d?.price?.toString(), price: d?.price?.toString(), scheduledAt: toLocalInput(d?.scheduleAt),
  };
  const v = { ...defaults, ...typed };
  const k: Kind = kind ?? (lead.type === 'technical_service' ? 'rental' : lead.type);
  const f = (key: string, l: string, type = 'text', req = false) => (
    <Field label={l + (req ? '' : ' (optional)')}>
      <input type={type} required={req} inputMode={type === 'number' ? 'numeric' : undefined} min={type === 'number' ? 0 : undefined} value={v[key] ?? ''} onChange={(e) => setV({ ...typed, [key]: e.target.value })} className={inp} />
    </Field>
  );

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const n = (s?: string) => (s ? Number(s) : undefined);
    const body =
      k === 'rental' ? { type: k, startDate: v.startDate!, endDate: v.endDate!, monthlyRent: n(v.monthlyRent)!, deposit: n(v.deposit) }
      : k === 'sale' ? { type: k, soldOn: v.soldOn!, machinePrice: n(v.machinePrice)!, consumables: v.consumables || undefined }
      : { type: k, scheduledAt: fromLocalInput(v.scheduledAt ?? ''), doneOn: v.doneOn || undefined, price: n(v.price) };
    const { data, error } = await api.POST('/api/leads/{id}/convert', { params: { path: { id } }, body });
    setBusy(false);
    if (data) nav(`/customers/${PATH[data.subjectType]}/${data.subjectId}`);
    else setErr(errMsg(error));
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-lg space-y-4">
      <Link to={`/leads/${id}`} className="text-sm text-blue-700">← Back to {lead.name}</Link>
      <h1 className="text-xl font-semibold">Convert lead</h1>
      <p className="text-sm text-slate-600">{lead.name} becomes a customer. What did they take?</p>
      <div className="grid grid-cols-3 gap-2">
        {KINDS.map(([key, l]) => (
          <button type="button" key={key} aria-pressed={k === key} onClick={() => setKind(key)} className={`min-h-14 rounded-xl border-2 text-sm font-semibold ${k === key ? 'border-blue-700 bg-blue-50 text-blue-800' : 'border-slate-300 bg-white'}`}>{l}</button>
        ))}
      </div>
      {k === 'rental' && <>{f('startDate', 'Rental start', 'date', true)}{f('endDate', 'Rental end', 'date', true)}{f('monthlyRent', 'Monthly rent (₹)', 'number', true)}{f('deposit', 'Deposit (₹)', 'number')}</>}
      {k === 'sale' && <>{f('soldOn', 'Sold on', 'date', true)}{f('machinePrice', 'Machine price (₹)', 'number', true)}{f('consumables', 'Consumables')}</>}
      {k === 'sleep_study' && <>{f('scheduledAt', 'Scheduled at', 'datetime-local')}{f('doneOn', 'Done on', 'date')}{f('price', 'Price (₹)', 'number')}</>}
      {lead.sourceDoctorName && <p className="text-xs text-slate-500">Referring doctor ({lead.sourceDoctorName}) is attached automatically.</p>}
      <ErrorBox msg={err} />
      <button disabled={busy} className={`${btnPrimary} w-full`}>{busy ? 'Converting…' : `Convert to ${label(k).toLowerCase()}`}</button>
    </form>
  );
}
