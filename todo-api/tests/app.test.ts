import request from 'supertest';
import { createApp } from '../src/app';

describe('ToDo API', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    app = createApp();
  });

  describe('POST /todos', () => {
    it('creates a todo', async () => {
      const res = await request(app).post('/todos').send({ title: 'Buy milk' });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ id: 1, title: 'Buy milk', completed: false });
    });

    it('rejects a missing or empty title', async () => {
      expect((await request(app).post('/todos').send({})).status).toBe(400);
      expect((await request(app).post('/todos').send({ title: '  ' })).status).toBe(400);
    });
  });

  describe('GET /todos', () => {
    it('lists todos', async () => {
      await request(app).post('/todos').send({ title: 'a' });
      await request(app).post('/todos').send({ title: 'b' });
      const res = await request(app).get('/todos');
      expect(res.status).toBe(200);
      expect(res.body.map((t: { title: string }) => t.title)).toEqual(['a', 'b']);
    });
  });

  describe('PATCH /todos/:id', () => {
    it('updates the completed state', async () => {
      await request(app).post('/todos').send({ title: 'a' });
      const res = await request(app).patch('/todos/1').send({ completed: true });
      expect(res.status).toBe(200);
      expect(res.body.completed).toBe(true);
    });

    it('returns 400 when completed is not a boolean', async () => {
      await request(app).post('/todos').send({ title: 'a' });
      const res = await request(app).patch('/todos/1').send({ completed: 'yes' });
      expect(res.status).toBe(400);
    });

    it.each(['abc', '0', '1.5', '1.0000000000000001', '1e0', '0x1', '01'])(
      'returns 400 for an invalid id (%s)',
      async (id) => {
        await request(app).post('/todos').send({ title: 'a' });
        const res = await request(app).patch(`/todos/${id}`).send({ completed: true });
        expect(res.status).toBe(400);
        expect((await request(app).get('/todos')).body[0].completed).toBe(false);
      },
    );

    it('returns 404 for a missing todo', async () => {
      const res = await request(app).patch('/todos/99').send({ completed: true });
      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /todos/:id', () => {
    it('deletes a todo', async () => {
      await request(app).post('/todos').send({ title: 'a' });
      const res = await request(app).delete('/todos/1');
      expect(res.status).toBe(204);
      expect((await request(app).get('/todos')).body).toEqual([]);
    });

    it('returns 400 for a non-canonical id without deleting', async () => {
      await request(app).post('/todos').send({ title: 'a' });
      const res = await request(app).delete('/todos/1.0000000000000001');
      expect(res.status).toBe(400);
      expect((await request(app).get('/todos')).body).toHaveLength(1);
    });

    it('returns 404 for a missing todo', async () => {
      const res = await request(app).delete('/todos/99');
      expect(res.status).toBe(404);
    });
  });
});
