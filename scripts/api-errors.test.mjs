import assert from 'node:assert/strict';
import test from 'node:test';
import { apiErrorMessage, bannerErrorMessage, checkoutErrorMessage } from '../src/services/apiErrors.js';

const failed = (status, data) => ({ response: { status, data } });

test('API errors extract useful text from each supported response shape', () => {
  for (const data of ['Check the amount.', { message: 'Check the amount.' }, { detail: 'Check the amount.' }, { error: 'Check the amount.' }]) {
    assert.equal(apiErrorMessage(failed(400, data), 'fallback'), 'Check the amount.');
  }
  assert.equal(apiErrorMessage(failed(400, { message: 'Bad Request', error: 'Check the amount.' }), 'fallback'), 'Check the amount.');
});

test('API errors replace generic status labels, objects and HTML with the safe fallback', () => {
  for (const data of ['Not Found', '<html>Proxy error</html>', { error: 'Internal Server Error' }, {}, null, { message: { sql: 'private' } }]) {
    assert.equal(apiErrorMessage(failed(404, data), 'fallback'), 'fallback');
  }
  assert.equal(apiErrorMessage(new Error('Network error'), 'fallback'), 'fallback');
});

test('missing bank transfer routes produce an actionable checkout message in both checkout flows', () => {
  for (const status of [404, 405]) {
    assert.match(checkoutErrorMessage(failed(status, { error: 'Not Found' }), 'BANK_TRANSFER'), /Bank transfer checkout is temporarily unavailable/);
  }
  assert.equal(checkoutErrorMessage(failed(409, { message: 'Prices changed. Review your total.' }), 'BANK_TRANSFER'), 'Prices changed. Review your total.');
  assert.equal(checkoutErrorMessage(failed(400, { error: 'Customer name is required' }), 'COD'), 'Customer name is required');
});

test('banner errors distinguish session, authorization, missing release and upload configuration', () => {
  assert.match(bannerErrorMessage(failed(401)), /session has expired/);
  assert.match(bannerErrorMessage(failed(403)), /administrator account is required/);
  assert.match(bannerErrorMessage(failed(404)), /backend banner update must be deployed/);
  assert.equal(bannerErrorMessage(failed(503, { error: 'Image storage is not configured.' }), 'upload'), 'Image storage is not configured.');
  assert.equal(bannerErrorMessage(failed(413, { error: 'Image must be 15 MB or smaller.' }), 'upload'), 'Image must be 15 MB or smaller.');
  assert.match(bannerErrorMessage(new Error('Network error')), /Could not load.*Please try again/);
});
