import http from 'node:http';
import jwt from 'jsonwebtoken';
import { WebSocketServer } from 'ws';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { ProjectMember, sequelize } from './models/index.js';

const app = createApp();
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

const clients = new Map(); // ws -> { userId, allowedProjectIds: Set<number>, subscribedProjectIds: Set<number>, isAlive: boolean }

function createRtmHub() {
  return {
    broadcastToProject(projectId, payload) {
      const pid = Number(projectId);
      const message = JSON.stringify({
        ...payload,
        projectId: pid,
        emittedAt: new Date().toISOString()
      });

      for (const [socket, meta] of clients.entries()) {
        const isAllowed = meta.allowedProjectIds.has(pid);
        const isSubscribed = meta.subscribedProjectIds.size === 0 || meta.subscribedProjectIds.has(pid);
        if (socket.readyState === 1 && isAllowed && isSubscribed) {
          socket.send(message);
        }
      }
    },
    getStats() {
      return {
        connectedClients: clients.size
      };
    }
  };
}

app.set('rtmHub', createRtmHub());

wss.on('connection', async (socket, req) => {
  try {
    const url = new URL(req.url, `http://localhost:${env.port}`);
    const token = url.searchParams.get('token');
    if (!token) {
      socket.close(4001, 'Token lipsă');
      return;
    }

    const decoded = jwt.verify(token, env.jwtSecret);
    const memberships = await ProjectMember.findAll({
      where: { userId: decoded.sub },
      attributes: ['projectId']
    });

    const allowedProjectIds = new Set(memberships.map((m) => Number(m.projectId)));
    const meta = {
      userId: Number(decoded.sub),
      allowedProjectIds,
      subscribedProjectIds: new Set(),
      isAlive: true
    };
    clients.set(socket, meta);

    socket.on('pong', () => {
      meta.isAlive = true;
    });

    socket.on('message', (raw) => {
      try {
        const data = JSON.parse(String(raw));
        if (data?.type === 'PING') {
          socket.send(JSON.stringify({ type: 'PONG', ts: data.ts ?? Date.now(), emittedAt: new Date().toISOString() }));
          return;
        }
        if (data?.type === 'SUBSCRIBE_PROJECT') {
          const pid = Number(data.projectId);
          if (!meta.allowedProjectIds.has(pid)) {
            socket.send(JSON.stringify({ type: 'ERROR', code: 'FORBIDDEN_PROJECT', projectId: pid }));
            return;
          }
          meta.subscribedProjectIds.add(pid);
          socket.send(JSON.stringify({ type: 'SUBSCRIBED', projectId: pid }));
        }
      } catch {
        // ignoră mesajele JSON invalide
      }
    });

    socket.send(
      JSON.stringify({
        type: 'CONNECTED',
        userId: meta.userId,
        projectIds: Array.from(allowedProjectIds),
        emittedAt: new Date().toISOString()
      })
    );

    socket.on('close', () => {
      clients.delete(socket);
    });
  } catch {
    socket.close(4003, 'Autentificare WS eșuată');
  }
});

const heartbeatInterval = setInterval(() => {
  for (const [socket, meta] of clients.entries()) {
    if (!meta.isAlive) {
      clients.delete(socket);
      socket.terminate();
      continue;
    }
    meta.isAlive = false;
    socket.ping();
  }
}, 25000);

wss.on('close', () => {
  clearInterval(heartbeatInterval);
});

async function start() {
  await sequelize.authenticate();
  await sequelize.sync();
  server.listen(env.port, () => {
    console.log(`Server API + WS pornit pe http://localhost:${env.port}`);
  });
}

start().catch((err) => {
  console.error('Eroare la pornirea serverului:', err);
  process.exit(1);
});