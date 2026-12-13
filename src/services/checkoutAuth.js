// Browser checks guide the customer. The API validates the session and account.
export function getSessionToken(storage = localStorage) {
  const token = storage.getItem('token')?.trim().replace(/^"|"$/g, '');
  return token && !['undefined', 'null'].includes(token) ? token : null;
}

const SESSION_CHANGED = 'sekkin:session-changed';
let sessionSnapshot = { token: null, revision: 0 };

export function getSessionSnapshot() {
  const token = getSessionToken();
  if (token !== sessionSnapshot.token) sessionSnapshot = { token, revision: sessionSnapshot.revision + 1 };
  return sessionSnapshot;
}

function announceSessionChange() {
  sessionSnapshot = { token: getSessionToken(), revision: sessionSnapshot.revision + 1 };
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(SESSION_CHANGED));
}

export function setSessionToken(token) {
  localStorage.setItem('token', token);
  announceSessionChange();
}

export function clearSessionToken() {
  localStorage.removeItem('token');
  announceSessionChange();
}

export function subscribeSession(listener) {
  const onStorage = event => {
    if (event.key === 'token' || event.key === null) {
      sessionSnapshot = { token: getSessionToken(), revision: sessionSnapshot.revision + 1 };
      listener();
    }
  };
  const onFocus = () => {
    getSessionSnapshot();
    listener();
  };
  window.addEventListener(SESSION_CHANGED, listener);
  window.addEventListener('storage', onStorage);
  window.addEventListener('focus', onFocus);
  return () => {
    window.removeEventListener(SESSION_CHANGED, listener);
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('focus', onFocus);
  };
}

export function readCheckoutIntent(value) {
  const productId = Number(value?.productId);
  const quantity = Number(value?.quantity);
  return Number.isSafeInteger(productId) && productId > 0 && Number.isSafeInteger(quantity) && quantity > 0
    ? { productId, quantity } : null;
}

export function checkoutLoginState(product, quantity = 1) {
  const checkout = readCheckoutIntent({ productId: product.id, quantity });
  return { from: checkout ? `/product/${checkout.productId}` : '/', checkout, loginRequired: true };
}

// Only store routes may be used after authentication; never accept an external redirect.
export function getLoginReturn(state) {
  const from = typeof state?.from === 'string' && /^\/(?:checkout|product\/[1-9]\d*)$/.test(state.from) ? state.from : '/';
  const checkout = readCheckoutIntent(state?.checkout);
  return { to: from, state: checkout && from === `/product/${checkout.productId}` ? { checkout } : null };
}
