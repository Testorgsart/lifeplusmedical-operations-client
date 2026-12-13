import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { DocStatus } from '../components/Documents';
import { PersonCell, Toggle } from '../components/RecordBits';
import { Badge, BranchSelect, btnSm, btnSmPrimary, Empty, ErrorBox, inp, Loading, Pager, PageTitle, TableWrap, Tabs, td, th } from '../components/ui';
import { fmtDate, inr, label } from '../lib/format';
import { PAY_TONE, rentalStatus } from '../lib/records';
import type { Branch } from '../lib/types';
import { useDebounced, useLoad } from '../lib/useLoad';

type Status = 'active' | 'returned' | '';
const TABS: [Status, string][] = [['active', 'Active'], ['returned', 'Returned'], ['', 'All']];
const SIZE = 25;
const HEAD = ['Patient name', 'Machine', 'Machine / serial no.', 'Rental start', 'Tenure', 'Rent', 'Deposit', 'Next payment due', 'Payment', 'Return status', 'Status', 'Signed forms', ''];

// `?filter=ending|due` comes from the dashboard; the key restarts the page when it changes.
export function Rentals() {
  const filter = useSearchParams()[0].get('filter');
  return <RentalsList key={filter} filter={filter} />;
}

function RentalsList({ filter }: { filter: string | null }) {
  const { user } = useAuth();
  const can = (p: string) => !!user?.permissions.includes(p);
  const [status, setStatus] = useState<Status>('active');
  const [ending, setEnding] = useState(filter === 'ending');
  const [due, setDue] = useState(filter === 'due');
  const [q, setQ] = useState('');
  const [branch, setBranch] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
  // The two toggles only make sense for active rentals.
  const flip = (on: boolean, set: (v: boolean) => void) => () => { set(!on); if (!on) setStatus('active'); setPage(1); };
  const { data, error, loading } = useLoad(
    () => api.GET('/api/rentals', { params: { query: {
      page, pageSize: SIZE, q: dq || undefined, branch: (branch || undefined) as Branch | undefined,
      status: status || undefined, endingWithinDays: ending ? 7 : undefined, paymentDue: due ? 'true' : undefined,
    } } }),
    [page, dq, branch, status, ending, due],
  );
  return (
    <div className="space-y-3">
      <PageTitle>Rentals</PageTitle>
      <Tabs tabs={TABS} value={status} onChange={reset(setStatus)} />
      <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <input type="search" placeholder="Search name or phone" value={q} onChange={(e) => reset(setQ)(e.target.value)} className={inp + ' mt-0'} />
        <BranchSelect value={branch} onChange={reset(setBranch)} />
        <div className="flex gap-2">
          <Toggle on={ending} onClick={flip(ending, setEnding)}>Ending in 7 days</Toggle>
          <Toggle on={due} onClick={flip(due, setDue)}>Payment due</Toggle>
        </div>
      </div>
      <ErrorBox msg={error} />
      {loading ? <Loading /> : !data?.items.length ? <Empty>No rentals match.</Empty> : (
        <>
          <TableWrap>
            <thead><tr>{HEAD.map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
            <tbody>
              {data.items.map((r) => {
                const [opText, opTone] = rentalStatus(r);
                const active = r.status === 'active';
                const actions = active && (
                  <>
                    {can('customers:write') && can('refunds:request') && <Link to={`/rentals/${r.id}/return`} className={btnSmPrimary}>Return machine</Link>}
                    {can('payments:write') && <Link to={`/payments/new?type=rentals&id=${r.id}`} className={btnSm}>Record payment</Link>}
                  </>
                );
                return (
                  <tr key={r.id}>
                    <td className={td}>
                      <PersonCell name={r.patientName} phone={r.patientPhone} to={`/customers/rentals/${r.id}`} />
                      <div className="mt-2 flex flex-wrap gap-2 md:hidden [&_a]:min-h-11 [&_button]:min-h-11">{actions}</div>
                    </td>
                    <td className={td}>{r.machine ?? '—'}</td>
                    <td className={td}>{r.serialNo ?? '—'}</td>
                    <td className={`${td} whitespace-nowrap`}>{fmtDate(r.startDate)}</td>
                    <td className={`${td} whitespace-nowrap`}>{label(r.tenure)}</td>
                    <td className={td}>{inr(r.monthlyRent)}</td>
                    <td className={td}>{inr(r.deposit)}</td>
                    <td className={`${td} whitespace-nowrap`}>{active ? fmtDate(r.nextPaymentDue) : '—'}</td>
                    <td className={td}>{active ? <Badge tone={PAY_TONE[r.paymentStatus]}>{r.paymentStatus}</Badge> : '—'}</td>
                    <td className={`${td} whitespace-nowrap`}>
                      {r.status === 'returned' ? <>Returned<br /><span className="text-xs text-stone-500">{fmtDate(r.returnedOn)}</span></> : label(r.status)}
                    </td>
                    <td className={td}>
                      {opText === 'Active' ? '—' : <Badge tone={opTone}>{opText}</Badge>}
                      {r.status === 'returned' && r.machineCondition && <div className="mt-0.5 text-xs text-stone-500">{label(r.machineCondition)}</div>}
                    </td>
                    <td className={td}><DocStatus type="rental" documents={r.documents} /></td>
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
