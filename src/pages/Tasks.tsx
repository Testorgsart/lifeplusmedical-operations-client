import { useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { TaskCard } from '../components/TaskCard';
import { BranchSelect, Empty, ErrorBox, Loading, PageTitle, Tabs } from '../components/ui';
import type { Branch } from '../lib/types';
import { useLoad } from '../lib/useLoad';

type Bucket = 'overdue' | 'today' | 'upcoming' | 'all' | 'done';
const TABS: [Bucket, string][] = [['overdue', 'Overdue'], ['today', 'Today'], ['upcoming', 'This week'], ['all', 'All'], ['done', 'Done']];

export function Tasks() {
  const { user } = useAuth();
  const [bucket, setBucket] = useState<Bucket>('today');
  const [branch, setBranch] = useState('');
  const [mine, setMine] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const { data, error, loading, reload } = useLoad(
    () => api.GET('/api/tasks', { params: { query: { bucket, mine: mine ? 'true' : 'false', branch: (branch || undefined) as Branch | undefined } } }),
    [bucket, branch, mine],
  );
  return (
    <div className="space-y-3">
      <PageTitle>My Tasks</PageTitle>
      <Tabs tabs={TABS} value={bucket} onChange={setBucket} />
      <div className="flex flex-wrap items-center gap-3">
        <BranchSelect value={branch} onChange={setBranch} />
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} className="size-5" /> Only tasks assigned to me
        </label>
      </div>
      {notice && <p role="status" className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
      <ErrorBox msg={error} />
      {loading && !data ? <Loading /> : !data?.items.length ? <Empty>{bucket === 'done' ? 'Nothing completed yet.' : 'No tasks here. Nice work.'}</Empty> : (
        <ul className="space-y-3">
          {data.items.map((t) => <TaskCard key={t.id} t={t} canAct={!!user?.permissions.includes('tasks:write')} onChange={(m) => { setNotice(m ?? null); reload(); }} />)}
        </ul>
      )}
    </div>
  );
}
