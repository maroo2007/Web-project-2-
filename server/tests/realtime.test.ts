import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { io as connect, type Socket } from 'socket.io-client';
import { closeRealtime, initRealtime } from '../src/realtime';
import { createMuseum, createUser, login, makeApp, prisma } from './helpers';

const { app } = makeApp();
let server: Server;
let url: string;
const open: Socket[] = [];

beforeAll(async () => {
  server = createServer(app);
  initRealtime(server);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  for (const s of open) s.disconnect();
  closeRealtime();
  await new Promise((resolve) => server.close(resolve));
  await prisma.$disconnect();
});

function socket(token?: string) {
  const s = connect(url, { path: '/socket.io', auth: token ? { token } : {}, transports: ['websocket'], reconnection: false });
  open.push(s);
  return new Promise<Socket>((resolve, reject) => {
    s.on('connect', () => resolve(s));
    s.on('connect_error', reject);
  });
}

const join = (s: Socket, rooms: string[]) =>
  new Promise<{ joined: string[]; denied: string[] }>((resolve) => s.emit('rooms:join', rooms, resolve));

describe('real-time rooms (Socket.IO)', () => {
  it('rejects a bad token and keeps anonymous sockets to the public leaderboards', async () => {
    await expect(socket('not-a-token')).rejects.toThrow('UNAUTHORIZED');
    const s = await socket();
    const res = await join(s, ['leaderboard:global', 'admin']);
    expect(res).toEqual({ joined: ['leaderboard:global'], denied: ['admin'] });
  });

  it("lets a curator into their own museum's staff room only, and drops the socket when an admin demotes them", async () => {
    const mine = await createMuseum();
    const other = await createMuseum();
    const curator = await createUser('CURATOR');
    await prisma.museumCurator.create({ data: { museumId: mine.id, userId: curator.id } });
    const s = await socket(await login(app, curator.email));

    const res = await join(s, [`museum:${mine.id}:staff`, `museum:${other.id}:staff`, 'admin']);
    expect(res.joined).toEqual([`museum:${mine.id}:staff`]);
    expect(res.denied).toEqual([`museum:${other.id}:staff`, 'admin']);

    const admin = await createUser('SUPER_ADMIN');
    const adminToken = await login(app, admin.email);
    const dropped = new Promise<string>((resolve) => s.on('disconnect', resolve));
    const demote = await request(app)
      .patch(`/api/v1/admin/users/${curator.id}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'VISITOR' });
    expect(demote.status).toBe(200);
    expect(await dropped).toBe('io server disconnect');
  });
});
