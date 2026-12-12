import { Navigate } from 'react-router';
import { useAuth } from '../auth';
import { NAV } from '../config';

// Lands on the first screen the user may open (refund pickup staff go straight to New refund).
export function Home() {
  const { user } = useAuth();
  const first = NAV.find((n) => n.any.some((p) => user?.permissions.includes(p)));
  return first ? <Navigate to={first.to} replace /> : <p>Your account has no screens in this interface yet. Ask an admin.</p>;
}
