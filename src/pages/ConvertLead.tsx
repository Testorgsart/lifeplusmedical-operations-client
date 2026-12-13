import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { PickDocs, uploadPending } from '../components/Documents';
import { btnPrimary, ErrorBox, Field, inp, Loading } from '../components/ui';
import { addDays, errMsg, fmtDate, fromLocalInput, inr, label, toLocalInput, today } from '../lib/format';
import { useLoad } from '../lib/useLoad';

type Kind = 'rental' | 'sale' | 'sleep_study';
type Tenure = '15_days' | '1_month';
const KINDS: [Kind, string][] = [['rental', 'Rental'], ['sleep_study', 'Sleep study'], ['sale', 'Sale']];
const PATH = { rental: 'rentals', sale: 'sales', sleep_study: 'sleep-studies' };

// Same rule as the server: 15 days, or the same day next month (clamped to the month end). The server computes the real end date.
function tenureEnd(start: string, t: Tenure) {
  if (!start) return '';
  if (t === '15_days') return addDays(start, 15);
  const [y, m, d] = start.split('-').map(Number);
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d, last))).toISOString().slice(0, 10);
}

const bankKeys = ['accountName', 'accountNumber', 'ifsc', 'bankName'] as const;

export function ConvertLead() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const canUpload = !!user?.permissions.includes('documents:upload');
  const { data: lead, error, loading } = useLoad(() => api.GET('/api/leads/{id}', { params: { path: { id } } }), [id]);
  const [kind, setKind] = useState<Kind | null>(null);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [tenure, setTenure] = useState<Tenure>('1_month');
  const [bank, setBank] = useState({ accountName: '', accountNumber: '', ifsc: '', bankName: '' });
  const [extras, setExtras] = useState<{ name: string; amount: string }[]>([]); // accessory charges, e.g. Leakport 1000
  const [files, setFiles] = useState<Record<string, File | undefined>>({});
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<{ to: string; labels: string[] } | null>(null);
  if (loading && !lead) return <Loading />;
  if (!lead) return <ErrorBox msg={error} />;
  if (lead.status === 'converted') return <p className="py-8 text-center text-sm text-stone-600">This lead is already converted. <Link to="/leads" className="text-brand-600 underline">Back to leads</Link></p>;

  // Prefill from the branch-head details saved on the lead; anything typed wins.
  const d = lead.details;
  const defaults: Record<string, string> = {
    name: lead.name, phone: lead.phone, startDate: today(), soldOn: today(),
    machine: d?.machineDescription ?? lead.device ?? '', monthlyRent: d?.rentalPrice?.toString() ?? '', deposit: d?.deposit?.toString() ?? '0',
    machinePrice: d?.price?.toString() ?? '', price: d?.price?.toString() ?? '', scheduledAt: toLocalInput(d?.scheduleAt), equipment: '',
  };
  const v = { ...defaults, ...typed };
  const k = kind ?? (lead.type === 'technical_service' ? null : lead.type);
  const set = (key: string) => (e: { target: { value: string } }) => setTyped({ ...typed, [key]: e.target.value });
  const f = (key: string, l: string, o: { type?: string; req?: boolean; hint?: string } = {}) => (
    <Field label={l + (o.req ? '' : ' (optional)')} hint={o.hint}>
      <input type={o.type ?? 'text'} required={o.req} inputMode={o.type === 'number' ? 'numeric' : undefined} min={o.type === 'number' ? 0 : undefined} step={o.type === 'number' ? 1 : undefined} value={v[key] ?? ''} onChange={set(key)} className={inp} />
    </Field>
  );
  const deposit = Number(v.deposit || 0);
  const needBank = k === 'rental' && deposit > 0;
  const extrasTotal = extras.reduce((a, x) => a + (Number(x.amount) || 0), 0);
  const setExtra = (i: number, patch: Partial<{ name: string; amount: string }>) => setExtras(extras.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!k || busy) return;
    setErr(null);
    const n = (s?: string) => (s ? Number(s) : undefined);
    const who = { name: v.name.trim() || undefined, phone: v.phone.trim() || undefined, remarks: v.remarks?.trim() || undefined };
    let body;
    if (k === 'rental') {
      const b = { accountName: bank.accountName.trim(), accountNumber: bank.accountNumber.trim(), ifsc: bank.ifsc.trim().toUpperCase(), bankName: bank.bankName.trim() };
      if (needBank) {
        if (bankKeys.some((x) => !b[x])) return setErr('Fill in all the bank details. They are needed to refund the deposit.');
        if (!/^\d{6,20}$/.test(b.accountNumber)) return setErr('Account number: digits only, 6 to 20 digits.');
        if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(b.ifsc)) return setErr('Check the IFSC code (for example HDFC0001234).');
      }
      const accessories = extras.filter((x) => x.name.trim()).map((x) => ({ name: x.name.trim(), amount: Number(x.amount) || 0 }));
      body = { ...who, type: k, accessories, startDate: v.startDate, tenure, monthlyRent: n(v.monthlyRent)!, deposit, machine: v.machine.trim() || undefined, serialNo: v.serialNo?.trim() || undefined, bank: needBank ? b : undefined } as const;
    } else if (k === 'sale') {
      body = { ...who, type: k, soldOn: v.soldOn, machinePrice: n(v.machinePrice)!, machine: v.machine.trim() || undefined, serialNo: v.serialNo?.trim() || undefined } as const;
    } else {
      body = { ...who, type: k, scheduledAt: fromLocalInput(v.scheduledAt), doneOn: v.doneOn || undefined, price: n(v.price), equipment: v.equipment.trim() || undefined, age: n(v.age), weightKg: n(v.weightKg), height: v.height?.trim() || undefined } as const;
    }
    setBusy(true);
    const { data, error } = await api.POST('/api/leads/{id}/convert', { params: { path: { id } }, body });
    if (!data) { setBusy(false); return setErr(errMsg(error)); }
    // The record exists now. A failed upload must not undo that: say which forms to add later.
    const to = `/customers/${PATH[data.subjectType]}/${data.subjectId}`;
    const labels = canUpload ? await uploadPending(data.subjectType, data.subjectId, files) : [];
    if (labels.length) { setBusy(false); setFailed({ to, labels }); } else nav(to);
  }

  if (failed) {
    return (
      <div className="mx-auto max-w-lg space-y-3">
        <p className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">{lead.name} is converted.</p>
        <ErrorBox msg={`These signed forms could not be uploaded: ${failed.labels.join(', ')}. You can upload them again from the record.`} />
        <Link to={failed.to} className={`${btnPrimary} w-full`}>Open the record</Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-lg space-y-4">
      <Link to={`/leads/${id}`} className="text-sm text-brand-600">← Back to {lead.name}</Link>
      <h1 className="text-xl font-semibold text-ink">Convert lead</h1>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="What did they take?">
        {KINDS.map(([key, l]) => (
          <button type="button" key={key} aria-pressed={k === key} onClick={() => setKind(key)} className={`min-h-14 rounded-xl border-2 text-sm font-semibold ${k === key ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-stone-300 bg-white'}`}>{l}</button>
        ))}
      </div>
      {!k && <p className="text-sm text-stone-600">This is a technical service lead. Choose what the customer took to convert it.</p>}
      {k && (
        <>
          {f('name', 'Patient / customer name', { req: true })}
          {f('phone', 'WhatsApp number', { type: 'tel', req: true })}
          <p className="text-sm text-stone-600">Conversion date: <b>{fmtDate(today())}</b></p>

          {k === 'rental' && (
            <>
              {f('machine', 'Machine')}
              {f('serialNo', 'Serial number')}
              {f('startDate', 'Start date', { type: 'date', req: true })}
              <div>
                <p className="text-sm font-medium text-stone-700">Tenure</p>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  {([['15_days', '15 days'], ['1_month', '1 month']] as const).map(([key, l]) => (
                    <button type="button" key={key} aria-pressed={tenure === key} onClick={() => setTenure(key)} className={`min-h-14 rounded-xl border-2 text-base font-semibold ${tenure === key ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-stone-300 bg-white'}`}>{l}</button>
                  ))}
                </div>
                <p className="mt-2 text-sm text-stone-600">Tenure ends on <b>{fmtDate(tenureEnd(v.startDate, tenure))}</b></p>
              </div>
              {f('monthlyRent', 'Rent amount per tenure (₹)', { type: 'number', req: true })}
              {f('deposit', 'Deposit amount (₹)', { type: 'number', req: true })}
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium text-stone-700">Accessories charged <span className="font-normal text-stone-500">(optional, not refunded)</span></legend>
                {extras.map((x, i) => (
                  <div key={i} className="flex gap-2">
                    <input aria-label="Accessory name" value={x.name} onChange={(e) => setExtra(i, { name: e.target.value })} className={`${inp} mt-0 flex-1`} placeholder="Name" />
                    <input aria-label="Accessory amount" inputMode="numeric" value={x.amount} onChange={(e) => setExtra(i, { amount: e.target.value.replace(/\D/g, '') })} className={`${inp} mt-0 w-28`} placeholder="₹" />
                    <button type="button" aria-label="Remove accessory" onClick={() => setExtras(extras.filter((_, j) => j !== i))} className="min-h-11 px-2 text-stone-500">✕</button>
                  </div>
                ))}
                <div className="flex flex-wrap gap-2">
                  {['Leakport', 'Hospipe'].filter((n) => !extras.some((x) => x.name === n)).map((n) => (
                    <button type="button" key={n} onClick={() => setExtras([...extras, { name: n, amount: '' }])} className="min-h-9 rounded-lg border border-stone-300 bg-white px-3 text-sm">+ {n}</button>
                  ))}
                  <button type="button" onClick={() => setExtras([...extras, { name: '', amount: '' }])} className="min-h-9 rounded-lg border border-stone-300 bg-white px-3 text-sm">+ Other</button>
                </div>
              </fieldset>
              <p className="text-sm text-stone-600">Total to collect now (rent + deposit + accessories): <b>{inr((Number(v.monthlyRent) || 0) + deposit + extrasTotal)}</b></p>
              {needBank && (
                <fieldset className="space-y-3 rounded-lg border border-stone-200 bg-white p-3">
                  <legend className="px-1 text-sm font-medium text-stone-700">Bank details for the deposit refund</legend>
                  <p className="text-xs text-stone-500">Needed to refund the deposit when the machine is returned. Stored encrypted and shown only to authorised staff.</p>
                  <Field label="Account holder name"><input required autoComplete="off" value={bank.accountName} onChange={(e) => setBank({ ...bank, accountName: e.target.value })} className={inp} /></Field>
                  <Field label="Account number"><input required autoComplete="off" inputMode="numeric" value={bank.accountNumber} onChange={(e) => setBank({ ...bank, accountNumber: e.target.value.replace(/\D/g, '') })} className={inp} /></Field>
                  <Field label="IFSC code"><input required autoComplete="off" maxLength={11} value={bank.ifsc} onChange={(e) => setBank({ ...bank, ifsc: e.target.value.toUpperCase() })} className={inp} placeholder="HDFC0001234" /></Field>
                  <Field label="Bank name"><input required autoComplete="off" value={bank.bankName} onChange={(e) => setBank({ ...bank, bankName: e.target.value })} className={inp} /></Field>
                </fieldset>
              )}
            </>
          )}

          {k === 'sleep_study' && (
            <>
              {f('scheduledAt', 'Study date and time', { type: 'datetime-local' })}
              {f('doneOn', 'Already done on', { type: 'date' })}
              {f('equipment', 'Equipment / machine (for example Porti 8)')}
              <div className="grid grid-cols-3 gap-2">
                {f('age', 'Age', { type: 'number' })}
                {f('weightKg', 'Weight (kg)', { type: 'number' })}
                {f('height', 'Height (e.g. 5.2)')}
              </div>
              {f('price', 'Price (₹)', { type: 'number' })}
            </>
          )}

          {k === 'sale' && (
            <>
              {f('machine', 'Product / machine')}
              {f('serialNo', 'Serial number')}
              {f('soldOn', 'Sale date', { type: 'date', req: true })}
              {f('machinePrice', 'Sale amount (₹)', { type: 'number', req: true })}
              <p className="text-xs text-stone-500">A service reminder is created automatically every 6 months after the sale.</p>
            </>
          )}

          <Field label="Remarks (optional)"><textarea rows={2} value={v.remarks ?? ''} onChange={set('remarks')} className={inp} /></Field>
          {canUpload && <PickDocs type={k} files={files} onChange={setFiles} />}
          {lead.sourceDoctorName && <p className="text-xs text-stone-500">Referring doctor ({lead.sourceDoctorName}) is attached automatically.</p>}
          <ErrorBox msg={err} />
          <button disabled={busy} className={`${btnPrimary} w-full`}>{busy ? 'Converting…' : `Convert to ${label(k).toLowerCase()}`}</button>
        </>
      )}
    </form>
  );
}
