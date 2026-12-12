import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const Board = sequelize.define('Board', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  projectId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  name: {
    type: DataTypes.STRING(120),
    allowNull: false,
    validate: { len: [2, 120] }
  }
});