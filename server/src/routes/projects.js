import { Router } from 'express';
import { Board, Column, Project, ProjectMember, Task, User } from '../models/index.js';
import { requireAuth, requireProjectMember, requireProjectRole } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, async (req, res) => {
  const projects = await Project.findAll({
    include: [
      {
        model: User,
        as: 'members',
        where: { id: req.user.id },
        attributes: ['id', 'name', 'email'],
        through: { attributes: ['role'] }
      },
      {
        model: Board,
        as: 'boards',
        attributes: ['id', 'name']
      }
    ],
    order: [['id', 'ASC']]
  });
  res.json({ items: projects });
});

router.post('/', requireAuth, async (req, res) => {
  const { name, description } = req.body || {};
  if (!name || String(name).trim().length < 2) {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Numele proiectului este obligatoriu.' });
  }

  const result = await sequelizeTransactionCreateProject({
    name: String(name).trim(),
    description: description ? String(description).trim() : null,
    creatorId: req.user.id
  });

  return res.status(201).json(result);
});

async function sequelizeTransactionCreateProject({ name, description, creatorId }) {
  const { sequelize } = await import('../models/index.js');
  return sequelize.transaction(async (t) => {
    const project = await Project.create({ name, description }, { transaction: t });
    await ProjectMember.create(
      { projectId: project.id, userId: creatorId, role: 'LEAD' },
      { transaction: t }
    );
    const board = await Board.create(
      { projectId: project.id, name: 'Panou Principal' },
      { transaction: t }
    );
    await Promise.all([
      Column.create({ boardId: board.id, title: 'Backlog', position: 0, mappedStatus: 'BACKLOG' }, { transaction: t }),
      Column.create({ boardId: board.id, title: 'In Progress', position: 1, mappedStatus: 'IN_PROGRESS' }, { transaction: t }),
      Column.create({ boardId: board.id, title: 'In Review', position: 2, mappedStatus: 'IN_REVIEW' }, { transaction: t }),
      Column.create({ boardId: board.id, title: 'Done', position: 3, mappedStatus: 'DONE' }, { transaction: t })
    ]);
    return project;
  });
}

router.get('/:projectId/board', requireAuth, requireProjectMember, async (req, res) => {
  const board = await Board.findOne({
    where: { projectId: req.projectId },
    include: [
      { model: Column, as: 'columns', order: [['position', 'ASC']] },
      {
        model: Task,
        as: 'tasks',
        include: [
          { model: User, as: 'assignee', attributes: ['id', 'name', 'email'] }
        ]
      }
    ],
    order: [[{ model: Column, as: 'columns' }, 'position', 'ASC']]
  });

  if (!board) {
    return res.status(404).json({ error: 'NOT_FOUND', message: 'Panoul nu a fost găsit.' });
  }

  return res.json({ board, myRole: req.membership.role });
});

router.delete('/:projectId', requireAuth, requireProjectMember, requireProjectRole('LEAD'), async (req, res) => {
  const project = await Project.findByPk(req.projectId);
  if (!project) {
    return res.status(404).json({ error: 'NOT_FOUND', message: 'Proiectul nu există.' });
  }
  await project.destroy();
  return res.status(204).send();
});

export default router;