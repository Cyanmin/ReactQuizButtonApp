import Fastify from 'fastify';
import * as http from 'http';
import { WebSocketServer } from 'ws';

const fastify = Fastify();
fastify.get('/health', async () => ({ ok: true }));

const start = async () => {
  const server = http.createServer((req, res) => fastify.server.emit('request', req, res));
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.on('message', (msg) => {
      try {
        const data = JSON.parse(String(msg));
        ws.send(JSON.stringify({ type: 'echo', payload: data }));
      } catch (e) {
        ws.send(JSON.stringify({ type: 'error', message: 'invalid json' }));
      }
    });
  });

  const port = Number(process.env.PORT || 3000);
  server.listen(port, () => console.log(`API listening on ${port}`));
};

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
