import assert from 'node:assert/strict';
import test from 'node:test';
import { bankTransferTotals } from '../src/content/bankTransferPricing.js';

test('bank discount applies after coupon and leaves delivery unchanged', () => {
  assert.deepEqual(bankTransferTotals(5800, 580, 400), { bankTransferDiscount: 261, total: 5359 });
});

test('bank discount rounds half cents up and works with free delivery', () => {
  assert.deepEqual(bankTransferTotals(0.10, 0, 0), { bankTransferDiscount: 0.01, total: 0.09 });
});
