// Rentals, sales and sleep studies behave alike in lists and payments: one tagged union keeps the pages small.
import { api } from '../api/client';
import { addDays, fmtDate, fmtDateTime, inr, label, today } from './format';
import type { Branch, Rental, Sale, SleepStudy } from './types';

export type RecType = 'rentals' | 'sales' | 'sleep-studies';
export type Rec = { t: 'rentals'; d: Rental } | { t: 'sales'; d: Sale } | { t: 'sleep-studies'; d: SleepStudy };

export const REC_TABS: [RecType, string][] = [['rentals', 'Rentals'], ['sales', 'Sales'], ['sleep-studies', 'Sleep studies']];
export const SUBJECT = { rentals: 'rental', sales: 'sale', 'sleep-studies': 'sleep_study' } as const;
export const isRecType = (s?: string): s is RecType => s === 'rentals' || s === 'sales' || s === 'sleep-studies';

/** Operational status of a rental for lists and the detail page: [text, badge tone]. */
export function rentalStatus(d: Rental): [string, string] {
  if (d.status === 'returned') return ['Returned', 'slate'];
  if (d.status === 'ended') return ['Ended', 'slate'];
  if (d.endDate < today()) return ['Past end date', 'red'];
  if (d.endDate <= addDays(today(), 7)) return ['Ending soon', 'amber'];
  return ['Active', 'green'];
}

/** The date one tenure (15 days or 1 month, month-end clamped like the server) after `start`: when the next rent is due. */
export function addTenure(start: string, tenure: string) {
  if (tenure === '15_days') return addDays(start, 15);
  const [y, m, d] = start.split('-').map(Number);
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d, last))).toISOString().slice(0, 10);
}

/** Rent payments store the first day of the tenure they pay for. */
export const rentPeriod = (period: string) => `from ${fmtDate(period)}`;

export const PAY_TONE: Record<string, string> = { unpaid: 'red', partial: 'amber', due: 'amber', paid: 'green' };

export function summary(r: Rec): { name: string; phone: string; line: string; badge?: [string, string] } {
  if (r.t === 'rentals') {
    const d = r.d;
    return { name: d.patientName, phone: d.patientPhone, line: `${[d.machine, d.serialNo].filter(Boolean).join(' · ') || 'Rental'} · ${label(d.tenure)} · started ${fmtDate(d.startDate)} · rent ${inr(d.monthlyRent)} · deposit ${inr(d.deposit)}`, badge: rentalStatus(d) };
  }
  if (r.t === 'sales') {
    const d = r.d;
    return { name: d.patientName, phone: d.patientPhone, line: `${[d.machine, d.serialNo].filter(Boolean).join(' · ') || 'Sale'} · sold ${fmtDate(d.soldOn)} · ${inr(d.machinePrice)}` };
  }
  const d = r.d;
  return { name: d.patientName, phone: d.patientPhone, line: `${d.doneOn ? `Done ${fmtDate(d.doneOn)}` : d.scheduledAt ? fmtDateTime(d.scheduledAt) : 'Not scheduled'}${d.equipment ? ` · ${d.equipment}` : ''}`, badge: d.doneOn ? ['done', ''] : ['scheduled', 'amber'] };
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
  if (t === 'rentals') return wrap(await api.GET('/api/rentals', { params: { query: { ...query, status: (a.status || undefined) as 'active' | 'ended' | 'returned' | undefined } } }));
  if (t === 'sales') return wrap(await api.GET('/api/sales', { params: { query } }));
  return wrap(await api.GET('/api/sleep-studies', { params: { query } }));
}
