import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config();

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  dbStorage: process.env.DB_STORAGE || path.resolve(process.cwd(), 'data/workspace.sqlite'),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173'
};