/**
 * Sample credentials for BOOKNOVA login forms (local development & walkthroughs).
 * Mirrors accounts seeded by `python backend/manage.py seed_portal_accounts`.
 */
export const SAMPLE_LOGIN_CREDENTIALS = {
  customer: {
    label: 'Sample Reader',
    email: 'reader@booknova.in',
    password: 'BookNovaReader@2026',
    name: 'Aarav Mehta',
  },
  vendor: {
    label: 'Vendor Admin',
    email: 'vendor@gmail.com',
    password: 'vendor@1234',
    name: 'Meera Iyer',
    storeName: 'Leaf & Spine Press',
  },
  super_admin: {
    label: 'Super Admin',
    email: 'superadmin@gmail.com',
    password: 'superadmin@1234',
    name: 'Vikramaditya Rao',
    storeName: 'BOOKNOVA HQ',
  },
};
