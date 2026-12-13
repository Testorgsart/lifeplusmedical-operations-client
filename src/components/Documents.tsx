// Signed physical forms: required kinds per record type, upload / replace / view. Used by the convert form
// (PickDocs + uploadPending, before the record exists) and by record screens (DocumentsPanel, DocStatus).
import { useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { errMsg, fmtDate } from '../lib/format';
import { useLoad } from '../lib/useLoad';
import { btnGhost, ErrorBox } from './ui';

export type DocSubject = 'rental' | 'sleep_study' | 'sale';
export const DOCS: Record<DocSubject, [kind: string, label: string][]> = {
  rental: [['rental_agreement', 'Rental Agreement Form'], ['rental_consent', 'Rental Consent Form']],
  sleep_study: [['sleep_study_agreement', 'Sleep Study Agreement Form'], ['sleep_study_form', 'Sleep Study Form']],
  sale: [['sales_form', 'Sales Form'], ['sales_consent', 'Sales Consent Form']],
};
export const ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,.heic,application/pdf,image/jpeg,image/png,image/webp,image/heic';
const MIME: Record<string, string> = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic' };

/** null on success, otherwise a message for the user. */
export async function uploadDoc(type: DocSubject, id: string, kind: string, file: File): Promise<string | null> {
  const q = new URLSearchParams({ subjectType: type, subjectId: id, kind, filename: file.name });
  const mime = file.type || MIME[file.name.split('.').pop()?.toLowerCase() ?? ''] || 'application/octet-stream';
  const res = await fetch(`/api/documents?${q}`, { method: 'PUT', credentials: 'include', headers: { 'content-type': mime }, body: file });
  if (res.ok) return null;
  if (res.status === 415) return 'Only PDF or image files (JPG, PNG, WebP) can be uploaded.';
  if (res.status === 413) return 'That file is too large (10 MB at most).';
  return errMsg(await res.json().catch(() => null));
}

/** Upload the files chosen in the convert form. Returns the labels that failed (the record already exists). */
export async function uploadPending(type: DocSubject, id: string, files: Record<string, File | undefined>) {
  const failed: string[] = [];
  for (const [kind, label] of DOCS[type]) {
    const f = files[kind];
    if (f && (await uploadDoc(type, id, kind, f))) failed.push(label);
  }
  return failed;
}

/** Compact status for list screens: "2 of 2 uploaded" / "Missing: Rental Consent Form". */
export function DocStatus({ type, documents }: { type: DocSubject; documents: string[] }) {
  const missing = DOCS[type].filter(([k]) => !documents.includes(k));
  return missing.length === 0
    ? <span className="text-xs font-medium text-green-700">✓ All forms uploaded</span>
    : <span className="text-xs font-medium text-amber-700">Missing: {missing.map(([, l]) => l.replace(/ Form$/, '')).join(', ')}</span>;
}

const FileButton = ({ id, children, onPick }: { id: string; children: string; onPick: (f: File) => void }) => (
  <>
    <input id={id} type="file" accept={ACCEPT} className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = ''; }} />
    <label htmlFor={id} className={`${btnGhost} cursor-pointer`}>{children}</label>
  </>
);

/** Before the record exists: choose the signed forms; they are uploaded right after the record is created. */
export function PickDocs({ type, files, onChange }: { type: DocSubject; files: Record<string, File | undefined>; onChange: (f: Record<string, File | undefined>) => void }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-stone-700">Signed forms <span className="font-normal text-stone-500">(PDF or photo; can also be added later)</span></legend>
      {DOCS[type].map(([kind, label]) => (
        <div key={kind} className="flex flex-wrap items-center gap-3 rounded-lg border border-stone-200 bg-white p-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{label}</p>
            <p className="truncate text-xs text-stone-500">{files[kind]?.name ?? 'No file chosen'}</p>
          </div>
          <FileButton id={`pick-${kind}`} onPick={(f) => onChange({ ...files, [kind]: f })}>{files[kind] ? 'Change' : 'Choose file'}</FileButton>
        </div>
      ))}
    </fieldset>
  );
}

/** On a saved record: what is uploaded, view it, replace it, or add the missing ones. */
export function DocumentsPanel({ type, id, onChange }: { type: DocSubject; id: string; onChange?: () => void }) {
  const { user } = useAuth();
  const canUpload = user?.permissions.includes('documents:upload');
  const { data, error, reload } = useLoad(() => api.GET('/api/documents', { params: { query: { subjectType: type, subjectId: id } } }), [type, id]);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  async function pick(kind: string, f: File) {
    setBusy(kind); setErr(null);
    const m = await uploadDoc(type, id, kind, f);
    setBusy(null);
    if (m) setErr(m); else { reload(); onChange?.(); }
  }
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold text-stone-700">Signed forms</h2>
      <ErrorBox msg={err ?? error} />
      {DOCS[type].map(([kind, label]) => {
        const d = data?.items.find((x) => x.kind === kind);
        return (
          <div key={kind} className="flex flex-wrap items-center gap-3 rounded-lg border border-stone-200 bg-white p-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{label}</p>
              <p className={`truncate text-xs ${d ? 'text-stone-600' : 'text-amber-700'}`}>{d ? `${d.filename} · ${fmtDate(d.uploadedAt)}` : 'Not uploaded'}</p>
            </div>
            {d && <a href={`/api/documents/${d.id}/file`} target="_blank" rel="noreferrer" className={btnGhost}>View</a>}
            {canUpload && (busy === kind ? <span className="text-sm text-stone-500">Uploading…</span> : <FileButton id={`doc-${kind}`} onPick={(f) => pick(kind, f)}>{d ? 'Replace' : 'Upload'}</FileButton>)}
          </div>
        );
      })}
    </section>
  );
}
