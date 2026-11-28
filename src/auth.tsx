import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from './api/client';

type Me = NonNullable<Awaited<ReturnType<typeof fetchMe>>>;
type Auth = {
  user: Me | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<string | null>; // error message, or null on success
  logout: () => Promise<void>;
};

async function fetchMe() {
  const { data } = await api.GET('/api/auth/me');
  return data ?? null;
}

const Ctx = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMe().then(setUser).finally(() => setLoading(false));
  }, []);

  async function login(username: string, password: string) {
    const { data, response } = await api.POST('/api/auth/login', { body: { username, password } });
    if (data) {
      setUser(data);
      return null;
    }
    return response.status === 423 ? 'Account locked for 15 minutes after repeated failures.' : 'Wrong username or password.';
  }

  async function logout() {
    await api.POST('/api/auth/logout');
    setUser(null);
  }

  return <Ctx.Provider value={{ user, loading, login, logout }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx)!;
