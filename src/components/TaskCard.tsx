// One task, with the actions that fit it. Used on the Dashboard and the Tasks page.
// Rental tenure-ending tasks and sales service reminders get their own outcome buttons; a task never just disappears.
import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../api/client';
import { addDays, errMsg, fmtDate, inr, label, today, waLink } from '../lib/format';
import type { Task } from '../lib/types';
import { openWhatsApp } from '../lib/whatsapp';
import { Badge, btn, btnGhost, btnPrimary, Call, card, ErrorBox, Field, inp } from './ui';

type Outcome = NonNullable<Task['outcome']>;
type Mode = 'done' | 'snooze' | 'cancel' | Outcome;

export const OUTCOME_LABEL: Record<Outcome, string> = {
  follow_up_completed: 'Follow-up completed',
  payment_received: 'Payment received',
  wants_return: 'Wants to return',
  extended: 'Extended',
};
export const RENTAL_RULE = 'RENTAL_END_CHECK';
export const SERVICE_RULE = 'SALE_SERVICE_DUE';

const HINT: Record<Mode, string> = {
  follow_up_completed: 'Marks this follow-up as completed. The rental stays as it is.',
  payment_received: 'This extends the rental by one tenure.',
  extended: 'This extends the rental by one tenure.',
  wants_return: 'Marks this task done and opens the return form.',
  done: 'Marks this task done.',
  snooze: '',
  cancel: '',
};
const BUTTON: Record<Mode, string> = { ...OUTCOME_LABEL, done: 'Mark done', snooze: 'Snooze', cancel: 'Cancel task', wants_return: 'Yes, open return form' };

function recordLink(t: Task) {
  if (t.leadId && t.subjectType === 'lead') return { to: `/leads/${t.leadId}`, text: 'Open lead' };
  const seg = ({ rental: 'rentals', sale: 'sales', sleep_study: 'sleep-studies' } as Record<string, string>)[t.subjectType];
  return seg ? { to: `/customers/${seg}/${t.subjectId}`, text: 'Open customer' } : null;
}

const Item = ({ k, children }: { k: string; children: ReactNode }) => (
  <div><dt className="text-xs text-stone-500">{k}</dt><dd className="text-sm font-medium">{children}</dd></div>
);

export function TaskCard({ t, canAct, onChange }: { t: Task; canAct: boolean; onChange: (notice?: string) => void }) {
  const nav = useNavigate();
  const [mode, setMode] = useState<Mode | null>(null);
  const [text, setText] = useState('');
  const [until, setUntil] = useState(addDays(today(), 1));
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const open = t.status === 'open' || t.status === 'snoozed';
  const overdue = open && t.effectiveDue < today();
  const isRental = t.ruleCode === RENTAL_RULE && !!t.rental;
  const isService = t.ruleCode === SERVICE_RULE;
  const link = recordLink(t);

  const close = () => { setMode(null); setErr(null); setText(''); };

  async function submit() {
    if (!mode) return;
    setBusy(true);
    setErr(null);
    const params = { params: { path: { id: t.id } } };
    const note = text.trim() || undefined;
    const r =
      mode === 'snooze' ? await api.POST('/api/tasks/{id}/snooze', { ...params, body: { until } })
      : mode === 'cancel' ? await api.POST('/api/tasks/{id}/cancel', { ...params, body: { reason: text.trim() } })
      : await api.POST('/api/tasks/{id}/done', { ...params, body: mode === 'done' ? { note } : { note, outcome: mode } });
    setBusy(false);
    if (r.error) return setErr(errMsg(r.error));
    if (mode === 'wants_return') return nav(`/rentals/${t.subjectId}/return`);
    const end = r.data?.rental?.endDate;
    onChange(
      mode === 'payment_received' || mode === 'extended' ? `Rental extended${end ? `. New end date: ${fmtDate(end)}` : ''}.`
      : isService && mode === 'done' ? 'Service marked done. The next service is scheduled 6 months later.'
      : undefined,
    );
  }

  async function whatsapp() {
    setErr(await openWhatsApp(t.templateCode!, t.subjectType, t.subjectId));
  }

  const status = !open ? (t.outcome ? OUTCOME_LABEL[t.outcome] : label(t.status)) : overdue ? 'Overdue' : t.status === 'snoozed' ? 'Snoozed' : 'Open';
  const tone = !open ? 'green' : overdue ? 'red' : 'blue';
  const outcomeBtn = (o: Outcome, label: string, primary = false) => (
    <button className={primary ? btnPrimary : btnGhost} onClick={() => setMode(o)}>{label}</button>
  );

  return (
    <li className={`${card} ${overdue ? 'border-red-300' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium">{t.title}</p>
          <p className="text-sm text-stone-600">{t.name ?? 'No name'}{t.phone && <> · <Call phone={t.phone} /></>}</p>
        </div>
        <Badge tone={tone}>{status}</Badge>
      </div>
      {isRental && t.rental ? (
        <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3">
          <Item k="Machine">{t.rental.machine ?? '—'}</Item>
          <Item k="Rental start">{fmtDate(t.rental.startDate)}</Item>
          <Item k="Rental end">{fmtDate(t.rental.endDate)}</Item>
          <Item k="Rent amount">{inr(t.rental.amount)} / {label(t.rental.tenure).toLowerCase()}</Item>
          <Item k="Due date">{fmtDate(t.effectiveDue)}</Item>
          <Item k="Follow-up status">{status}{t.status === 'snoozed' && ` (from ${fmtDate(t.dueOn)})`}</Item>
        </dl>
      ) : (
        <p className="mt-1 text-sm text-stone-600">
          Due {fmtDate(t.effectiveDue)}{t.effectiveDue !== t.dueOn && ` (snoozed from ${fmtDate(t.dueOn)})`} · {t.assignedToName ?? 'Unassigned'}
        </p>
      )}
      {t.note && <p className="mt-1 text-sm italic text-stone-600">{t.note}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {link && <Link to={link.to} className={btnGhost}>{link.text}</Link>}
        {t.templateCode ? <button onClick={whatsapp} className={btnGhost}>WhatsApp</button>
          : t.phone && <a href={waLink(t.phone)} target="_blank" rel="noreferrer" className={btnGhost}>WhatsApp</a>}
        {t.phone && <a href={`tel:${t.phone}`} className={btnGhost}>Call</a>}
      </div>
      {canAct && open && !mode && (
        <div className="mt-2 space-y-2">
          {isRental ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {outcomeBtn('follow_up_completed', 'Follow-up completed')}
              {outcomeBtn('payment_received', 'Payment received', true)}
              {outcomeBtn('extended', 'Extended rental')}
              {outcomeBtn('wants_return', 'Wants to return machine')}
            </div>
          ) : (
            <button className={`${btnPrimary} w-full`} onClick={() => setMode('done')}>{isService ? 'Service done' : 'Done'}</button>
          )}
          {isService && <p className="text-xs text-stone-500">Closes this reminder and schedules the next service 6 months later.</p>}
          <div className="grid grid-cols-2 gap-2">
            <button className={btnGhost} onClick={() => setMode('snooze')}>Snooze</button>
            <button className={btnGhost} onClick={() => setMode('cancel')}>Cancel</button>
          </div>
        </div>
      )}
      {mode && (
        <div className="mt-3 space-y-2 rounded-lg bg-stone-50 p-3">
          {mode === 'snooze' ? (
            <Field label="Snooze until"><input type="date" min={addDays(today(), 1)} value={until} onChange={(e) => setUntil(e.target.value)} className={inp} /></Field>
          ) : (
            <>
              {mode === 'done' && isService ? <p className="text-sm">Marks the service done. The next service is scheduled 6 months later.</p> : HINT[mode] && <p className="text-sm font-medium">{HINT[mode]}</p>}
              <Field label={mode === 'cancel' ? 'Why is this cancelled? (required)' : 'Note (optional)'}>
                <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} className={inp} />
              </Field>
            </>
          )}
          <ErrorBox msg={err} />
          <div className="flex gap-2">
            <button className={btnPrimary} disabled={busy || (mode === 'cancel' && !text.trim()) || (mode === 'snooze' && until <= today())} onClick={submit}>
              {busy ? 'Saving…' : mode === 'done' && isService ? 'Service done' : BUTTON[mode]}
            </button>
            <button className={btn + ' border border-stone-300 bg-white text-stone-800'} onClick={close}>Back</button>
          </div>
        </div>
      )}
      {!mode && <ErrorBox msg={err} />}
    </li>
  );
}
