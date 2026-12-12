import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ProjectMember, User } from '../models/index.js';

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Lipsește token-ul de autentificare.' });
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    const user = await User.findByPk(payload.sub, {
      attributes: ['id', 'name', 'email', 'globalRole']
    });
    if (!user) {
      return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Utilizator invalid.' });
    }
    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Token invalid sau expirat.' });
  }
}

export async function requireProjectMember(req, res, next) {
  const projectId = Number(req.params.projectId || req.body?.projectId || req.projectId);
  if (!Number.isInteger(projectId) || projectId <= 0) {
    return res.status(400).json({ error: 'BAD_REQUEST', message: 'ID de proiect invalid.' });
  }

  const membership = await ProjectMember.findOne({
    where: { projectId, userId: req.user.id }
  });

  if (!membership) {
    return res.status(403).json({
      error: 'FORBIDDEN',
      message: 'Nu ești membru autorizat al acestui proiect.'
    });
  }

  req.membership = membership;
  req.projectId = projectId;
  return next();
}

export function requireProjectRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.membership || !allowedRoles.includes(req.membership.role)) {
      return res.status(403).json({
        error: 'FORBIDDEN_ROLE',
        message: `Operația necesită unul dintre rolurile: ${allowedRoles.join(', ')}.`
      });
    }
    return next();
  };
}