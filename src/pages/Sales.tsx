import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { DocStatus } from '../components/Documents';
import { ConfirmButton, PersonCell, Toggle } from '../components/RecordBits';
import { Badge, BranchSelect, btnSm, Empty, ErrorBox, inp, Loading, Pager, PageTitle, TableWrap, td, th } from '../components/ui';
import { errMsg, fmtDate, inr } from '../lib/format';
import { PAY_TONE } from '../lib/records';
import type { Branch } from '../lib/types';
import { useDebounced, useLoad } from '../lib/useLoad';

const SIZE = 25;
const HEAD = ['Customer name', 'Product / machine', 'Serial no.', 'Sales date', 'Sale amount', 'Payment', 'Service reminder', 'Signed forms', ''];
const SERVICE_TONE = { ok: 'green', due_soon: 'amber', overdue: 'red' } as const;

// `?filter=service` comes from the dashboard; the key restarts the page when it changes.
export function Sales() {
  const filter = useSearchParams()[0].get('filter');
  return <SalesList key={filter} initialDue={filter === 'service'} />;
}

function SalesList({ initialDue }: { initialDue: boolean }) {
  const { user } = useAuth();
  const can = (p: string) => !!user?.permissions.includes(p);
  const [due, setDue] = useState(initialDue);
  const [q, setQ] = useState('');
  const [branch, setBranch] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const dq = useDebounced(q);
  const { data, error, loading, reload } = useLoad(
    () => api.GET('/api/sales', { params: { query: { page, pageSize: SIZE, q: dq || undefined, branch: (branch || undefined) as Branch | undefined, serviceDue: due ? 'true' : undefined } } }),
    [page, dq, branch, due],
  );
  async function serviceDone(id: string) {
    setBusy(id); setErr(null);
    const { error } = await api.POST('/api/sales/{id}/service-done', { params: { path: { id } }, body: {} });
    setBusy(null);
    if (error) setErr(errMsg(error)); else reload();
  }
  return (
    <div className="space-y-3">
      <PageTitle>Sales</PageTitle>
      <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <input type="search" placeholder="Search name or phone" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className={inp + ' mt-0'} />
        <BranchSelect value={branch} onChange={(v) => { setBranch(v); setPage(1); }} />
        <Toggle on={due} onClick={() => { setDue(!due); setPage(1); }}>Service due</Toggle>
      </div>
      <ErrorBox msg={err ?? error} />
      {loading ? <Loading /> : !data?.items.length ? <Empty>No sales match.</Empty> : (
        <>
          <TableWrap>
            <thead><tr>{HEAD.map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
            <tbody>
              {data.items.map((s) => {
                const actions = (
                  <>
                    {can('customers:write') && <ConfirmButton ask="Service done today?" busy={busy === s.id} onConfirm={() => serviceDone(s.id)}>Service done</ConfirmButton>}
                    {can('payments:write') && <Link to={`/payments/new?type=sales&id=${s.id}`} className={btnSm}>Record payment</Link>}
                  </>
                );
                return (
                <tr key={s.id}>
                  <td className={td}>
                    <PersonCell name={s.patientName} phone={s.patientPhone} to={`/customers/sales/${s.id}`} />
                    <div className="mt-2 flex flex-wrap gap-2 md:hidden [&_a]:min-h-11 [&_button]:min-h-11">{actions}</div>
                  </td>
                  <td className={td}>{s.machine ?? '—'}</td>
                  <td className={td}>{s.serialNo ?? '—'}</td>
                  <td className={`${td} whitespace-nowrap`}>{fmtDate(s.soldOn)}</td>
                  <td className={td}>{inr(s.machinePrice)}</td>
                  <td className={td}>
                    <Badge tone={PAY_TONE[s.paymentStatus]}>{s.paymentStatus}</Badge>
                    {s.paymentStatus === 'partial' && <div className="mt-0.5 text-xs text-stone-500">{inr(s.amountPaid)} paid</div>}
                  </td>
                  <td className={`${td} whitespace-nowrap`}>
                    {s.nextServiceOn ? <>{fmtDate(s.nextServiceOn)} <Badge tone={SERVICE_TONE[s.serviceStatus]}>{s.serviceStatus}</Badge></> : '—'}
                  </td>
                  <td className={td}><DocStatus type="sale" documents={s.documents} /></td>
                  <td className={td}><div className="hidden gap-2 md:flex">{actions}</div></td>
                </tr>
                );
              })}
            </tbody>
          </TableWrap>
          <Pager page={page} total={data.total} size={SIZE} onChange={setPage} />
        </>
      )}
    </div>
  );
}
