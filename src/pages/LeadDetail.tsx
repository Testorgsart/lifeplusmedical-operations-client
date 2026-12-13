import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { Badge, btnGhost, btnPrimary, Call, card, Empty, ErrorBox, Field, inp, Loading } from '../components/ui';
import { errMsg, fmtDate, fmtDateTime, fromLocalInput, inr, label, toLocalInput, waLink } from '../lib/format';
import type { Lead } from '../lib/types';
import { useLoad } from '../lib/useLoad';
import { STATUSES } from './Leads';

type Status = (typeof STATUSES)[number];
const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className={card}><h2 className="mb-2 font-semibold">{title}</h2>{children}</section>
);

export function LeadDetail() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const can = (p: string) => !!user?.permissions.includes(p);
  const { data: l, error, loading, reload } = useLoad(() => api.GET('/api/leads/{id}', { params: { path: { id } } }), [id]);
  if (loading && !l) return <Loading />;
  if (!l) return <ErrorBox msg={error} />;
  const converted = l.status === 'converted';
  return (
    <div className="space-y-3">
      <Link to="/leads" className="text-sm text-brand-600">← All leads</Link>
      <div className={card}>
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-xl font-semibold">{l.name}</h1>
          <Badge>{l.status}</Badge>
        </div>
        <p className="text-sm text-stone-600">
          {label(l.type)} · {l.source === 'doctor' && l.sourceDoctorName ? l.sourceDoctorName : label(l.source)} · {label(l.branch)} · {l.area ?? 'No area'}
        </p>
        <p className="text-sm text-stone-600">Created {fmtDate(l.createdAt)}{l.device && ` · ${l.device}`}</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <a href={`tel:${l.phone}`} className={btnPrimary}>Call {l.phone}</a>
          <a href={waLink(l.phone)} target="_blank" rel="noreferrer" className={btnGhost}>WhatsApp</a>
        </div>
        {can('leads:write') && !converted && <Link to={`/leads/${l.id}/convert`} className={`${btnPrimary} mt-2 w-full bg-green-700`}>Convert lead</Link>}
        {converted && <p className="mt-2 text-sm text-green-800">Converted on {fmtDate(l.convertedAt)}. Find them under Customers.</p>}
      </div>
      {!converted && can('leads:write') && <StatusBox key={`${l.status}${l.nextFollowUpOn}`} l={l} onSaved={reload} />}
      <FollowUpAssignee key={`${l.nextFollowUpOn}${l.assignedTo}`} l={l} onSaved={reload} canWrite={can('leads:write') && !converted} canAssign={can('leads:assign') && !converted} myId={user!.id} />
      {can('leads:write') && !converted && <DetailsForm l={l} onSaved={reload} />}
      {l.type === 'sale' && !converted && can('leads:write') && <QuotationBox l={l} onSaved={reload} />}
      <Section title="Open tasks">
        {l.tasks.filter((t) => t.status !== 'done' && t.status !== 'cancelled').length === 0 ? <Empty>No open tasks.</Empty> : (
          <ul className="space-y-1 text-sm">
            {l.tasks.filter((t) => t.status !== 'done' && t.status !== 'cancelled').map((t) => (
              <li key={t.id} className="flex justify-between gap-2"><span>{t.title}</span><span className="text-stone-600">{fmtDate(t.dueOn)}</span></li>
            ))}
          </ul>
        )}
      </Section>
      <Timeline l={l} onSaved={reload} canWrite={can('leads:write')} />
    </div>
  );
}

function StatusBox({ l, onSaved }: { l: Lead; onSaved: () => void }) {
  const [status, setStatus] = useState<Status>(l.status as Status);
  const [date, setDate] = useState(l.nextFollowUpOn ?? '');
  const [reason, setReason] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const needReason = status === 'not_interested' || status === 'lost';
  const changed = status !== l.status;
  const blocked = (status === 'follow_up' && !date) || (needReason && changed && !reason.trim());

  async function save() {
    setErr(null);
    const { error } = await api.PATCH('/api/leads/{id}', { params: { path: { id: l.id } }, body: { status, ...(status === 'follow_up' ? { nextFollowUpOn: date } : {}) } });
    if (error) return setErr(errMsg(error));
    if (needReason && changed) {
      const r = await api.POST('/api/leads/{id}/events', { params: { path: { id: l.id } }, body: { type: 'note', body: `Reason (${label(status)}): ${reason.trim()}` } });
      if (r.error) return setErr(errMsg(r.error));
    }
    setReason('');
    onSaved();
  }
  return (
    <Section title="Status">
      <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as Status)} className={inp + ' mt-0'}>
        {STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
      </select>
      {status === 'follow_up' && <div className="mt-2"><Field label="Follow-up date (required)"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inp} /></Field></div>}
      {needReason && changed && <div className="mt-2"><Field label="Reason (required)"><textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className={inp} /></Field></div>}
      <ErrorBox msg={err} />
      {(changed || (status === 'follow_up' && date !== l.nextFollowUpOn)) && <button className={`${btnPrimary} mt-2 w-full`} disabled={blocked} onClick={save}>Save status</button>}
      <p className="mt-2 text-xs text-stone-500">To mark a lead as converted, use the Convert lead button.</p>
    </Section>
  );
}

function FollowUpAssignee({ l, onSaved, canWrite, canAssign, myId }: { l: Lead; onSaved: () => void; canWrite: boolean; canAssign: boolean; myId: string }) {
  const [date, setDate] = useState(l.nextFollowUpOn ?? '');
  const [err, setErr] = useState<string | null>(null);
  async function patch(body: { nextFollowUpOn?: string | null; assignedTo?: string | null }) {
    setErr(null);
    const { error } = await api.PATCH('/api/leads/{id}', { params: { path: { id: l.id } }, body });
    if (error) return setErr(errMsg(error));
    onSaved();
  }
  return (
    <Section title="Follow-up and owner">
      <Field label="Next follow-up">
        <input type="date" value={date} disabled={!canWrite} onChange={(e) => setDate(e.target.value)} className={inp} />
      </Field>
      {canWrite && date !== (l.nextFollowUpOn ?? '') && (
        <button className={`${btnPrimary} mt-2 w-full`} onClick={() => patch({ nextFollowUpOn: date || null })}>{date ? 'Save follow-up date' : 'Clear follow-up date'}</button>
      )}
      <p className="mt-3 text-sm">Assigned to: <b>{l.assignedToName ?? 'Nobody'}</b></p>
      {canAssign && (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button className={btnGhost} disabled={l.assignedTo === myId} onClick={() => patch({ assignedTo: myId })}>Assign to me</button>
          <button className={btnGhost} disabled={!l.assignedTo} onClick={() => patch({ assignedTo: null })}>Unassign</button>
        </div>
      )}
      <ErrorBox msg={err} />
    </Section>
  );
}

// Branch-head details: which fields appear depends on the lead type (PLAN.md screen 3).
function DetailsForm({ l, onSaved }: { l: Lead; onSaved: () => void }) {
  const d = l.details;
  const [v, setV] = useState({
    preciseLocation: d?.preciseLocation ?? '', machineDescription: d?.machineDescription ?? '',
    price: d?.price?.toString() ?? '', rentalPrice: d?.rentalPrice?.toString() ?? '', deposit: d?.deposit?.toString() ?? '', scheduleAt: toLocalInput(d?.scheduleAt),
  });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (l.type === 'technical_service') return <Section title="Branch-head details"><p className="text-sm text-stone-600">Technical service is handled in the Service interface.</p></Section>;
  const t = l.type;
  const num = (s: string) => (s === '' ? undefined : Number(s));
  const text = (k: 'preciseLocation' | 'machineDescription', l: string) => (
    <Field label={l}><input value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} className={inp} /></Field>
  );
  const money = (k: 'price' | 'rentalPrice' | 'deposit', l: string) => (
    <Field label={l}><input type="number" inputMode="numeric" min={0} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} className={inp} /></Field>
  );
  async function save() {
    const { error } = await api.PUT('/api/leads/{id}/details', { params: { path: { id: l.id } }, body: {
      preciseLocation: v.preciseLocation || undefined,
      machineDescription: t !== 'sleep_study' ? v.machineDescription || undefined : undefined,
      price: t !== 'rental' ? num(v.price) : undefined,
      rentalPrice: t === 'rental' ? num(v.rentalPrice) : undefined,
      deposit: t === 'rental' ? num(v.deposit) : undefined,
      scheduleAt: fromLocalInput(v.scheduleAt),
    } });
    setMsg(error ? { ok: false, text: errMsg(error) } : { ok: true, text: 'Saved.' });
    if (!error) onSaved();
  }
  return (
    <Section title="Branch-head details">
      <div className="space-y-2">
        {text('preciseLocation', 'Precise location')}
        {t !== 'sleep_study' && text('machineDescription', 'Machine description')}
        {t === 'rental' ? <>{money('rentalPrice', 'Monthly rent (₹)')}{money('deposit', 'Deposit (₹)')}</> : money('price', t === 'sale' ? 'Sale price (₹)' : 'Price (₹)')}
        <Field label={t === 'sleep_study' ? 'Appointment date and time' : 'Schedule date and time'}>
          <input type="datetime-local" value={v.scheduleAt} onChange={(e) => setV({ ...v, scheduleAt: e.target.value })} className={inp} />
        </Field>
        {msg && (msg.ok ? <p className="text-sm text-green-800">{msg.text}</p> : <ErrorBox msg={msg.text} />)}
        <button className={`${btnPrimary} w-full`} onClick={save}>Save details</button>
      </div>
    </Section>
  );
}

function Timeline({ l, onSaved, canWrite }: { l: Lead; onSaved: () => void; canWrite: boolean }) {
  const [type, setType] = useState<'note' | 'call' | null>(null);
  const [body, setBody] = useState('');
  const [err, setErr] = useState<string | null>(null);
  async function add() {
    const { error } = await api.POST('/api/leads/{id}/events', { params: { path: { id: l.id } }, body: { type: type!, body: body.trim() } });
    if (error) return setErr(errMsg(error));
    setType(null); setBody(''); setErr(null);
    onSaved();
  }
  const events = [...l.events].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <Section title="Timeline">
      {canWrite && !type && (
        <div className="mb-3 grid grid-cols-2 gap-2">
          <button className={btnGhost} onClick={() => setType('note')}>Add note</button>
          <button className={btnGhost} onClick={() => setType('call')}>Log call</button>
        </div>
      )}
      {type && (
        <div className="mb-3 space-y-2">
          <Field label={type === 'note' ? 'Note' : 'What was said on the call?'}><textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} className={inp} /></Field>
          <ErrorBox msg={err} />
          <div className="flex gap-2">
            <button className={btnPrimary} disabled={!body.trim()} onClick={add}>{type === 'note' ? 'Save note' : 'Save call'}</button>
            <button className={btnGhost} onClick={() => setType(null)}>Cancel</button>
          </div>
        </div>
      )}
      {events.length === 0 ? <Empty>Nothing yet.</Empty> : (
        <ul className="space-y-3">
          {events.map((e) => (
            <li key={e.id} className="border-l-2 border-stone-300 pl-3 text-sm">
              <p className="text-xs text-stone-500">{label(e.type)} · {fmtDateTime(e.at)}{e.byName && ` · ${e.byName}`}</p>
              <p className="whitespace-pre-wrap">{e.body}</p>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

// Sale leads only: send the quoted price on WhatsApp, or print it. Uses the saved branch-head details.
function QuotationBox({ l, onSaved }: { l: Lead; onSaved: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const product = l.details?.machineDescription;
  const price = l.details?.price;
  const ready = !!product && price != null;
  async function send() {
    setBusy(true); setErr(null);
    const w = window.open('', '_blank'); // opened synchronously so mobile browsers do not block it
    const { data, error } = await api.POST('/api/messages/prepare', { body: { template: 'quotation', subjectType: 'lead', subjectId: l.id } });
    if (!data) { w?.close(); setBusy(false); return setErr(errMsg(error)); }
    // Record "quoted" before leaving this page (if the browser blocked the new tab, this page navigates to WhatsApp instead).
    const id = { params: { path: { id: l.id } } };
    const r1 = l.status === 'quoted' ? undefined : await api.PATCH('/api/leads/{id}', { ...id, body: { status: 'quoted' } });
    const r2 = await api.POST('/api/leads/{id}/events', { ...id, body: { type: 'note', body: `Quotation sent: ${inr(price)}` } });
    setBusy(false);
    if (r1?.error || r2.error) setErr(errMsg(r1?.error ?? r2.error));
    onSaved();
    if (w) w.location.href = data.url; else window.location.href = data.url;
  }
  return (
    <Section title="Quotation">
      {ready ? (
        <p className="text-sm">{product} · <b>{inr(price)}</b></p>
      ) : (
        <p className="text-sm text-stone-600">Fill in the machine description and sale price in Branch-head details first, then save.</p>
      )}
      <ErrorBox msg={err} />
      {ready && (
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button className={btnPrimary} disabled={busy} onClick={send}>{busy ? 'Opening…' : 'Send on WhatsApp'}</button>
          <Link to={`/leads/${l.id}/quotation`} className={btnGhost}>Print / save as PDF</Link>
        </div>
      )}
    </Section>
  );
}
