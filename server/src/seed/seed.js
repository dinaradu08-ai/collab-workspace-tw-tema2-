import bcrypt from 'bcrypt';
import {
  sequelize,
  User,
  Project,
  ProjectMember,
  Board,
  Column,
  Task,
  Comment,
  TaskHistory
} from '../models/index.js';

async function seed() {
  await sequelize.sync({ force: true });

  const passwordHash = await bcrypt.hash('Parola123!', 10);

  const [leadUser, memberOne, memberTwo, outsiderUser] = await Promise.all([
    User.create({
      name: 'Andrei Popescu (Lead)',
      email: 'lead@workspace.local',
      passwordHash,
      globalRole: 'USER'
    }),
    User.create({
      name: 'Elena Ionescu (Member)',
      email: 'elena@workspace.local',
      passwordHash,
      globalRole: 'USER'
    }),
    User.create({
      name: 'Mihai Georgescu (Member)',
      email: 'mihai@workspace.local',
      passwordHash,
      globalRole: 'USER'
    }),
    User.create({
      name: 'Radu Extern (Non-member)',
      email: 'radu@workspace.local',
      passwordHash,
      globalRole: 'USER'
    })
  ]);

  const project = await Project.create({
    name: 'Platformă Colaborativă TW 2026',
    description: 'Spațiu comun pentru gestionarea sarcinilor, stărilor și actualizărilor în timp real.',
    isArchived: false
  });

  await Promise.all([
    ProjectMember.create({ projectId: project.id, userId: leadUser.id, role: 'LEAD' }),
    ProjectMember.create({ projectId: project.id, userId: memberOne.id, role: 'MEMBER' }),
    ProjectMember.create({ projectId: project.id, userId: memberTwo.id, role: 'MEMBER' })
  ]);

  const board = await Board.create({
    projectId: project.id,
    name: 'Sprint 1 — Panou Principal'
  });

  const [colBacklog, colInProgress, colInReview, colDone] = await Promise.all([
    Column.create({ boardId: board.id, title: 'Backlog', position: 0, mappedStatus: 'BACKLOG' }),
    Column.create({ boardId: board.id, title: 'In Progress', position: 1, mappedStatus: 'IN_PROGRESS' }),
    Column.create({ boardId: board.id, title: 'In Review', position: 2, mappedStatus: 'IN_REVIEW' }),
    Column.create({ boardId: board.id, title: 'Done', position: 3, mappedStatus: 'DONE' })
  ]);

  const now = Date.now();
  const task1 = await Task.create({
    boardId: board.id,
    columnId: colBacklog.id,
    assigneeId: memberOne.id,
    createdById: leadUser.id,
    title: 'Definire schemă relațională și constrângeri SQLite',
    description: 'Verificare relații, chei străine, status și version.',
    priority: 'HIGH',
    status: 'BACKLOG',
    dueDate: new Date(now + 3 * 86400000),
    version: 1
  });

  const task2 = await Task.create({
    boardId: board.id,
    columnId: colInProgress.id,
    assigneeId: memberTwo.id,
    createdById: leadUser.id,
    title: 'Implementare tranziții permise/interzise (pachet STA)',
    description: 'Validare tranziții între stări și verificare roluri.',
    priority: 'HIGH',
    status: 'IN_PROGRESS',
    dueDate: new Date(now + 5 * 86400000),
    version: 1
  });

  const task3 = await Task.create({
    boardId: board.id,
    columnId: colInReview.id,
    assigneeId: memberOne.id,
    createdById: memberOne.id,
    title: 'Configurare canal WebSocket pentru actualizări live (pachet RTM)',
    description: 'Propagare evenimente către membrii autorizați sub 1 secundă.',
    priority: 'MEDIUM',
    status: 'IN_REVIEW',
    dueDate: new Date(now + 7 * 86400000),
    version: 1
  });

  const task4 = await Task.create({
    boardId: board.id,
    columnId: colDone.id,
    assigneeId: leadUser.id,
    createdById: leadUser.id,
    title: 'Inițializare repozitoriu și configurare ESM + Vite',
    description: 'Structura server/client și fișierele de pornire.',
    priority: 'LOW',
    status: 'DONE',
    dueDate: new Date(now - 1 * 86400000),
    version: 1
  });

  await Comment.create({
    taskId: task2.id,
    authorId: memberTwo.id,
    body: 'Tranzițiile directe din BACKLOG în DONE sunt blocate pentru rolul MEMBER.'
  });

  await Promise.all(
    [task1, task2, task3, task4].map((t) =>
      TaskHistory.create({
        taskId: t.id,
        actorId: leadUser.id,
        action: 'TASK_CREATED',
        fromStatus: null,
        toStatus: t.status,
        fromVersion: null,
        toVersion: t.version,
        details: `Sarcină inițializată în starea ${t.status}`
      })
    )
  );

  console.log('Seed finalizat cu succes:', {
    users: [leadUser.email, memberOne.email, memberTwo.email, outsiderUser.email],
    projectId: project.id,
    boardId: board.id,
    tasksCount: 4
  });

  await sequelize.close();
}

seed().catch((err) => {
  console.error('Eroare la seed:', err);
  process.exit(1);
});