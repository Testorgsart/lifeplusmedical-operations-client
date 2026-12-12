import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { useAuth } from './auth';
import { Layout } from './components/Layout';
import { INTERFACE } from './config';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { ConvertLead } from './pages/ConvertLead';
import { LeadDetail } from './pages/LeadDetail';
import { Leads } from './pages/Leads';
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
        <Route path="leads/:id/convert" element={<ConvertLead />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
