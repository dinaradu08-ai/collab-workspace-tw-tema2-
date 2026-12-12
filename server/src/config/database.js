import fs from 'node:fs';
import path from 'node:path';
import { Sequelize } from 'sequelize';
import { env } from './env.js';

fs.mkdirSync(path.dirname(env.dbStorage), { recursive: true });

export const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: env.dbStorage,
  logging: false,
  define: {
    underscored: true
  }
});