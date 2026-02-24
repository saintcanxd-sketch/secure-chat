import 'dotenv/config';
import express from 'express';
import http from 'http';
import cors from 'cors';
import helmet from 'helmet';
import { Server } from 'socket.io';
import { RateLimiterMemory } from 'rate-limiter-flexible';
import { z } from 'zod';

const app = express();
app.use(helmet());
app.use(express.json());

const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'http://localhost:5173';
app.use(cors({ origin: ALLOWED_ORIGIN, credentials: true }));

const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: ALLOWED_ORIGIN, credentials: true }
});

// Sadə rate limit (socket eventləri üçün)
const limiter = new RateLimiterMemory({ points: 20, duration: 5 }); // 5 saniyədə 20 event

// Yüngül “auth”: demo üçün sadəcə username.
// Real sistemdə: JWT + DB + şifrə hash (bcrypt) istifadə et.
const clients = new Map(); // socket.id -> { username, room }

const JoinSchema = z.object({
  username: z.string().min(2).max(30),
  room: z.string().min(2).max(50)
});

const MsgSchema = z.object({
  room: z.string().min(2).max(50),
  text: z.string().min(1).max(1000)
});

io.on('connection', (socket) => {
  socket.on('join', async (payload, ack) => {
    try {
      await limiter.consume(socket.id, 1);
      const { username, room } = JoinSchema.parse(payload);

      clients.set(socket.id, { username, room });
      socket.join(room);

      io.to(room).emit('system', { text: `${username} qoşuldu.` });
      ack?.({ ok: true });
    } catch (e) {
      ack?.({ ok: false, error: 'Join failed' });
    }
  });

  socket.on('message', async (payload, ack) => {
    try {
      await limiter.consume(socket.id, 1);
      const { room, text } = MsgSchema.parse(payload);
      const me = clients.get(socket.id);
      if (!me || me.room !== room) throw new Error('Not in room');

      // Qeyd: bu demo mesajları DB-yə yazmır.
      // Real: DB + server-side audit + encryption-at-rest.
      io.to(room).emit('message', {
        from: me.username,
        text,
        ts: new Date().toISOString()
      });
      ack?.({ ok: true });
    } catch (e) {
      ack?.({ ok: false, error: 'Message failed' });
    }
  });

  socket.on('disconnect', () => {
    const me = clients.get(socket.id);
    if (me) {
      io.to(me.room).emit('system', { text: `${me.username} çıxdı.` });
      clients.delete(socket.id);
    }
  });
});

app.get('/health', (_, res) => res.json({ ok: true }));

const port = Number(process.env.PORT || 3000);
server.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});