// Per-interface settings. INTERFACE must match a key the API returns in /api/auth/me `interfaces`.
export const APP_TITLE = 'Operations';
export const INTERFACE = 'operations';

// One entry per screen. `any` = the user needs at least one of these permissions to see it.
export const NAV: { to: string; label: string; any: string[] }[] = [
  { to: '/tasks', label: 'My Tasks', any: ['tasks:read'] },
  { to: '/leads', label: 'Leads', any: ['leads:read'] },
  { to: '/customers', label: 'Customers', any: ['customers:read'] },
  { to: '/payments', label: 'Payments', any: ['payments:read'] },
  { to: '/commission', label: 'Commission', any: ['commission:read'] },
  { to: '/refunds', label: 'Refunds', any: ['refunds:read', 'refunds:request'] },
];
