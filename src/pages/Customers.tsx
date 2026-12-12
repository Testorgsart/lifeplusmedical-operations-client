import { useState } from 'react';
import { Link } from 'react-router';
import { Badge, BranchSelect, Call, card, Empty, ErrorBox, inp, Loading, Pager, Tabs } from '../components/ui';
import { fetchRecs, REC_TABS, summary, type RecType } from '../lib/records';
import { useDebounced, useLoad } from '../lib/useLoad';

const SIZE = 25;

export function Customers() {
  const [t, setT] = useState<RecType>('rentals');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [branch, setBranch] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const { data, error, loading } = useLoad(() => fetchRecs(t, { q: dq, branch, status, page, size: SIZE }), [t, dq, branch, status, page]);
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-semibold">Customers</h1>
      <Tabs tabs={REC_TABS} value={t} onChange={(v) => { setT(v); setPage(1); setStatus(''); }} />
      <input type="search" placeholder="Search name or phone" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className={inp + ' mt-0'} />
      <div className="flex gap-2">
        {t === 'rentals' && (
          <select aria-label="Rental status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={inp + ' mt-0'}>
            <option value="">Active and ended</option><option value="active">Active</option><option value="ended">Ended</option>
          </select>
        )}
        <BranchSelect value={branch} onChange={(v) => { setBranch(v); setPage(1); }} />
      </div>
      <ErrorBox msg={error} />
      {loading ? <Loading /> : !data?.items.length ? <Empty>Nothing found.</Empty> : (
        <>
          <ul className="grid gap-3 md:grid-cols-2">
            {data.items.map((r) => {
              const s = summary(r);
              return (
                <li key={r.d.id} className={card}>
                  <Link to={`/customers/${t}/${r.d.id}`} className="block">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium">{s.name}</p>
                      {s.badge && <Badge tone={s.badge[1] || undefined}>{s.badge[0]}</Badge>}
                    </div>
                    <p className="text-sm text-slate-600">{s.line}</p>
                  </Link>
                  <p className="mt-1 text-sm"><Call phone={s.phone} /></p>
                </li>
              );
            })}
          </ul>
          <Pager page={page} total={data.total} size={SIZE} onChange={setPage} />
        </>
      )}
    </div>
  );
}
