const API_URL = process.env.API_URL || 'http://localhost:4000';
const TOTAL_REQUESTS = Number(process.env.REQUESTS || 120);
const CONCURRENCY = Number(process.env.CONCURRENCY || 20);
const EMAIL = process.env.TEST_EMAIL || 'lead@workspace.local';
const PASSWORD = process.env.TEST_PASSWORD || 'Parola123!';

function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Number(sorted[idx].toFixed(2));
}

async function getToken() {
  const res = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD })
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data.token || null;
}

async function runEndpoint(name, url, headers = {}) {
  const durations = [];
  let ok = 0;
  let failed = 0;
  let nextIndex = 0;

  const startedAt = performance.now();

  async function worker() {
    while (true) {
      const idx = nextIndex;
      nextIndex += 1;
      if (idx >= TOTAL_REQUESTS) break;

      const t0 = performance.now();
      try {
        const res = await fetch(url, { headers });
        await res.arrayBuffer();
        durations.push(performance.now() - t0);
        if (res.ok) ok += 1;
        else failed += 1;
      } catch {
        durations.push(performance.now() - t0);
        failed += 1;
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  const elapsedSec = (performance.now() - startedAt) / 1000;

  return {
    endpoint: name,
    totalRequests: TOTAL_REQUESTS,
    concurrency: CONCURRENCY,
    ok,
    failed,
    rps: Number((TOTAL_REQUESTS / Math.max(elapsedSec, 0.001)).toFixed(2)),
    latencyMs: {
      p50: percentile(durations, 50),
      p95: percentile(durations, 95),
      p99: percentile(durations, 99)
    }
  };
}

async function run() {
  const token = await getToken();
  const healthReport = await runEndpoint('GET /api/health', `${API_URL}/api/health`);
  const reports = [healthReport];

  if (token) {
    const tasksReport = await runEndpoint(
      'GET /api/boards/1/tasks',
      `${API_URL}/api/boards/1/tasks?page=1&pageSize=10`,
      { Authorization: `Bearer ${token}` }
    );
    reports.push(tasksReport);
  }

  console.log(JSON.stringify(reports, null, 2));
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});