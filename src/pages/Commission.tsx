import { useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { Badge, btnGhost, btnPrimary, card, Empty, ErrorBox, Field, inp, Loading, ModeButtons, Pager, Tabs } from '../components/ui';
import { errMsg, fmtDate, inr, today } from '../lib/format';
import type { Commission as Row } from '../lib/types';
import { useLoad } from '../lib/useLoad';

const SIZE = 25;

export function Commission() {
  const { user } = useAuth();
  const [status, setStatus] = useState<'due' | 'paid'>('due');
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useLoad(() => api.GET('/api/commissions', { params: { query: { status, page, pageSize: SIZE } } }), [status, page]);
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-semibold">Doctor commission</h1>
      <Tabs tabs={[['due', 'Due'], ['paid', 'Paid']]} value={status} onChange={(v) => { setStatus(v); setPage(1); }} />
      <ErrorBox msg={error} />
      {loading ? <Loading /> : !data?.items.length ? <Empty>Nothing {status} right now.</Empty> : (
        <>
          <ul className="grid gap-3 md:grid-cols-2">
            {data.items.map((c) => <Item key={c.id} c={c} canPay={!!user?.permissions.includes('commission:pay')} onPaid={reload} />)}
          </ul>
          <Pager page={page} total={data.total} size={SIZE} onChange={setPage} />
        </>
      )}
    </div>
  );
}

function Item({ c, canPay, onPaid }: { c: Row; canPay: boolean; onPaid: () => void }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(c.amount?.toString() ?? '');
  const [mode, setMode] = useState<'cash' | 'upi' | 'transfer' | 'challan' | 'cheque' | 'other'>('upi');
  const [ref, setRef] = useState('');
  const [date, setDate] = useState(today());
  const [err, setErr] = useState<string | null>(null);
  const needRef = mode === 'upi' || mode === 'transfer';
  async function pay() {
    const { error } = await api.POST('/api/commissions/{id}/pay', { params: { path: { id: c.id } }, body: { amount: Number(amount), mode, reference: ref.trim() || undefined, paidOn: date } });
    if (error) return setErr(errMsg(error));
    onPaid();
  }
  return (
    <li className={card}>
      <div className="flex items-start justify-between gap-2">
        <div><p className="font-medium">Dr {c.doctorName}</p><p className="text-sm text-slate-600">For rental of {c.patientName}</p></div>
        <Badge>{c.status}</Badge>
      </div>
      <p className="mt-1 text-sm">{c.amount == null ? 'Amount not decided yet' : inr(c.amount)}{c.status === 'paid' && ` · paid ${fmtDate(c.paidOn)} by ${c.payoutMode}${c.payoutRef ? ` (${c.payoutRef})` : ''}`}</p>
      {canPay && c.status === 'due' && !open && <button className={`${btnPrimary} mt-2 w-full`} onClick={() => setOpen(true)}>Pay</button>}
      {open && (
        <div className="mt-3 space-y-3 rounded-lg bg-slate-50 p-3">
          <Field label="Amount (₹)"><input type="number" min={1} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className={inp} /></Field>
          <ModeButtons value={mode} onChange={setMode} />
          <Field label={needRef ? 'Reference (required)' : 'Reference (optional)'}><input value={ref} onChange={(e) => setRef(e.target.value)} className={inp} /></Field>
          <Field label="Paid on"><input type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} className={inp} /></Field>
          <ErrorBox msg={err} />
          <div className="flex gap-2">
            <button className={btnPrimary} disabled={!Number(amount) || (needRef && !ref.trim())} onClick={pay}>Mark paid</button>
            <button className={btnGhost} onClick={() => setOpen(false)}>Back</button>
          </div>
        </div>
      )}
    </li>
  );
}
