// Dates are Asia/Kolkata. Business dates are YYYY-MM-DD, timestamps are ISO UTC.
const TZ = 'Asia/Kolkata';

export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ });

export function addDays(d: string, n: number) {
  const x = new Date(d + 'T00:00:00Z');
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}

export const fmtDate = (s?: string | null) =>
  s ? new Date(s.length === 10 ? s + 'T00:00:00Z' : s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: s.length === 10 ? 'UTC' : TZ }) : '—';

export const fmtDateTime = (s?: string | null) =>
  s ? new Date(s).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: TZ }) : '—';

export const inr = (n?: number | null) => (n == null ? '—' : '₹' + n.toLocaleString('en-IN'));

export const monthLabel = (s?: string | null) => (s ? new Date(s + 'T00:00:00Z').toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : '—');

// <input type="datetime-local"> <-> ISO. The browser is assumed to be in India time.
export const toLocalInput = (iso?: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date(iso).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');
export const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : undefined);

export const label = (s?: string | null) => (s === 'upi' ? 'UPI' : s ? s.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) : '—');

// The API returns { error, message } (409/400), { error: 'validation', issues } or { error: 'forbidden', permission }.
export function errMsg(e: unknown): string {
  const x = e as { error?: string; message?: string; issues?: { path?: (string | number)[]; message?: string }[]; permission?: string } | undefined;
  if (!x || typeof x !== 'object') return 'Something went wrong. Try again.';
  if (x.error === 'not_found') return 'Not found (it may belong to another branch).';
  if (x.message) return x.message;
  if (x.error === 'validation' && x.issues?.length) return x.issues.map((i) => `${i.path?.join('.') ?? ''} ${i.message ?? ''}`.trim()).join('; ');
  if (x.error === 'forbidden') return 'You do not have permission to do that.';
  if (x.error === 'not_found') return 'Not found (it may belong to another branch).';
  return x.error ? label(x.error) : 'Something went wrong. Try again.';
}

export const waLink = (phone: string) => `https://wa.me/91${phone.replace(/\D/g, '').slice(-10)}`;
