import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { Badge, btnGhost, btnPrimary, card, Empty, ErrorBox, Field, inp, Loading } from '../components/ui';
import { errMsg, fmtDate, inr, label, monthLabel, today, waLink } from '../lib/format';
import { fetchRec, isRecType, SUBJECT, summary, type Rec } from '../lib/records';
import { useLoad } from '../lib/useLoad';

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
  return (
    <div className="space-y-3">
      <Link to="/customers" className="text-sm text-blue-700">← All customers</Link>
      <div className={card}>
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-xl font-semibold">{s.name}</h1>
          {s.badge && <Badge tone={s.badge[1] || undefined}>{s.badge[0]}</Badge>}
        </div>
        <p className="text-sm text-slate-600">{label(SUBJECT[t])} · {label(rec.d.branch)}{rec.d.doctorName && ` · Dr ${rec.d.doctorName}`}</p>
        <p className="mt-1 text-sm text-slate-600">{s.line}</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <a href={`tel:${s.phone}`} className={btnPrimary}>Call {s.phone}</a>
          <a href={waLink(s.phone)} target="_blank" rel="noreferrer" className={btnGhost}>WhatsApp</a>
        </div>
        {rec.d.leadId && can('leads:read') && <Link to={`/leads/${rec.d.leadId}`} className="mt-2 inline-block text-sm text-blue-700">Open the original lead</Link>}
      </div>
      {can('customers:write') && rec.t === 'rentals' && <RentalActions rec={rec} onSaved={reload} />}
      {can('customers:write') && rec.t === 'sleep-studies' && !rec.d.doneOn && <MarkDone id={rec.d.id} onSaved={reload} />}
      {can('refunds:request') && rec.t === 'rentals' && rec.d.status === 'ended' && (
        <Link to="/refunds/new" state={{ q: s.phone, subjectId: rec.d.id }} className={`${btnPrimary} w-full`}>Start refund</Link>
      )}
      <section className={card}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-semibold">Payments</h2>
          {can('payments:write') && <Link to={`/payments/new?type=${t}&id=${id}`} className={btnPrimary}>Record payment</Link>}
        </div>
        {pays.error && <ErrorBox msg={pays.error} />}
        {!pays.data?.items.length ? <Empty>No payments yet.</Empty> : (
          <ul className="divide-y text-sm">
            {pays.data.items.map((p) => (
              <li key={p.id}>
                <Link to={`/payments/${p.id}`} className="flex min-h-11 items-center justify-between gap-2">
                  <span>{label(p.kind)}{p.period && ` · ${monthLabel(p.period)}`} · {label(p.mode)}<br /><span className="text-xs text-slate-500">{p.receiptNo} · {fmtDate(p.receivedOn)}</span></span>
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

function RentalActions({ rec, onSaved }: { rec: Extract<Rec, { t: 'rentals' }>; onSaved: () => void }) {
  const r = rec.d;
  const [mode, setMode] = useState<'extend' | 'end' | null>(null);
  const [end, setEnd] = useState(r.endDate);
  const [err, setErr] = useState<string | null>(null);
  if (r.status === 'ended') return null;
  async function patch(body: { endDate?: string; status?: 'ended' }) {
    const { error } = await api.PATCH('/api/rentals/{id}', { params: { path: { id: r.id } }, body });
    if (error) return setErr(errMsg(error));
    setMode(null);
    onSaved();
  }
  return (
    <section className={card}>
      <h2 className="mb-2 font-semibold">Rental</h2>
      {!mode && (
        <div className="grid grid-cols-2 gap-2">
          <button className={btnGhost} onClick={() => setMode('extend')}>Extend</button>
          <button className={btnGhost} onClick={() => setMode('end')}>End rental</button>
        </div>
      )}
      {mode === 'extend' && (
        <div className="space-y-2">
          <Field label="New end date"><input type="date" min={r.endDate} value={end} onChange={(e) => setEnd(e.target.value)} className={inp} /></Field>
          <div className="flex gap-2"><button className={btnPrimary} disabled={end <= r.endDate} onClick={() => patch({ endDate: end })}>Extend rental</button><button className={btnGhost} onClick={() => setMode(null)}>Back</button></div>
        </div>
      )}
      {mode === 'end' && (
        <div className="space-y-2">
          <p className="text-sm">End this rental today? The machine is treated as returned and you can then start a refund.</p>
          <div className="flex gap-2"><button className={btnPrimary} onClick={() => patch({ status: 'ended' })}>Yes, end rental</button><button className={btnGhost} onClick={() => setMode(null)}>Back</button></div>
        </div>
      )}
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
