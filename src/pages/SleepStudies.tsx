import { useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { ConfirmButton, PersonCell, Uploaded } from '../components/RecordBits';
import { Badge, BranchSelect, Empty, ErrorBox, inp, Loading, Pager, PageTitle, TableWrap, Tabs, td, th } from '../components/ui';
import { errMsg, fmtDate, fmtDateTime, today } from '../lib/format';
import type { Branch } from '../lib/types';
import { useDebounced, useLoad } from '../lib/useLoad';

type Status = 'scheduled' | 'done' | '';
const TABS: [Status, string][] = [['', 'All'], ['scheduled', 'Scheduled'], ['done', 'Done']];
const SIZE = 25;
const HEAD = ['Patient name', 'Study date', 'Machine / equipment', 'Status', 'Agreement form', 'Sleep study form', 'Remarks', ''];

export function SleepStudies() {
  const { user } = useAuth();
  const canWrite = !!user?.permissions.includes('customers:write');
  const [status, setStatus] = useState<Status>('');
  const [q, setQ] = useState('');
  const [branch, setBranch] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const dq = useDebounced(q);
  const { data, error, loading, reload } = useLoad(
    () => api.GET('/api/sleep-studies', { params: { query: { page, pageSize: SIZE, q: dq || undefined, branch: (branch || undefined) as Branch | undefined, status: status || undefined } } }),
    [page, dq, branch, status],
  );
  async function markDone(id: string) {
    setBusy(id); setErr(null);
    const { error } = await api.PATCH('/api/sleep-studies/{id}', { params: { path: { id } }, body: { doneOn: today() } });
    setBusy(null);
    if (error) setErr(errMsg(error)); else reload();
  }
  return (
    <div className="space-y-3">
      <PageTitle>Sleep studies</PageTitle>
      <Tabs tabs={TABS} value={status} onChange={(v) => { setStatus(v); setPage(1); }} />
      <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
        <input type="search" placeholder="Search name or phone" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className={inp + ' mt-0'} />
        <BranchSelect value={branch} onChange={(v) => { setBranch(v); setPage(1); }} />
      </div>
      <ErrorBox msg={err ?? error} />
      {loading ? <Loading /> : !data?.items.length ? <Empty>No sleep studies match.</Empty> : (
        <>
          <TableWrap>
            <thead><tr>{HEAD.map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
            <tbody>
              {data.items.map((s) => {
                const action = canWrite && s.status === 'scheduled' && <ConfirmButton ask="Done today?" busy={busy === s.id} onConfirm={() => markDone(s.id)}>Mark done</ConfirmButton>;
                return (
                <tr key={s.id}>
                  <td className={td}>
                    <PersonCell name={s.patientName} phone={s.patientPhone} to={`/customers/sleep-studies/${s.id}`} />
                    <div className="mt-2 md:hidden [&_button]:min-h-11">{action}</div>
                  </td>
                  <td className={`${td} whitespace-nowrap`}>{s.doneOn ? fmtDate(s.doneOn) : s.scheduledAt ? fmtDateTime(s.scheduledAt) : 'Not scheduled'}</td>
                  <td className={td}>{s.equipment ?? '—'}</td>
                  <td className={td}><Badge tone={s.status === 'done' ? 'green' : 'amber'}>{s.status}</Badge></td>
                  <td className={td}><Uploaded ok={s.documents.includes('sleep_study_agreement')} /></td>
                  <td className={td}><Uploaded ok={s.documents.includes('sleep_study_form')} /></td>
                  <td className={`${td} max-w-60 whitespace-normal`}>{s.remarks ?? '—'}</td>
                  <td className={td}><div className="hidden md:block">{action}</div></td>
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
