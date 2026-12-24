import { Router } from 'express';
import { requireAuth, requireProjectMember } from '../middleware/auth.js';
import { notificationSimulator } from '../services/notificationSimulator.js';

const router = Router();

router.post('/projects/:projectId/notifications/test', requireAuth, requireProjectMember, async (req, res) => {
  const { taskId, version, type, mode, idempotencyKey, timeoutMs } = req.body || {};
  const result = await notificationSimulator.sendTaskNotification(
    {
      projectId: req.projectId,
      taskId: taskId ?? 1,
      version: version ?? 1,
      type: type || 'TASK_UPDATED'
    },
    {
      simulateMode: mode || 'ok',
      idempotencyKey,
      timeoutMs
    }
  );

  const statusCode = result.status === 'DELIVERED' ? 200 : 502;
  return res.status(statusCode).json(result);
});

export default router;