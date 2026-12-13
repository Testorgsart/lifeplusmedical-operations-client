import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { Badge, BranchSelect, btnSm, btnSmPrimary, Call, Empty, ErrorBox, inp, Loading, PageTitle, Pager, TableWrap, td, th } from '../components/ui';
import { fmtDate, label } from '../lib/format';
import type { Branch } from '../lib/types';
import { useDebounced, useLoad } from '../lib/useLoad';

export const STATUSES = ['new', 'contacted', 'follow_up', 'quoted', 'scheduled', 'not_interested', 'lost'] as const;
const TYPES = ['rental', 'sleep_study', 'sale', 'technical_service'] as const;
const SIZE = 25;
const TYPE_LABEL: Record<string, string> = { rental: 'Rental', sleep_study: 'Sleep study', sale: 'Sale', technical_service: 'Technical service' };
const CLOSED = ['converted', 'not_interested', 'lost'];

export function Leads() {
  const nav = useNavigate();
  const { user } = useAuth();
  const canWrite = !!user?.permissions.includes('leads:write');
  const [f, setF] = useState({ status: 'open', type: '', branch: '', q: '' });
  const [page, setPage] = useState(1);
  const q = useDebounced(f.q);
  const set = (k: keyof typeof f) => (v: string) => { setF({ ...f, [k]: v }); setPage(1); };
  const { data, error, loading } = useLoad(
    () => api.GET('/api/leads', { params: { query: {
      page, pageSize: SIZE, q: q || undefined,
      status: f.status,
      type: (f.type || undefined) as (typeof TYPES)[number] | undefined,
      branch: (f.branch || undefined) as Branch | undefined,
    } } }),
    [page, q, f.status, f.type, f.branch],
  );
  return (
    <div className="space-y-3">
      <PageTitle>Leads</PageTitle>
      <input type="search" aria-label="Search" placeholder="Search name or phone" value={f.q} onChange={(e) => set('q')(e.target.value)} className={inp + ' mt-0'} />
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
        <select aria-label="Status" value={f.status} onChange={(e) => set('status')(e.target.value)} className={inp + ' mt-0'}>
          <option value="open">Active leads</option>
          {STATUSES.filter((s) => s !== 'not_interested' && s !== 'lost').map((s) => <option key={s} value={s}>{label(s)}</option>)}
          <option value="converted">Converted</option>
          <option value="lost">Lost</option>
          <option value="not_interested">Not interested</option>
        </select>
        <select aria-label="Enquiry type" value={f.type} onChange={(e) => set('type')(e.target.value)} className={inp + ' mt-0'}>
          <option value="">Any type</option>
          {TYPES.map((o) => <option key={o} value={o}>{TYPE_LABEL[o]}</option>)}
        </select>
        <BranchSelect value={f.branch} onChange={set('branch')} />
      </div>
      <ErrorBox msg={error} />
      {loading && !data ? <Loading /> : !data?.items.length ? <Empty>No leads match.</Empty> : (
        <>
          <TableWrap>
            <thead>
              <tr>{['Name', 'Action', 'Contact number', 'Enquiry date', 'Enquiry type', 'Machine / product', 'Status', 'Remarks'].map((h) => <th key={h} className={th}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {data.items.map((l) => {
                const open = !CLOSED.includes(l.status);
                return (
                  <tr key={l.id} onClick={() => nav(`/leads/${l.id}`)} className="cursor-pointer hover:bg-stone-50">
                    <td className={`${td} font-medium`}><Link to={`/leads/${l.id}`} onClick={(e) => e.stopPropagation()}>{l.name}</Link></td>
                    <td className={`${td}`} onClick={(e) => e.stopPropagation()}>
                      {open && canWrite && (
                        <div className="flex gap-2">
                          <Link to={`/leads/${l.id}/convert`} className={btnSmPrimary}>Convert</Link>
                          {l.type === 'sale' && <Link to={`/leads/${l.id}`} className={btnSm}>Quotation</Link>}
                        </div>
                      )}
                    </td>
                    <td className={td} onClick={(e) => e.stopPropagation()}><Call phone={l.phone} /></td>
                    <td className={`${td} whitespace-nowrap`}>{fmtDate(l.createdAt)}</td>
                    <td className={td}>{TYPE_LABEL[l.type]}</td>
                    <td className={td}>{l.device ?? '—'}</td>
                    <td className={td}><Badge>{l.status}</Badge></td>
                    <td className={`${td} max-w-48 truncate`} title={l.latestNote ?? undefined}>{l.latestNote ?? '—'}</td>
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
