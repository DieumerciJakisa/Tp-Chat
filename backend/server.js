import 'dotenv/config';
import express from 'express';
import session from 'express-session';
import cors from 'cors';
import helmet from 'helmet';
import http from 'node:http';
import { Server } from 'socket.io';

import './config/database.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import conversationRoutes from './routes/conversationRoutes.js';
import { setupChatSocket } from './sockets/chatSocket.js';

const app = express();
const server = http.createServer(app);
const host = process.env.HOST || '0.0.0.0';
const port = Number(process.env.PORT) || 3000;
const frontendOrigin = process.env.CORS_ORIGIN || 'http://localhost:5173';

const sessionMiddleware = session({
  name: 'realtime_chat.sid',
  secret: process.env.SESSION_SECRET || 'development-only-change-this-secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: false,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  },
});

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({
  origin: frontendOrigin,
  credentials: true,
}));
app.use(express.json({ limit: '100kb' }));
app.use(sessionMiddleware);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', app: 'REALTIME-CHAT' });
});
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/conversations', conversationRoutes);

app.use((error, _req, res) => {
  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'La taille maximale d’un fichier est de 10 Mo.' });
  }
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON invalide.' });
  }
  console.error(error);
  res.status(500).json({ error: 'Erreur interne du serveur.' });
});

const io = new Server(server, {
  cors: {
    origin: frontendOrigin,
    credentials: true,
  },
});
app.set('io', io);
io.engine.use(sessionMiddleware);
const socketRevocation = setupChatSocket(io);
app.set('revokeUserSockets', socketRevocation.revokeUser);
app.set('revokeOtherUserSockets', socketRevocation.revokeOtherUserSockets);

server.listen(port, host, () => {
  console.log(`REALTIME-CHAT backend: http://${host}:${port}`);
});
