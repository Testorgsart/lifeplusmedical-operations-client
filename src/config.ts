// Per-interface settings. INTERFACE must match a key the API returns in /api/auth/me `interfaces`.
export const APP_TITLE = 'Operations';
export const INTERFACE = 'operations';

// One entry per screen. `any` = the user needs at least one of these permissions to see it.
export const NAV: { to: string; label: string; any: string[] }[] = [
  { to: '/', label: 'Dashboard', any: ['tasks:read'] },
  { to: '/leads', label: 'Leads', any: ['leads:read'] },
  { to: '/rentals', label: 'Rentals', any: ['customers:read'] },
  { to: '/sleep-studies', label: 'Sleep Studies', any: ['customers:read'] },
  { to: '/sales', label: 'Sales', any: ['customers:read'] },
  { to: '/returns', label: 'Returned', any: ['customers:read'] },
  { to: '/tasks', label: 'Tasks', any: ['tasks:read'] },
  { to: '/payments', label: 'Payments', any: ['payments:read'] },
  { to: '/refunds', label: 'Refunds', any: ['refunds:read', 'refunds:request'] },
  { to: '/commission', label: 'Commission', any: ['commission:read'] },
];
