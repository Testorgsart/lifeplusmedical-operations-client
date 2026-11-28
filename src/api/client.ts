// Typed API client. Types come from the backend's openapi.json: run `pnpm gen:api` after the backend changes.
// Usage: const { data, error } = await api.GET('/api/auth/me');
import createClient from 'openapi-fetch';
import type { paths } from './schema';

export const api = createClient<paths>({ baseUrl: '', credentials: 'include' });
