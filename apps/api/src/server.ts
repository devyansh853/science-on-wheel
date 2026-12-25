import './lib/environment.js';
import http from 'node:http';
import { Server } from 'socket.io';
import { createApp } from './app.js';
import { setSocketServer } from './services/socket.js';
import { startAnalytics } from './services/activity.js';
import jwt from 'jsonwebtoken';

const server = http.createServer(createApp());
const allowed = (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map(v => v.trim());
const io = new Server(server, { cors: { origin: allowed, methods: ['GET','POST','PUT','DELETE'] } });
setSocketServer(io);
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  const secret = process.env.JWT_SECRET || (process.env.NODE_ENV === 'test' ? 'development-secret-change-me' : '');
  try { if (!token || !secret) throw new Error('unauthorized'); jwt.verify(token, secret); next(); } catch { next(new Error('unauthorized')); }
});
io.on('connection', socket => socket.emit('connected', { service: 'Science on Wheel' }));
const port = Number(process.env.PORT || 4000);
startAnalytics().then(() => {
  server.listen(port, () => console.log(`Science on Wheel API running on http://localhost:${port}`));
}).catch(() => {
  console.error('Supabase PostgreSQL setup is required. Configure server-only DATABASE_URL and DIRECT_URL, generate Prisma and apply reviewed migrations. See docs/SUPABASE.md. No database was reset.');
  process.exitCode = 1;
});
