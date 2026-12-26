import WebSocket from 'ws';

const API_URL = process.env.API_URL || 'http://localhost:4000';
const WS_URL = API_URL.replace(/^http/, 'ws');
const CLIENT_COUNT = Number(process.env.CLIENTS || 20);
const PROJECT_ID = Number(process.env.PROJECT_ID || 1);
const EMAIL = process.env.TEST_EMAIL || 'lead@workspace.local';
const PASSWORD = process.env.TEST_PASSWORD || 'Parola123!';

function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Number(sorted[idx].toFixed(2));
}

async function login() {
  const res = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD })
  });
  const data = await res.json();
  if (!res.ok || !data.token) {
    throw new Error(`Login eșuat: ${data.message || res.status}`);
  }
  return data.token;
}

async function run() {
  const token = await login();
  const rtts = [];
  const sockets = [];
  let connectedCount = 0;
  let subscribedCount = 0;
  let errors = 0;

  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (connectedCount === 0) {
        reject(new Error('Niciun client WS nu s-a conectat în 8s.'));
      } else {
        resolve();
      }
    }, 8000);

    for (let i = 0; i < CLIENT_COUNT; i += 1) {
      const ws = new WebSocket(`${WS_URL}/ws?token=${encodeURIComponent(token)}`);
      sockets.push(ws);
      let pingSentAt = 0;

      ws.on('open', () => {
        connectedCount += 1;
        ws.send(JSON.stringify({ type: 'SUBSCRIBE_PROJECT', projectId: PROJECT_ID }));
        pingSentAt = performance.now();
        ws.send(JSON.stringify({ type: 'PING', ts: Date.now() }));
      });

      ws.on('message', (raw) => {
        try {
          const msg = JSON.parse(String(raw));
          if (msg.type === 'SUBSCRIBED') {
            subscribedCount += 1;
          } else if (msg.type === 'PONG' && pingSentAt > 0) {
            rtts.push(performance.now() - pingSentAt);
            pingSentAt = 0;
          }
        } catch {
          // ignoră mesaje non-JSON
        }
      });

      ws.on('error', () => {
        errors += 1;
      });
    }

    const checkDone = setInterval(() => {
      if (connectedCount + errors >= CLIENT_COUNT && rtts.length >= Math.min(CLIENT_COUNT, connectedCount)) {
        clearInterval(checkDone);
        clearTimeout(timer);
        resolve();
      }
    }, 100);
  });

  // Pauză scurtă pentru ultimele PONG-uri
  await new Promise((r) => setTimeout(r, 250));

  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.close(1000, 'test done');
    }
  }

  console.log(
    JSON.stringify(
      {
        targetClients: CLIENT_COUNT,
        connectedCount,
        subscribedCount,
        errors,
        rttMs: {
          samples: rtts.length,
          p50: percentile(rtts, 50),
          p95: percentile(rtts, 95),
          max: percentile(rtts, 100)
        }
      },
      null,
      2
    )
  );

  if (connectedCount < CLIENT_COUNT || errors > 0) {
    process.exitCode = 1;
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});