import { Router } from 'express';
import { Op } from 'sequelize';
import { Board, Column, Comment, sequelize, Task, TaskHistory, User } from '../models/index.js';
import { requireAuth, requireProjectMember } from '../middleware/auth.js';
import { validateTaskTransition } from '../domain/taskStateMachine.js';

const router = Router();

async function resolveProjectFromBoard(req, res, next) {
  const board = await Board.findByPk(req.params.boardId);
  if (!board) {
    return res.status(404).json({ error: 'NOT_FOUND', message: 'Panoul nu există.' });
  }
  req.projectId = board.projectId;
  req.board = board;
  return next();
}

router.get('/boards/:boardId/tasks', requireAuth, resolveProjectFromBoard, requireProjectMember, async (req, res) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize || 10)));
  const where = { boardId: req.board.id };

  if (req.query.status) where.status = String(req.query.status);
  if (req.query.priority) where.priority = String(req.query.priority);
  if (req.query.assigneeId) where.assigneeId = Number(req.query.assigneeId);
  if (req.query.q) {
    where.title = { [Op.like]: `%${String(req.query.q).trim()}%` };
  }

  const allowedSort = new Set(['id', 'createdAt', 'dueDate', 'priority', 'status']);
  const sortBy = allowedSort.has(String(req.query.sortBy)) ? String(req.query.sortBy) : 'id';
  const sortDir = String(req.query.sortDir).toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

  const { count, rows } = await Task.findAndCountAll({
    where,
    include: [{ model: User, as: 'assignee', attributes: ['id', 'name', 'email'] }],
    order: [[sortBy, sortDir]],
    limit: pageSize,
    offset: (page - 1) * pageSize
  });

  return res.json({
    items: rows,
    pagination: {
      page,
      pageSize,
      totalItems: count,
      totalPages: Math.ceil(count / pageSize)
    }
  });
});

router.post('/boards/:boardId/tasks', requireAuth, resolveProjectFromBoard, requireProjectMember, async (req, res) => {
  const { title, description, priority, columnId, assigneeId, dueDate } = req.body || {};
  if (!title || String(title).trim().length < 2) {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Titlul sarcinii este obligatoriu.' });
  }

  const targetColumn = columnId
    ? await Column.findOne({ where: { id: columnId, boardId: req.board.id } })
    : await Column.findOne({ where: { boardId: req.board.id }, order: [['position', 'ASC']] });

  if (!targetColumn) {
    return res.status(400).json({ error: 'INVALID_COLUMN', message: 'Coloana nu aparține panoului.' });
  }

  const task = await sequelize.transaction(async (t) => {
    const created = await Task.create(
      {
        boardId: req.board.id,
        columnId: targetColumn.id,
        assigneeId: assigneeId || null,
        createdById: req.user.id,
        title: String(title).trim(),
        description: description ? String(description).trim() : null,
        priority: priority || 'MEDIUM',
        status: targetColumn.mappedStatus,
        dueDate: dueDate ? new Date(dueDate) : null,
        version: 1
      },
      { transaction: t }
    );

    await TaskHistory.create(
      {
        taskId: created.id,
        actorId: req.user.id,
        action: 'TASK_CREATED',
        fromStatus: null,
        toStatus: created.status,
        fromVersion: null,
        toVersion: created.version,
        details: `Creată în ${created.status}`
      },
      { transaction: t }
    );

    return created;
  });

  req.app.get('rtmHub')?.broadcastToProject(req.projectId, {
    type: 'TASK_CREATED',
    projectId: req.projectId,
    task
  });

  return res.status(201).json(task);
});

router.patch('/tasks/:taskId', requireAuth, async (req, res) => {
  const task = await Task.findByPk(req.params.taskId);
  if (!task) {
    return res.status(404).json({ error: 'NOT_FOUND', message: 'Sarcina nu există.' });
  }

  const board = await Board.findByPk(task.boardId);
  if (!board) {
    return res.status(404).json({ error: 'NOT_FOUND', message: 'Panoul nu există.' });
  }
  req.projectId = board.projectId;
  return requireProjectMember(req, res, async () => {
    const { title, description, priority, status, columnId, dueDate, version } = req.body || {};

    if (version !== undefined && Number(version) !== task.version) {
      return res.status(409).json({
        error: 'VERSION_CONFLICT',
        message: 'Sarcina a fost modificată de alt utilizator. Reîncarcă starea curentă.',
        currentVersion: task.version,
        currentTask: task
      });
    }

    const nextStatus = status || task.status;
    const transitionCheck = validateTaskTransition({
      currentStatus: task.status,
      nextStatus,
      memberRole: req.membership.role
    });

    if (!transitionCheck.ok) {
      return res.status(422).json({
        error: transitionCheck.code,
        message: transitionCheck.message
      });
    }

    let nextColumnId = columnId || task.columnId;
    if (status && !columnId) {
      const matchingCol = await Column.findOne({
        where: { boardId: task.boardId, mappedStatus: nextStatus }
      });
      if (matchingCol) nextColumnId = matchingCol.id;
    }

    const updated = await sequelize.transaction(async (t) => {
      const prevVersion = task.version;
      const prevStatus = task.status;
      const shouldBumpVersion =
        !transitionCheck.noop ||
        title !== undefined ||
        description !== undefined ||
        priority !== undefined ||
        dueDate !== undefined;

      await task.update(
        {
          title: title !== undefined ? String(title).trim() : task.title,
          description: description !== undefined ? description : task.description,
          priority: priority || task.priority,
          status: nextStatus,
          columnId: nextColumnId,
          dueDate: dueDate !== undefined ? (dueDate ? new Date(dueDate) : null) : task.dueDate,
          version: shouldBumpVersion ? prevVersion + 1 : prevVersion
        },
        { transaction: t }
      );

      if (!transitionCheck.noop) {
        await TaskHistory.create(
          {
            taskId: task.id,
            actorId: req.user.id,
            action: 'STATUS_TRANSITION',
            fromStatus: prevStatus,
            toStatus: nextStatus,
            fromVersion: prevVersion,
            toVersion: task.version,
            details: `${prevStatus} -> ${nextStatus}`
          },
          { transaction: t }
        );
      }

      return task;
    });

    req.app.get('rtmHub')?.broadcastToProject(req.projectId, {
      type: 'TASK_UPDATED',
      projectId: req.projectId,
      task: updated
    });

    return res.json(updated);
  });
});

router.get('/tasks/:taskId/history', requireAuth, async (req, res) => {
  const task = await Task.findByPk(req.params.taskId);
  if (!task) return res.status(404).json({ error: 'NOT_FOUND', message: 'Sarcina nu există.' });
  const board = await Board.findByPk(task.boardId);
  if (!board) return res.status(404).json({ error: 'NOT_FOUND', message: 'Panoul nu există.' });
  req.projectId = board.projectId;
  return requireProjectMember(req, res, async () => {
    const history = await TaskHistory.findAll({
      where: { taskId: task.id },
      include: [{ model: User, as: 'actor', attributes: ['id', 'name', 'email'] }],
      order: [['id', 'DESC']]
    });
    const comments = await Comment.findAll({
      where: { taskId: task.id },
      include: [{ model: User, as: 'author', attributes: ['id', 'name', 'email'] }],
      order: [['id', 'ASC']]
    });
    return res.json({ history, comments });
  });
});

router.post('/tasks/:taskId/comments', requireAuth, async (req, res) => {
  const { body } = req.body || {};
  if (!body || !String(body).trim()) {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Comentariul nu poate fi gol.' });
  }
  const task = await Task.findByPk(req.params.taskId);
  if (!task) return res.status(404).json({ error: 'NOT_FOUND', message: 'Sarcina nu există.' });
  const board = await Board.findByPk(task.boardId);
  if (!board) return res.status(404).json({ error: 'NOT_FOUND', message: 'Panoul nu există.' });
  req.projectId = board.projectId;

  return requireProjectMember(req, res, async () => {
    const comment = await Comment.create({
      taskId: task.id,
      authorId: req.user.id,
      body: String(body).trim()
    });

    req.app.get('rtmHub')?.broadcastToProject(req.projectId, {
      type: 'COMMENT_ADDED',
      projectId: req.projectId,
      taskId: task.id,
      comment
    });

    return res.status(201).json(comment);
  });
});

export default router;