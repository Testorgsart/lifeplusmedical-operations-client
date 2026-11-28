import { useAuth } from '../auth';

// Placeholder. Replace with the first screen from PLAN.md › Screens.
export function Home() {
  const { user } = useAuth();
  return <p>Signed in as {user?.name}. Build screens from PLAN.md.</p>;
}
