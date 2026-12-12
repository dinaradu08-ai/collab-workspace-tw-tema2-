export const TASK_STATES = ['BACKLOG', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'];

const ALLOWED_TRANSITIONS = new Map([
  ['BACKLOG', new Set(['IN_PROGRESS'])],
  ['IN_PROGRESS', new Set(['BACKLOG', 'IN_REVIEW'])],
  ['IN_REVIEW', new Set(['IN_PROGRESS', 'DONE'])],
  ['DONE', new Set(['IN_REVIEW'])]
]);

const LEAD_ONLY_TRANSITIONS = new Set([
  'IN_REVIEW->DONE'
]);

export function validateTaskTransition({ currentStatus, nextStatus, memberRole }) {
  if (!TASK_STATES.includes(currentStatus) || !TASK_STATES.includes(nextStatus)) {
    return {
      ok: false,
      code: 'INVALID_STATE',
      message: 'Starea sarcinii este invalidă.'
    };
  }

  if (currentStatus === nextStatus) {
    return {
      ok: true,
      noop: true,
      message: 'Sarcina se află deja în starea solicitată.'
    };
  }

  const allowedNext = ALLOWED_TRANSITIONS.get(currentStatus);
  if (!allowedNext || !allowedNext.has(nextStatus)) {
    return {
      ok: false,
      code: 'FORBIDDEN_TRANSITION',
      message: `Tranziția de la ${currentStatus} la ${nextStatus} nu este permisă.`
    };
  }

  const transitionKey = `${currentStatus}->${nextStatus}`;
  if (LEAD_ONLY_TRANSITIONS.has(transitionKey) && memberRole !== 'LEAD') {
    return {
      ok: false,
      code: 'ROLE_FORBIDDEN_TRANSITION',
      message: `Doar rolul LEAD poate muta o sarcină din ${currentStatus} în ${nextStatus}.`
    };
  }

  return { ok: true, noop: false };
}