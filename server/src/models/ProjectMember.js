import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const ProjectMember = sequelize.define(
  'ProjectMember',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    projectId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    role: {
      type: DataTypes.ENUM('LEAD', 'MEMBER'),
      allowNull: false,
      defaultValue: 'MEMBER'
    }
  },
  {
    indexes: [
      {
        unique: true,
        fields: ['project_id', 'user_id']
      }
    ]
  }
);