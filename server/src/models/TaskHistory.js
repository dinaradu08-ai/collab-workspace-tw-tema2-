import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const TaskHistory = sequelize.define('TaskHistory', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  taskId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  actorId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  action: {
    type: DataTypes.STRING(60),
    allowNull: false
  },
  fromStatus: {
    type: DataTypes.STRING(32),
    allowNull: true
  },
  toStatus: {
    type: DataTypes.STRING(32),
    allowNull: true
  },
  fromVersion: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  toVersion: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  details: {
    type: DataTypes.TEXT,
    allowNull: true
  }
});