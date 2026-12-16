import test from 'node:test';
import assert from 'node:assert/strict';
import { sortOrders } from '../src/services/orderSort.js';

const sampleOrders = [
  { id: 47, orderDate: '2026-12-16T22:30:00', totalAmount: 7800, status: 'PENDING' },
  { id: 48, orderDate: '2026-12-16T22:45:00', totalAmount: 3200, status: 'DELIVERED' },
  { id: 45, orderDate: '2026-12-15T10:00:00', totalAmount: 9500, status: 'PROCESSING' },
  { id: 46, orderDate: '2026-12-16T22:45:00', totalAmount: 3200, status: 'CANCELLED' },
];

test('sortOrders defaults to newest first with higher ID breaking date ties', () => {
  assert.deepEqual(sortOrders(sampleOrders).map(o => o.id), [48, 46, 47, 45]);
  assert.deepEqual(sortOrders(sampleOrders, 'newest').map(o => o.id), [48, 46, 47, 45]);
});

test('sortOrders supports oldest, total high-to-low, total low-to-high, and status', () => {
  assert.deepEqual(sortOrders(sampleOrders, 'oldest').map(o => o.id), [45, 47, 46, 48]);
  assert.deepEqual(sortOrders(sampleOrders, 'total_desc').map(o => o.id), [45, 47, 48, 46]);
  assert.deepEqual(sortOrders(sampleOrders, 'total_asc').map(o => o.id), [48, 46, 47, 45]);
  assert.deepEqual(sortOrders(sampleOrders, 'status').map(o => o.id), [47, 45, 48, 46]);
});

test('sortOrders does not mutate input array and handles empty/invalid input', () => {
  const original = sampleOrders.map(o => o.id);
  sortOrders(sampleOrders, 'total_desc');
  assert.deepEqual(sampleOrders.map(o => o.id), original);
  assert.deepEqual(sortOrders([]), []);
  assert.deepEqual(sortOrders(null), []);
});
