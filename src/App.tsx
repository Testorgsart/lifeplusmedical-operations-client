import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { useAuth } from './auth';
import { Layout } from './components/Layout';
import { INTERFACE } from './config';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { ConvertLead } from './pages/ConvertLead';
import { LeadDetail } from './pages/LeadDetail';
import { Leads } from './pages/Leads';
import { CustomerDetail } from './pages/CustomerDetail';
import { Quotation } from './pages/Quotation';
import { Rentals } from './pages/Rentals';
import { Returns } from './pages/Returns';
import { ReturnMachine } from './pages/ReturnMachine';
import { Sales } from './pages/Sales';
import { SleepStudies } from './pages/SleepStudies';
import { PaymentReceipt } from './pages/PaymentReceipt';
import { Payments } from './pages/Payments';
import { RecordPayment } from './pages/RecordPayment';
import { Commission } from './pages/Commission';
import { NewRefund } from './pages/NewRefund';
import { Refunds } from './pages/Refunds';
import { Tasks } from './pages/Tasks';

export function App() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Login />;
  // UI check only, for a friendly message. The API enforces access on every request regardless.
  if (!user.interfaces.includes(INTERFACE)) {
    return <p className="p-6">Your account does not have access to this interface. Ask an admin.</p>;
  }
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
        <Route path="tasks" element={<Tasks />} />
        <Route path="leads" element={<Leads />} />
        <Route path="leads/:id" element={<LeadDetail />} />
        <Route path="leads/:id/quotation" element={<Quotation />} />
        <Route path="leads/:id/convert" element={<ConvertLead />} />
        <Route path="rentals" element={<Rentals />} />
        <Route path="rentals/:id/return" element={<ReturnMachine />} />
        <Route path="sleep-studies" element={<SleepStudies />} />
        <Route path="sales" element={<Sales />} />
        <Route path="returns" element={<Returns />} />
        <Route path="customers" element={<Navigate to="/rentals" replace />} />
        <Route path="customers/:type/:id" element={<CustomerDetail />} />
        <Route path="commission" element={<Commission />} />
        <Route path="refunds" element={<Refunds />} />
        <Route path="refunds/new" element={<NewRefund />} />
        <Route path="payments" element={<Payments />} />
        <Route path="payments/new" element={<RecordPayment />} />
        <Route path="payments/:id" element={<PaymentReceipt />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
