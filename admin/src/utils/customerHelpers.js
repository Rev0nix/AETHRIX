/**
 * Pure customer-directory helpers for Spark-compatible direct Firestore reads.
 * Keeps PII strictly minimized to the fields displayed in Customers.jsx.
 */

export const ALLOWED_CUSTOMER_FIELDS = Object.freeze([
  '_id',
  'id',
  'name',
  'email',
  'role',
  'isActive',
  'createdAt',
]);

// Account enable/disable requires server-side Firebase Admin SDK (adminUpdateUser).
// Keep disabled on Spark so the UI never fakes a client-side privilege mutation.
export const ACCOUNT_ACCESS_TOGGLE_ENABLED = false;
export const ACCOUNT_ACCESS_DISABLED_REASON =
  'Account enable/disable requires a deployed server-side function.';

export function toIsoDateString(val) {
  if (!val) return null;
  if (typeof val === 'string') return val;
  if (typeof val.toDate === 'function') return val.toDate().toISOString();
  if (typeof val._seconds === 'number') return new Date(val._seconds * 1000).toISOString();
  if (typeof val.seconds === 'number') return new Date(val.seconds * 1000).toISOString();
  if (val instanceof Date) return val.toISOString();
  return null;
}

/**
 * Projects a Firestore `users/{uid}` document into the minimal approved display shape.
 * Never spreads the source document, preventing unnecessary PII exposure in state.
 */
export function projectCustomerDocument(id, data) {
  if (!id || !data || typeof data !== 'object') return null;
  return {
    _id: String(id),
    id: String(id),
    name: typeof data.name === 'string' ? data.name : '',
    email: typeof data.email === 'string' ? data.email : '',
    role: data.role === 'admin' ? 'admin' : 'customer',
    isActive: data.isActive !== false,
    createdAt: toIsoDateString(data.createdAt),
  };
}

/**
 * Projects an array of Firestore document snapshots into `{ users, total }`.
 */
export function projectCustomerList(docs) {
  const list = Array.isArray(docs) ? docs : [];
  const users = list
    .map((snap) => {
      if (!snap) return null;
      const data = typeof snap.data === 'function' ? snap.data() : snap.data;
      return projectCustomerDocument(snap.id, data);
    })
    .filter(Boolean);
  return { users, total: users.length };
}

/**
 * Derives the display state for the Customers page table.
 */
export function getCustomersViewState({ loading = false, error = '', users = [] } = {}) {
  if (loading) return 'loading';
  if (error) return 'error';
  if (!Array.isArray(users) || users.length === 0) return 'empty';
  return 'ready';
}

/**
 * Guards the Account Access toggle so no client-side update is triggered
 * while server-side `adminUpdateUser` is unavailable.
 */
export function resolveAccountAccessToggleAction({
  enabled = ACCOUNT_ACCESS_TOGGLE_ENABLED,
  togglingId = '',
  uid = '',
} = {}) {
  if (!enabled) {
    return { allowed: false, reason: ACCOUNT_ACCESS_DISABLED_REASON };
  }
  if (!uid) {
    return { allowed: false, reason: 'Missing user identifier.' };
  }
  if (togglingId) {
    return { allowed: false, reason: 'Another account update is in progress.' };
  }
  return { allowed: true, reason: '' };
}
