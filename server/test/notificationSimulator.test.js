import test from 'node:test';
import assert from 'node:assert/strict';
import { NotificationSimulator } from '../src/services/notificationSimulator.js';

test('flaky mode reușește după retry și returnează DELIVERED', async () => {
  const sim = new NotificationSimulator({ sleepImpl: async () => {} });
  const key = `test-flaky-${Date.now()}`;

  const res = await sim.sendTaskNotification(
    { type: 'TASK_UPDATED', taskId: 1, version: 1 },
    { simulateMode: 'flaky', idempotencyKey: key }
  );

  assert.equal(res.status, 'DELIVERED');
  assert.equal(res.deduplicated, false);
  assert.equal(res.attempts, 2);
});

test('același idempotencyKey întoarce răspuns deduplicat', async () => {
  const sim = new NotificationSimulator({ sleepImpl: async () => {} });
  const key = `test-idem-${Date.now()}`;

  const first = await sim.sendTaskNotification(
    { type: 'TASK_UPDATED', taskId: 1, version: 1 },
    { simulateMode: 'ok', idempotencyKey: key }
  );

  const second = await sim.sendTaskNotification(
    { type: 'TASK_UPDATED', taskId: 1, version: 1 },
    { simulateMode: 'ok', idempotencyKey: key }
  );

  assert.equal(first.status, 'DELIVERED');
  assert.equal(second.deduplicated, true);
  assert.equal(second.deliveredAt, first.deliveredAt);
});

test('timeout mode eșuează curat după epuizarea încercărilor', async () => {
  const sim = new NotificationSimulator({ sleepImpl: async () => {} });
  const key = `test-timeout-${Date.now()}`;

  const res = await sim.sendTaskNotification(
    { type: 'TASK_UPDATED', taskId: 1, version: 1 },
    { simulateMode: 'timeout', timeoutMs: 10, idempotencyKey: key }
  );

  assert.equal(res.status, 'FAILED');
  assert.equal(res.errorCode, 'TIMEOUT');
  assert.equal(res.attempts, 3);
});