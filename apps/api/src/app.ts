import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import auth from './routes/auth.js';
import users from './routes/users.js';
import experiments from './routes/experiments.js';
import events from './routes/events.js';
import quizzes from './routes/quizzes.js';
import feedback from './routes/feedback.js';
import dashboard from './routes/dashboard.js';
import games from './routes/games.js';
import reports from './routes/reports.js';
import analytics from './routes/analytics.js';
import education from './routes/education.js';
import engagement from './routes/engagement.js';
import insights from './routes/insights.js';
import master from './routes/master.js';

export function createApp() {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map(v => v.trim()), credentials: false }));
  app.use(express.json({ limit: '1mb' }));
  app.get('/health', (_req, res) => res.json({ ok: true, service: 'science-on-wheel-api' }));
  app.use('/api/auth', auth);
  app.use('/api/users', users);
  app.use('/api/experiments', experiments);
  app.use('/api/events', events);
  app.use('/api/quizzes', quizzes);
  app.use('/api/feedback', feedback);
  app.use('/api/dashboard', dashboard);
  app.use('/api/games', games);
  app.use('/api/reports', reports);
  app.use('/api/analytics', analytics);
  app.use('/api/education', education);
  app.use('/api/engagement', engagement);
  app.use('/api/insights', insights);
  app.use('/api/master', master);
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    // Avoid logging query parameters, private records or connection strings.
    console.error('API operation failed; review the request status with an authorized operator.');
    res.status(500).json({ message: 'Unexpected server error.' });
  });
  return app;
}
