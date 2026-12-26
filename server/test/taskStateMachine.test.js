import test from 'node:test';
import assert from 'node:assert/strict';
import { TASK_STATES, validateTaskTransition } from '../src/domain/taskStateMachine.js';

test('TASK_STATES conține toate stările așteptate', () => {
  assert.deepEqual(TASK_STATES, ['BACKLOG', 'IN_PROGRESS', 'IN_REVIEW', 'DONE']);
});

test('permite tranzițiile valide conform STA', () => {
  const res = validateTaskTransition({
    currentStatus: 'BACKLOG',
    nextStatus: 'IN_PROGRESS',
    memberRole: 'MEMBER'
  });

  assert.equal(res.ok, true);
  assert.equal(res.noop, false);
});

test('tratează tranziția în aceeași stare ca noop', () => {
  const res = validateTaskTransition({
    currentStatus: 'IN_PROGRESS',
    nextStatus: 'IN_PROGRESS',
    memberRole: 'MEMBER'
  });

  assert.equal(res.ok, true);
  assert.equal(res.noop, true);
});

test('blochează tranzițiile interzise (ex. BACKLOG -> DONE)', () => {
  const res = validateTaskTransition({
    currentStatus: 'BACKLOG',
    nextStatus: 'DONE',
    memberRole: 'LEAD'
  });

  assert.equal(res.ok, false);
  assert.equal(res.code, 'FORBIDDEN_TRANSITION');
});

test('cere rol LEAD pentru IN_REVIEW -> DONE', () => {
  const memberRes = validateTaskTransition({
    currentStatus: 'IN_REVIEW',
    nextStatus: 'DONE',
    memberRole: 'MEMBER'
  });
  assert.equal(memberRes.ok, false);
  assert.equal(memberRes.code, 'ROLE_FORBIDDEN_TRANSITION');

  const leadRes = validateTaskTransition({
    currentStatus: 'IN_REVIEW',
    nextStatus: 'DONE',
    memberRole: 'LEAD'
  });
  assert.equal(leadRes.ok, true);
  assert.equal(leadRes.noop, false);
});

test('respinge stările invalide', () => {
  const res = validateTaskTransition({
    currentStatus: 'UNKNOWN',
    nextStatus: 'DONE',
    memberRole: 'LEAD'
  });

  assert.equal(res.ok, false);
  assert.equal(res.code, 'INVALID_STATE');
});