import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../api/client';
import { Badge, BranchSelect, btnGhost, Call, card, Empty, ErrorBox, inp, Loading, Pager } from '../components/ui';
import { fmtDate, label, waLink } from '../lib/format';
import type { Branch, LeadRow } from '../lib/types';
import { useDebounced, useLoad } from '../lib/useLoad';

export const STATUSES = ['new', 'contacted', 'follow_up', 'quoted', 'scheduled', 'not_interested', 'lost'] as const;
const TYPES = ['sleep_study', 'rental', 'sale', 'technical_service'] as const;
const SOURCES = ['doctor', 'website', 'google', 'family', 'other'] as const;
const SIZE = 25;

export function Leads() {
  const nav = useNavigate();
  const [f, setF] = useState({ status: '', type: '', source: '', branch: '', q: '' });
  const [page, setPage] = useState(1);
  const q = useDebounced(f.q);
  const set = (k: keyof typeof f) => (v: string) => { setF({ ...f, [k]: v }); setPage(1); };
  const { data, error, loading } = useLoad(
    () => api.GET('/api/leads', { params: { query: {
      page, pageSize: SIZE, q: q || undefined,
      status: f.status || undefined,
      type: (f.type || undefined) as (typeof TYPES)[number] | undefined,
      source: (f.source || undefined) as (typeof SOURCES)[number] | undefined,
      branch: (f.branch || undefined) as Branch | undefined,
    } } }),
    [page, q, f.status, f.type, f.source, f.branch],
  );
  const sel = (k: 'status' | 'type' | 'source', all: string, opts: readonly string[]) => (
    <select aria-label={all} value={f[k]} onChange={(e) => set(k)(e.target.value)} className={inp + ' mt-0'}>
      <option value="">{all}</option>
      {opts.map((o) => <option key={o} value={o}>{label(o)}</option>)}
    </select>
  );
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-semibold">Leads</h1>
      <input type="search" placeholder="Search name or phone" value={f.q} onChange={(e) => set('q')(e.target.value)} className={inp + ' mt-0'} />
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {sel('status', 'Any status', STATUSES)}
        {sel('type', 'Any type', TYPES)}
        {sel('source', 'Any source', SOURCES)}
        <BranchSelect value={f.branch} onChange={set('branch')} />
      </div>
      <ErrorBox msg={error} />
      {loading ? <Loading /> : !data?.items.length ? <Empty>No leads match.</Empty> : (
        <>
          <ul className="space-y-3 md:hidden">
            {data.items.map((l) => <LeadCard key={l.id} l={l} />)}
          </ul>
          <table className="hidden w-full rounded-xl border bg-white text-sm md:table">
            <thead className="bg-slate-100 text-left text-slate-600">
              <tr>{['Name', 'Phone', 'Type', 'Source', 'Status', 'Assignee', 'Next follow-up', 'Created', ''].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody>
              {data.items.map((l) => (
                <tr key={l.id} onClick={() => nav(`/leads/${l.id}`)} className="cursor-pointer border-t hover:bg-slate-50">
                  <td className="px-3 py-2 font-medium"><Link to={`/leads/${l.id}`}>{l.name}</Link></td>
                  <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}><Call phone={l.phone} /></td>
                  <td className="px-3 py-2">{label(l.type)}</td>
                  <td className="px-3 py-2">{l.source === 'doctor' && l.sourceDoctorName ? `Dr ${l.sourceDoctorName}` : label(l.source)}</td>
                  <td className="px-3 py-2"><Badge>{l.status}</Badge></td>
                  <td className="px-3 py-2">{l.assignedToName ?? '—'}</td>
                  <td className="px-3 py-2">{fmtDate(l.nextFollowUpOn)}</td>
                  <td className="px-3 py-2">{fmtDate(l.createdAt)}</td>
                  <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}><a href={waLink(l.phone)} target="_blank" rel="noreferrer" className="text-green-700 underline">WhatsApp</a></td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pager page={page} total={data.total} size={SIZE} onChange={setPage} />
        </>
      )}
    </div>
  );
}

function LeadCard({ l }: { l: LeadRow }) {
  return (
    <li className={card}>
      <Link to={`/leads/${l.id}`} className="block">
        <div className="flex items-start justify-between gap-2">
          <p className="font-medium">{l.name}</p>
          <Badge>{l.status}</Badge>
        </div>
        <p className="text-sm text-slate-600">
          {label(l.type)} · {l.source === 'doctor' && l.sourceDoctorName ? `Dr ${l.sourceDoctorName}` : label(l.source)}
        </p>
        <p className="text-sm text-slate-600">Follow-up {fmtDate(l.nextFollowUpOn)} · {l.assignedToName ?? 'Unassigned'}</p>
      </Link>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <a href={`tel:${l.phone}`} className={btnGhost}>Call {l.phone}</a>
        <a href={waLink(l.phone)} target="_blank" rel="noreferrer" className={btnGhost}>WhatsApp</a>
      </div>
    </li>
  );
}
