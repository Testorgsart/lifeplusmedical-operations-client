// Rentals, sales and sleep studies behave alike in lists and payments: one tagged union keeps the pages small.
import { api } from '../api/client';
import { addDays, fmtDate, fmtDateTime, inr, today } from './format';
import type { Branch, Rental, Sale, SleepStudy } from './types';

export type RecType = 'rentals' | 'sales' | 'sleep-studies';
export type Rec = { t: 'rentals'; d: Rental } | { t: 'sales'; d: Sale } | { t: 'sleep-studies'; d: SleepStudy };

export const REC_TABS: [RecType, string][] = [['rentals', 'Rentals'], ['sales', 'Sales'], ['sleep-studies', 'Sleep studies']];
export const SUBJECT = { rentals: 'rental', sales: 'sale', 'sleep-studies': 'sleep_study' } as const;
export const isRecType = (s?: string): s is RecType => s === 'rentals' || s === 'sales' || s === 'sleep-studies';

export function summary(r: Rec): { name: string; phone: string; line: string; badge?: [string, string] } {
  if (r.t === 'rentals') {
    const d = r.d;
    const soon = d.status === 'active' && d.endDate <= addDays(today(), 7);
    return { name: d.patientName, phone: d.patientPhone, line: `${fmtDate(d.startDate)} → ${fmtDate(d.endDate)} · ${inr(d.monthlyRent)}/month · deposit ${inr(d.deposit)}`, badge: soon ? ['Ending soon', 'amber'] : [d.status, ''] };
  }
  if (r.t === 'sales') {
    const d = r.d;
    return { name: d.patientName, phone: d.patientPhone, line: `Sold ${fmtDate(d.soldOn)} · ${inr(d.machinePrice)}${d.consumables ? ` · ${d.consumables}` : ''}` };
  }
  const d = r.d;
  return { name: d.patientName, phone: d.patientPhone, line: `${d.scheduledAt ? fmtDateTime(d.scheduledAt) : 'Not scheduled'} · ${inr(d.price)}`, badge: d.doneOn ? ['done', ''] : ['Not done', 'amber'] };
}

export async function fetchRec(t: RecType, id: string) {
  const params = { params: { path: { id } } };
  if (t === 'rentals') { const r = await api.GET('/api/rentals/{id}', params); return { error: r.error, data: r.data && ({ t, d: r.data } as Rec) }; }
  if (t === 'sales') { const r = await api.GET('/api/sales/{id}', params); return { error: r.error, data: r.data && ({ t, d: r.data } as Rec) }; }
  const r = await api.GET('/api/sleep-studies/{id}', params);
  return { error: r.error, data: r.data && ({ t, d: r.data } as Rec) };
}

type ListArgs = { q?: string; branch?: string; status?: string; page: number; size: number };
export async function fetchRecs(t: RecType, a: ListArgs) {
  const query = { q: a.q || undefined, branch: (a.branch || undefined) as Branch | undefined, page: a.page, pageSize: a.size };
  const wrap = <T,>(r: { error?: unknown; data?: { items: T[]; total: number } }) => ({ error: r.error, data: r.data && { total: r.data.total, items: r.data.items.map((d) => ({ t, d }) as Rec) } });
  if (t === 'rentals') return wrap(await api.GET('/api/rentals', { params: { query: { ...query, status: (a.status || undefined) as 'active' | 'ended' | undefined } } }));
  if (t === 'sales') return wrap(await api.GET('/api/sales', { params: { query } }));
  return wrap(await api.GET('/api/sleep-studies', { params: { query } }));
}
