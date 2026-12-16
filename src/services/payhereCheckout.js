export const ALLOWED_PAYHERE_CHECKOUT_URLS = Object.freeze([
  'https://sandbox.payhere.lk/pay/checkout',
  'https://www.payhere.lk/pay/checkout',
]);

const REQUIRED_CHECKOUT_FIELDS = ['merchant_id', 'order_id', 'amount', 'currency', 'hash'];

/** Parses the numeric orderId safely even if PayHere appends ?order_id=... onto return_url. */
export function parsePayHereReturnOrderId(rawId) {
  if (typeof rawId !== 'string') return null;
  const cleaned = rawId.split('?')[0].trim();
  const parsed = Number(cleaned);
  return /^\d{1,18}$/.test(cleaned) && Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

/** An availability response belongs only to the account that requested it. */
export function payhereAvailabilityForSession(session, result) {
  if (!session?.token || result?.token !== session.token || result.revision !== session.revision
      || result.available !== true || typeof result.sandbox !== 'boolean') {
    return { available: false, sandbox: null };
  }
  return { available: true, sandbox: result.sandbox };
}

/** Validates the server-signed PayHere checkout payload before leaving the storefront. */
export function validatePayHereCheckoutStart(data) {
  const orderId = typeof data?.orderId === 'number'
    ? data.orderId
    : typeof data?.orderId === 'string' && /^\d{1,18}$/.test(data.orderId)
      ? Number(data.orderId)
      : Number.NaN;
  if (!Number.isSafeInteger(orderId) || orderId <= 0
      || typeof data?.paymentReference !== 'string' || !data.paymentReference.trim()) {
    throw new Error('PayHere order response is incomplete. Check My orders before trying again.');
  }
  if (data.checkoutUrl != null) {
    if (typeof data.checkoutUrl !== 'string' || !ALLOWED_PAYHERE_CHECKOUT_URLS.includes(data.checkoutUrl)) {
      throw new Error('PayHere checkout address is invalid. Check My orders before trying again.');
    }
    const fields = data.fields;
    if (!fields || typeof fields !== 'object' || Array.isArray(fields)) {
      throw new Error('PayHere checkout payload is incomplete. Check My orders before trying again.');
    }
    for (const key of REQUIRED_CHECKOUT_FIELDS) {
      if (typeof fields[key] !== 'string' || !fields[key].trim()) {
        throw new Error('PayHere checkout signature is incomplete. Check My orders before trying again.');
      }
    }
  }
  return data;
}

/** Submits server-signed PayHere fields to PayHere's hosted Checkout API via standard form POST. */
export function submitPayHereCheckoutForm(checkoutUrl, fields) {
  if (!ALLOWED_PAYHERE_CHECKOUT_URLS.includes(checkoutUrl)) {
    throw new Error('PayHere checkout address is invalid. Check My orders before trying again.');
  }
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = checkoutUrl;
  form.style.display = 'none';
  for (const [name, value] of Object.entries(fields || {})) {
    if (value == null) continue;
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = String(value);
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}
