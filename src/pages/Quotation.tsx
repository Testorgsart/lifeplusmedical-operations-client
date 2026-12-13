import { Link, useParams } from 'react-router';
import { api } from '../api/client';
import { useAuth } from '../auth';
import { btnGhost, btnPrimary, Empty, ErrorBox, Loading } from '../components/ui';
import { fmtDate, inr, label, today } from '../lib/format';
import { useLoad } from '../lib/useLoad';

// Printable quotation for a Sale lead. The #receipt id is what index.css prints (everything else is hidden).
export function Quotation() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const { data: l, error, loading } = useLoad(() => api.GET('/api/leads/{id}', { params: { path: { id } } }), [id]);
  if (loading && !l) return <Loading />;
  if (!l) return <ErrorBox msg={error} />;
  const product = l.details?.machineDescription;
  const price = l.details?.price;
  const ok = l.type === 'sale' && !!product && price != null;
  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <div className="flex flex-wrap gap-2 print:hidden">
        <Link to={`/leads/${l.id}`} className={btnGhost}>← Back to lead</Link>
        {ok && <button className={`${btnPrimary} ml-auto`} onClick={() => window.print()}>Print / save as PDF</button>}
      </div>
      {!ok ? (
        <Empty>{l.type !== 'sale' ? 'A quotation is only for Sale leads.' : 'Add the machine description and sale price in the lead details first.'}</Empty>
      ) : (
        <div id="receipt" className="rounded-xl border border-stone-200 bg-white p-6 sm:p-8">
          <img src="/logo.jpg" alt="Life Plus Medical Equipment" className="w-56 max-w-full" />
          <h1 className="mt-6 text-2xl font-semibold text-ink">Quotation</h1>
          <p className="text-sm text-stone-600">Date: {fmtDate(today())}</p>
          <div className="mt-6 text-sm">
            <p className="text-xs uppercase tracking-wide text-stone-500">To</p>
            <p className="font-medium">{l.name}</p>
            <p>{l.phone}</p>
          </div>
          <table className="mt-6 w-full text-left text-sm">
            <thead><tr className="border-b border-stone-300"><th className="py-2 font-semibold">Product</th><th className="py-2 text-right font-semibold">Price</th></tr></thead>
            <tbody><tr className="border-b border-stone-200"><td className="py-3">{product}</td><td className="py-3 text-right font-medium">{inr(price)}</td></tr></tbody>
          </table>
          <p className="mt-8 text-sm text-stone-600">Prepared by {user?.name}, Life Plus Medical Equipment, {user?.branch ? label(user.branch) : label(l.branch)}</p>
        </div>
      )}
    </div>
  );
}
