// Small pieces shared by the Rentals / Sleep studies / Sales / Returns tables and the return + detail screens.
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { btnSm, btnSmPrimary, Call, Field, inp } from './ui';
import { waLink } from '../lib/format';

/** Name links to the detail page; phone is tap-to-call with a WhatsApp link. */
export function PersonCell({ name, phone, to }: { name: string; phone: string; to: string }) {
  return (
    <>
      <Link to={to} className="font-medium text-ink underline decoration-stone-300">{name}</Link>
      <div className="mt-0.5 whitespace-nowrap text-xs"><Call phone={phone} /> · <a href={waLink(phone)} target="_blank" rel="noreferrer" className="text-brand-600 underline">WhatsApp</a></div>
    </>
  );
}

/** On/off filter chip. */
export const Toggle = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) => (
  <button type="button" aria-pressed={on} onClick={onClick} className={`min-h-11 rounded-lg border px-3 text-sm font-medium ${on ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-stone-300 bg-white text-stone-800'}`}>{children}</button>
);

/** Two-step button for actions that cannot be undone (one tap to ask, one to confirm). */
export function ConfirmButton({ children, ask, busy, onConfirm }: { children: string; ask: string; busy?: boolean; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button type="button" className={btnSm} disabled={busy} onClick={() => setAsking(true)}>{children}</button>;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span className="text-xs text-stone-600">{ask}</span>
      <button type="button" className={btnSmPrimary} disabled={busy} onClick={() => { setAsking(false); onConfirm(); }}>Yes</button>
      <button type="button" className={btnSm} onClick={() => setAsking(false)}>No</button>
    </span>
  );
}

export const Uploaded = ({ ok }: { ok: boolean }) => (ok ? <span className="text-xs font-medium text-green-700">✓ Uploaded</span> : <span className="text-xs font-medium text-amber-700">Missing</span>);

// ---- bank details form (never shows what is stored; only collects new details) ----
export type BankForm = { accountName: string; accountNumber: string; ifsc: string; bankName: string };
export const emptyBank: BankForm = { accountName: '', accountNumber: '', ifsc: '', bankName: '' };
export const cleanBank = (b: BankForm): BankForm => ({ accountName: b.accountName.trim(), accountNumber: b.accountNumber.trim(), ifsc: b.ifsc.trim().toUpperCase(), bankName: b.bankName.trim() });
export function bankProblem(b: BankForm): string | null {
  const c = cleanBank(b);
  if (!c.accountName || !c.bankName) return 'Enter the account holder name and bank name.';
  if (!/^\d{6,20}$/.test(c.accountNumber)) return 'Account number should be 6 to 20 digits.';
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(c.ifsc)) return 'IFSC looks wrong (like SBIN0001234).';
  return null;
}
export function BankFields({ value, onChange }: { value: BankForm; onChange: (b: BankForm) => void }) {
  const set = (k: keyof BankForm) => (e: { target: { value: string } }) => onChange({ ...value, [k]: k === 'ifsc' ? e.target.value.toUpperCase() : e.target.value });
  return (
    <div className="space-y-2">
      <Field label="Account holder name"><input required autoComplete="off" value={value.accountName} onChange={set('accountName')} className={inp} /></Field>
      <Field label="Account number"><input required inputMode="numeric" autoComplete="off" value={value.accountNumber} onChange={set('accountNumber')} className={inp} /></Field>
      <Field label="IFSC"><input required maxLength={11} autoCapitalize="characters" autoComplete="off" value={value.ifsc} onChange={set('ifsc')} className={inp} /></Field>
      <Field label="Bank name"><input required autoComplete="off" value={value.bankName} onChange={set('bankName')} className={inp} /></Field>
    </div>
  );
}
