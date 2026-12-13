import { useSyncExternalStore } from 'react';
import { getSessionSnapshot, subscribeSession } from './checkoutAuth';

const noSession = { token: null, revision: 0 };

export default function useSessionToken() {
  return useSyncExternalStore(subscribeSession, getSessionSnapshot, () => noSession);
}
