import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { Badge, BranchSelect, btnGhost, btnPrimary, Call, card, Empty, ErrorBox, Field, inp, Loading, Tabs } from '../components/ui';
import { addDays, errMsg, fmtDate, today } from '../lib/format';
import type { Branch, Task } from '../lib/types';
import { useLoad } from '../lib/useLoad';
import { openWhatsApp } from '../lib/whatsapp';

type Bucket = 'overdue' | 'today' | 'upcoming' | 'all';
const TABS: [Bucket, string][] = [['overdue', 'Overdue'], ['today', 'Today'], ['upcoming', 'This week'], ['all', 'All']];

function recordLink(t: Task) {
  if (t.leadId) return { to: `/leads/${t.leadId}`, text: 'Open lead' };
  const seg = { rental: 'rentals', sale: 'sales', sleep_study: 'sleep-studies' }[t.subjectType];
  return seg ? { to: `/customers/${seg}/${t.subjectId}`, text: 'Open customer' } : null;
}

export function Tasks() {
  const { user } = useAuth();
  const [bucket, setBucket] = useState<Bucket>('today');
  const [branch, setBranch] = useState('');
  const [mine, setMine] = useState(false);
  const { data, error, loading, reload } = useLoad(
    () => api.GET('/api/tasks', { params: { query: { bucket, mine: mine ? 'true' : 'false', branch: (branch || undefined) as Branch | undefined } } }),
    [bucket, branch, mine],
  );
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-semibold">My Tasks</h1>
      <Tabs tabs={TABS} value={bucket} onChange={setBucket} />
      <div className="flex flex-wrap items-center gap-3">
        <BranchSelect value={branch} onChange={setBranch} />
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} className="size-5" /> Only tasks assigned to me
        </label>
      </div>
      <ErrorBox msg={error} />
      {loading ? <Loading /> : !data?.items.length ? <Empty>No tasks here. Nice work.</Empty> : (
        <ul className="space-y-3">
          {data.items.map((t) => <TaskCard key={t.id} t={t} canAct={!!user?.permissions.includes('tasks:write')} onChange={reload} />)}
        </ul>
      )}
    </div>
  );
}

function TaskCard({ t, canAct, onChange }: { t: Task; canAct: boolean; onChange: () => void }) {
  const [mode, setMode] = useState<'done' | 'snooze' | 'cancel' | null>(null);
  const [text, setText] = useState('');
  const [until, setUntil] = useState(addDays(today(), 1));
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const overdue = t.effectiveDue < today();
  const link = recordLink(t);

  async function submit() {
    setBusy(true);
    setErr(null);
    const params = { params: { path: { id: t.id } } };
    const r =
      mode === 'done' ? await api.POST('/api/tasks/{id}/done', { ...params, body: { note: text.trim() || undefined } })
      : mode === 'snooze' ? await api.POST('/api/tasks/{id}/snooze', { ...params, body: { until } })
      : await api.POST('/api/tasks/{id}/cancel', { ...params, body: { reason: text.trim() } });
    setBusy(false);
    if (r.error) return setErr(errMsg(r.error));
    onChange();
  }

  async function whatsapp() {
    setErr(await openWhatsApp(t.templateCode!, t.subjectType, t.subjectId));
  }

  return (
    <li className={`${card} ${overdue ? 'border-red-300' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-medium">{t.title}</p>
          <p className="text-sm text-slate-600">{t.name ?? 'No name'}{t.phone && <> · <Call phone={t.phone} /></>}</p>
        </div>
        <Badge tone={overdue ? 'red' : 'blue'}>{overdue ? 'Overdue' : 'Open'}</Badge>
      </div>
      <p className="mt-1 text-sm text-slate-600">
        Due {fmtDate(t.effectiveDue)}{t.effectiveDue !== t.dueOn && ` (snoozed from ${fmtDate(t.dueOn)})`} · {t.assignedToName ?? 'Unassigned'}
      </p>
      {t.note && <p className="mt-1 text-sm italic text-slate-600">{t.note}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {link && <Link to={link.to} className={btnGhost}>{link.text}</Link>}
        {t.templateCode && <button onClick={whatsapp} className={btnGhost}>WhatsApp</button>}
        {t.phone && <a href={`tel:${t.phone}`} className={btnGhost}>Call</a>}
      </div>
      {canAct && !mode && (
        <div className="mt-2 grid grid-cols-3 gap-2">
          <button className={btnPrimary} onClick={() => setMode('done')}>Done</button>
          <button className={btnGhost} onClick={() => setMode('snooze')}>Snooze</button>
          <button className={btnGhost} onClick={() => setMode('cancel')}>Cancel</button>
        </div>
      )}
      {mode && (
        <div className="mt-3 space-y-2 rounded-lg bg-slate-50 p-3">
          {mode === 'snooze' ? (
            <Field label="Snooze until"><input type="date" min={addDays(today(), 1)} value={until} onChange={(e) => setUntil(e.target.value)} className={inp} /></Field>
          ) : (
            <Field label={mode === 'done' ? 'Note (optional)' : 'Why is this cancelled? (required)'}>
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} className={inp} />
            </Field>
          )}
          <ErrorBox msg={err} />
          <div className="flex gap-2">
            <button className={btnPrimary} disabled={busy || (mode === 'cancel' && !text.trim()) || (mode === 'snooze' && until <= today())} onClick={submit}>
              {mode === 'done' ? 'Mark done' : mode === 'snooze' ? 'Snooze' : 'Cancel task'}
            </button>
            <button className={btnGhost} onClick={() => { setMode(null); setErr(null); }}>Back</button>
          </div>
        </div>
      )}
      {!mode && <ErrorBox msg={err} />}
    </li>
  );
}
