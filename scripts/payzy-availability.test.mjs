import test from 'node:test';
import assert from 'node:assert/strict';
import { clearSessionToken, getSessionSnapshot, getSessionToken, setSessionToken, subscribeSession } from '../src/services/checkoutAuth.js';
import { payzyAvailabilityForSession } from '../src/services/payzyAvailability.js';

test('admin availability cannot carry over to another account or a guest', () => {
  const adminCheck = { token: 'admin-session', revision: 1, available: true, testMode: 'on' };
  assert.deepEqual(payzyAvailabilityForSession({ token: 'admin-session', revision: 1 }, adminCheck), { available: true, testMode: 'on' });
  assert.deepEqual(payzyAvailabilityForSession({ token: 'customer-session', revision: 2 }, adminCheck), { available: false, testMode: null });
  assert.deepEqual(payzyAvailabilityForSession({ token: null, revision: 3 }, adminCheck), { available: false, testMode: null });
  assert.deepEqual(payzyAvailabilityForSession({ token: 'admin-session', revision: 4 }, adminCheck), { available: false, testMode: null });
  assert.deepEqual(payzyAvailabilityForSession({ token: 'customer-session', revision: 2 }, { token: 'customer-session', revision: 2, available: false, testMode: null }), { available: false, testMode: null });
});

test('Payzy stays unavailable until the backend identifies sandbox or live mode', () => {
  const session = { token: 'admin-session', revision: 1 };
  assert.deepEqual(payzyAvailabilityForSession(session, { ...session, available: true }), { available: false, testMode: null });
  assert.deepEqual(payzyAvailabilityForSession(session, { ...session, available: true, testMode: 'off' }), { available: true, testMode: 'off' });
});

test('login, account switching, logout, and another-tab changes notify mounted checkout', () => {
  const previousWindow = globalThis.window;
  const previousStorage = globalThis.localStorage;
  const values = new Map();
  globalThis.window = new EventTarget();
  globalThis.localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
  const sessions = [];
  try {
    const unsubscribe = subscribeSession(() => sessions.push(getSessionToken()));
    setSessionToken('admin-session');
    const firstAdminRevision = getSessionSnapshot().revision;
    setSessionToken('customer-session');
    clearSessionToken();
    setSessionToken('admin-session');
    assert.ok(getSessionSnapshot().revision > firstAdminRevision, 'returning to the same admin account must refresh availability');
    clearSessionToken();
    values.set('token', 'other-tab-session');
    const storageEvent = new Event('storage');
    Object.defineProperty(storageEvent, 'key', { value: 'token' });
    window.dispatchEvent(storageEvent);
    assert.deepEqual(sessions, ['admin-session', 'customer-session', null, 'admin-session', null, 'other-tab-session']);
    unsubscribe();
  } finally {
    globalThis.window = previousWindow;
    globalThis.localStorage = previousStorage;
  }
});
