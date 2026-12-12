import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const Column = sequelize.define(
  'Column',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    boardId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    title: {
      type: DataTypes.STRING(80),
      allowNull: false
    },
    position: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: { min: 0 }
    },
    mappedStatus: {
      type: DataTypes.ENUM('BACKLOG', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'),
      allowNull: false,
      defaultValue: 'BACKLOG'
    }
  },
  {
    indexes: [
      {
        unique: true,
        fields: ['board_id', 'position']
      }
    ]
  }
);