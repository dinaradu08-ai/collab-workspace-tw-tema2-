import http from 'node:http';
import jwt from 'jsonwebtoken';
import { WebSocketServer } from 'ws';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { ProjectMember, sequelize } from './models/index.js';

const app = createApp();
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

const clients = new Map(); // ws -> { userId, allowedProjectIds: Set<number> }

function createRtmHub() {
  return {
    broadcastToProject(projectId, payload) {
      const message = JSON.stringify({
        ...payload,
        emittedAt: new Date().toISOString()
      });
      for (const [socket, meta] of clients.entries()) {
        if (socket.readyState === 1 && meta.allowedProjectIds.has(Number(projectId))) {
          socket.send(message);
        }
      }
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

    clients.set(socket, {
      userId: Number(decoded.sub),
      allowedProjectIds: new Set(memberships.map((m) => Number(m.projectId)))
    });

    socket.on('close', () => {
      clients.delete(socket);
    });
  } catch {
    socket.close(4003, 'Autentificare WS eșuată');
  }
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