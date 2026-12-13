import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import { httpLogger } from './config/logger.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { originCheck } from './middleware/originCheck.js';
import alertRoutes from './routes/alerts.js';
import authRoutes from './routes/auth.js';
import budgetRoutes from './routes/budgets.js';
import costRoutes from './routes/costs.js';
import dashboardRoutes from './routes/dashboard.js';
import healthRoutes from './routes/health.js';
import importRoutes from './routes/imports.js';
import workspaceRoutes from './routes/workspace.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());

  if (env.NODE_ENV === 'development') {
    app.use(
      cors({
        origin: env.ALLOWED_ORIGINS,
        credentials: true
      })
    );
  }

  app.use(httpLogger);
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use(cookieParser());
  app.use(originCheck);

  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/workspace', workspaceRoutes);
  app.use('/api/imports', importRoutes);
  app.use('/api/costs', costRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/budgets', budgetRoutes);
  app.use('/api/alerts', alertRoutes);

  if (env.NODE_ENV === 'production') {
    const clientDistDir = path.resolve(__dirname, '../../client/dist');
    if (fs.existsSync(clientDistDir)) {
      app.use(express.static(clientDistDir));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/')) {
          return next();
        }
        return res.sendFile(path.join(clientDistDir, 'index.html'));
      });
    }
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
