import { sequelize } from '../config/database.js';
import { User } from './User.js';
import { Project } from './Project.js';
import { ProjectMember } from './ProjectMember.js';
import { Board } from './Board.js';
import { Column } from './Column.js';
import { Task } from './Task.js';
import { Comment } from './Comment.js';
import { TaskHistory } from './TaskHistory.js';

User.belongsToMany(Project, {
  through: ProjectMember,
  foreignKey: { name: 'userId', allowNull: false },
  otherKey: { name: 'projectId', allowNull: false },
  as: 'projects',
  onDelete: 'CASCADE'
});

Project.belongsToMany(User, {
  through: ProjectMember,
  foreignKey: { name: 'projectId', allowNull: false },
  otherKey: { name: 'userId', allowNull: false },
  as: 'members',
  onDelete: 'CASCADE'
});

Project.hasMany(ProjectMember, {
  foreignKey: { name: 'projectId', allowNull: false },
  as: 'projectMemberships',
  onDelete: 'CASCADE'
});
ProjectMember.belongsTo(Project, { foreignKey: 'projectId', as: 'project' });
ProjectMember.belongsTo(User, { foreignKey: 'userId', as: 'user' });

Project.hasMany(Board, {
  foreignKey: { name: 'projectId', allowNull: false },
  as: 'boards',
  onDelete: 'CASCADE'
});
Board.belongsTo(Project, { foreignKey: 'projectId', as: 'project' });

Board.hasMany(Column, {
  foreignKey: { name: 'boardId', allowNull: false },
  as: 'columns',
  onDelete: 'CASCADE'
});
Column.belongsTo(Board, { foreignKey: 'boardId', as: 'board' });

Board.hasMany(Task, {
  foreignKey: { name: 'boardId', allowNull: false },
  as: 'tasks',
  onDelete: 'CASCADE'
});
Task.belongsTo(Board, { foreignKey: 'boardId', as: 'board' });

Column.hasMany(Task, {
  foreignKey: { name: 'columnId', allowNull: false },
  as: 'tasks',
  onDelete: 'RESTRICT'
});
Task.belongsTo(Column, { foreignKey: 'columnId', as: 'column' });

User.hasMany(Task, {
  foreignKey: { name: 'assigneeId', allowNull: true },
  as: 'assignedTasks',
  onDelete: 'SET NULL'
});
Task.belongsTo(User, { foreignKey: 'assigneeId', as: 'assignee' });

User.hasMany(Task, {
  foreignKey: { name: 'createdById', allowNull: false },
  as: 'createdTasks',
  onDelete: 'RESTRICT'
});
Task.belongsTo(User, { foreignKey: 'createdById', as: 'creator' });

Task.hasMany(Comment, {
  foreignKey: { name: 'taskId', allowNull: false },
  as: 'comments',
  onDelete: 'CASCADE'
});
Comment.belongsTo(Task, { foreignKey: 'taskId', as: 'task' });

User.hasMany(Comment, {
  foreignKey: { name: 'authorId', allowNull: false },
  as: 'comments',
  onDelete: 'RESTRICT'
});
Comment.belongsTo(User, { foreignKey: 'authorId', as: 'author' });

Task.hasMany(TaskHistory, {
  foreignKey: { name: 'taskId', allowNull: false },
  as: 'history',
  onDelete: 'CASCADE'
});
TaskHistory.belongsTo(Task, { foreignKey: 'taskId', as: 'task' });

User.hasMany(TaskHistory, {
  foreignKey: { name: 'actorId', allowNull: false },
  as: 'actions',
  onDelete: 'RESTRICT'
});
TaskHistory.belongsTo(User, { foreignKey: 'actorId', as: 'actor' });

export {
  sequelize,
  User,
  Project,
  ProjectMember,
  Board,
  Column,
  Task,
  Comment,
  TaskHistory
};