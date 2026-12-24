const DEFAULT_TIMEOUT_MS = 300;
const MAX_RETRIES = 2;
const DEDUP_TTL_MS = 5 * 60 * 1000;

export class NotificationSimulator {
  constructor({ fetchImpl = null, sleepImpl = null, nowImpl = () => Date.now() } = {}) {
    this.fetchImpl = fetchImpl;
    this.sleepImpl = sleepImpl || ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.nowImpl = nowImpl;
    this.dedupCache = new Map();
  }

  _pruneDedup() {
    const now = this.nowImpl();
    for (const [key, entry] of this.dedupCache.entries()) {
      if (entry.expiresAt <= now) {
        this.dedupCache.delete(key);
      }
    }
  }

  async sendTaskNotification(payload, options = {}) {
    const idempotencyKey = options.idempotencyKey || payload.eventId || `${payload.type}:${payload.taskId}:${payload.version}`;
    this._pruneDedup();

    const cached = this.dedupCache.get(idempotencyKey);
    if (cached) {
      return { ...cached.result, deduplicated: true };
    }

    const mode = options.simulateMode || 'ok'; // 'ok' | 'timeout' | 'rate_limit' | 'error' | 'flaky'
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    let attempts = 0;

    while (attempts <= MAX_RETRIES) {
      attempts += 1;
      try {
        const result = await this._attemptDelivery(payload, { mode, attempt: attempts, timeoutMs });
        const finalResult = {
          status: 'DELIVERED',
          provider: 'local-webhook-simulator',
          idempotencyKey,
          attempts,
          deduplicated: false,
          deliveredAt: new Date(this.nowImpl()).toISOString(),
          ...result
        };
        this.dedupCache.set(idempotencyKey, {
          result: finalResult,
          expiresAt: this.nowImpl() + DEDUP_TTL_MS
        });
        return finalResult;
      } catch (err) {
        const retryable = err.retryable === true && attempts <= MAX_RETRIES;
        if (!retryable) {
          return {
            status: 'FAILED',
            provider: 'local-webhook-simulator',
            idempotencyKey,
            attempts,
            deduplicated: false,
            errorCode: err.code || 'DELIVERY_FAILED',
            message: err.message
          };
        }
        await this.sleepImpl(50 * attempts);
      }
    }
  }

  async _attemptDelivery(payload, { mode, attempt, timeoutMs }) {
    if (this.fetchImpl) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await this.fetchImpl(payload, { signal: controller.signal, attempt });
        if (!res.ok) {
          const err = new Error(`Simulator HTTP ${res.status}`);
          err.code = res.status === 429 ? 'RATE_LIMIT' : 'UPSTREAM_ERROR';
          err.retryable = res.status === 429 || res.status >= 500;
          throw err;
        }
        return await res.json();
      } catch (err) {
        if (err.name === 'AbortError') {
          const timeoutErr = new Error('Simulator timeout');
          timeoutErr.code = 'TIMEOUT';
          timeoutErr.retryable = true;
          throw timeoutErr;
        }
        throw err;
      } finally {
        clearTimeout(timer);
      }
    }

    if (mode === 'timeout') {
      await this.sleepImpl(timeoutMs + 50);
      const err = new Error('Simulator timeout');
      err.code = 'TIMEOUT';
      err.retryable = true;
      throw err;
    }

    if (mode === 'rate_limit') {
      const err = new Error('Rate limit atins (429)');
      err.code = 'RATE_LIMIT';
      err.retryable = true;
      throw err;
    }

    if (mode === 'error') {
      const err = new Error('Eroare temporară simulator (500)');
      err.code = 'UPSTREAM_ERROR';
      err.retryable = true;
      throw err;
    }

    if (mode === 'flaky' && attempt === 1) {
      const err = new Error('Eșec tranzitoriu la prima încercare');
      err.code = 'UPSTREAM_ERROR';
      err.retryable = true;
      throw err;
    }

    return { accepted: true, event: payload.type || 'TASK_EVENT' };
  }
}

export const notificationSimulator = new NotificationSimulator();