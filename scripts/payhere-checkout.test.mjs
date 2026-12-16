import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALLOWED_PAYHERE_CHECKOUT_URLS,
  parsePayHereReturnOrderId,
  payhereAvailabilityForSession,
  validatePayHereCheckoutStart,
} from '../src/services/payhereCheckout.js';

test('PayHere availability is strictly scoped to the requesting session and requires boolean sandbox flag', () => {
  const adminCheck = { token: 'admin-session', revision: 1, available: true, sandbox: true };
  assert.deepEqual(
    payhereAvailabilityForSession({ token: 'admin-session', revision: 1 }, adminCheck),
    { available: true, sandbox: true },
  );
  assert.deepEqual(
    payhereAvailabilityForSession({ token: 'customer-session', revision: 2 }, adminCheck),
    { available: false, sandbox: null },
  );
  assert.deepEqual(
    payhereAvailabilityForSession({ token: null, revision: 3 }, adminCheck),
    { available: false, sandbox: null },
  );
  assert.deepEqual(
    payhereAvailabilityForSession({ token: 'admin-session', revision: 1 }, { token: 'admin-session', revision: 1, available: true }),
    { available: false, sandbox: null },
  );
  assert.deepEqual(
    payhereAvailabilityForSession({ token: 'customer-session', revision: 2 }, { token: 'customer-session', revision: 2, available: true, sandbox: false }),
    { available: true, sandbox: false },
  );
});

test('validatePayHereCheckoutStart accepts official sandbox and live checkout URLs with signed fields', () => {
  const validFields = {
    merchant_id: '1220000',
    order_id: 'SKPH-abc-123',
    amount: '3900.00',
    currency: 'LKR',
    hash: 'ABCDEF1234567890ABCDEF1234567890',
  };
  for (const checkoutUrl of ALLOWED_PAYHERE_CHECKOUT_URLS) {
    const payload = { orderId: 45, paymentReference: 'SKPH-abc-123', checkoutUrl, fields: validFields };
    assert.equal(validatePayHereCheckoutStart(payload), payload);
  }
  const alreadyProcessed = { orderId: 45, paymentReference: 'SKPH-abc-123', checkoutUrl: null, fields: {} };
  assert.equal(validatePayHereCheckoutStart(alreadyProcessed), alreadyProcessed);
});

test('validatePayHereCheckoutStart rejects untrusted hosts, HTTP URLs, and missing signature fields', () => {
  const validFields = {
    merchant_id: '1220000',
    order_id: 'SKPH-abc-123',
    amount: '3900.00',
    currency: 'LKR',
    hash: 'ABCDEF1234567890ABCDEF1234567890',
  };
  assert.throws(
    () => validatePayHereCheckoutStart({ orderId: 45, paymentReference: 'SKPH-1', checkoutUrl: 'https://evil.example/pay/checkout', fields: validFields }),
    /checkout address is invalid/,
  );
  assert.throws(
    () => validatePayHereCheckoutStart({ orderId: 45, paymentReference: 'SKPH-1', checkoutUrl: 'http://sandbox.payhere.lk/pay/checkout', fields: validFields }),
    /checkout address is invalid/,
  );
  assert.throws(
    () => validatePayHereCheckoutStart({ orderId: 45, paymentReference: 'SKPH-1', checkoutUrl: 'https://payhere.lk/pay/checkout', fields: validFields }),
    /checkout address is invalid/,
  );
  assert.throws(
    () => validatePayHereCheckoutStart({ orderId: 45, paymentReference: 'SKPH-1', checkoutUrl: 'https://sandbox.payhere.lk/pay/checkout', fields: { ...validFields, hash: '' } }),
    /signature is incomplete/,
  );
  assert.throws(
    () => validatePayHereCheckoutStart({ orderId: 0, paymentReference: 'SKPH-1', checkoutUrl: null, fields: {} }),
    /order response is incomplete/,
  );
});

test('parsePayHereReturnOrderId handles normal and double-query PayHere redirects safely', () => {
  assert.equal(parsePayHereReturnOrderId('45'), 45);
  assert.equal(parsePayHereReturnOrderId('45?order_id=SKPH-abc-123'), 45);
  assert.equal(parsePayHereReturnOrderId('0'), null);
  assert.equal(parsePayHereReturnOrderId('abc'), null);
  assert.equal(parsePayHereReturnOrderId(null), null);
});
