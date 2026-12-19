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

  describe('dueDate and priority', () => {
    const create = (body: object) => request(app).post('/todos').send(body);

    it('defaults dueDate to null and priority to medium', async () => {
      const res = await create({ title: 'a' });
      expect(res.body).toMatchObject({ dueDate: null, priority: 'medium' });
    });

    it('creates a todo with dueDate and priority', async () => {
      const res = await create({ title: 'a', dueDate: '2026-12-31', priority: 'high' });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ title: 'a', dueDate: '2026-12-31', priority: 'high' });
    });

    it.each([
      [{ dueDate: '2026-02-30' }],
      [{ dueDate: '2026/12/31' }],
      [{ dueDate: 20261231 }],
      [{ priority: 'urgent' }],
      [{ priority: null }],
    ])('rejects invalid fields on create: %p', async (fields) => {
      const res = await create({ title: 'a', ...fields });
      expect(res.status).toBe(400);
      expect((await request(app).get('/todos')).body).toEqual([]);
    });
  });

  describe('GET /todos filters', () => {
    beforeEach(async () => {
      await request(app).post('/todos').send({ title: 'no due', priority: 'low' });
      await request(app).post('/todos').send({ title: 'jan', dueDate: '2027-01-10', priority: 'high' });
      await request(app).post('/todos').send({ title: 'feb', dueDate: '2027-02-10' });
      await request(app).patch('/todos/2').send({ completed: true });
    });

    const titles = async (query: string) => {
      const res = await request(app).get(`/todos${query}`);
      expect(res.status).toBe(200);
      return res.body.map((t: { title: string }) => t.title);
    };

    it('filters by completed', async () => {
      expect(await titles('?completed=true')).toEqual(['jan']);
      expect(await titles('?completed=false')).toEqual(['no due', 'feb']);
    });

    it('filters by priority', async () => {
      expect(await titles('?priority=high')).toEqual(['jan']);
      expect(await titles('?priority=medium')).toEqual(['feb']);
    });

    it('filters by dueDate, dueBefore and dueAfter', async () => {
      expect(await titles('?dueDate=2027-01-10')).toEqual(['jan']);
      expect(await titles('?dueBefore=2027-02-01')).toEqual(['jan']);
      expect(await titles('?dueAfter=2027-01-10')).toEqual(['feb']);
    });

    it('combines filters', async () => {
      expect(await titles('?completed=false&dueBefore=2027-12-31')).toEqual(['feb']);
      expect(await titles('?priority=low&dueBefore=2027-12-31')).toEqual([]);
    });

    it.each([
      '?completed=yes',
      '?priority=urgent',
      '?dueBefore=2027-13-01',
      '?dueAfter=tomorrow',
      '?dueDate=2027-01-10&dueDate=2027-02-10',
    ])('returns 400 for an invalid query %s', async (query) => {
      expect((await request(app).get(`/todos${query}`)).status).toBe(400);
    });
  });

  describe('PATCH /todos/:id with other fields', () => {
    beforeEach(async () => {
      await request(app).post('/todos').send({ title: 'a', dueDate: '2026-12-31' });
    });

    it('updates title, dueDate and priority together', async () => {
      const res = await request(app)
        .patch('/todos/1')
        .send({ title: ' b ', dueDate: '2027-01-15', priority: 'high' });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ title: 'b', dueDate: '2027-01-15', priority: 'high', completed: false });
    });

    it('clears dueDate with null', async () => {
      const res = await request(app).patch('/todos/1').send({ dueDate: null });
      expect(res.status).toBe(200);
      expect(res.body.dueDate).toBeNull();
    });

    it('returns 400 when no updatable field is given', async () => {
      expect((await request(app).patch('/todos/1').send({})).status).toBe(400);
      expect((await request(app).patch('/todos/1').send({ foo: 1 })).status).toBe(400);
    });

    it.each([[{ title: '' }], [{ title: 1 }], [{ dueDate: '2026-02-30' }], [{ priority: 'urgent' }]])(
      'returns 400 for invalid field %p',
      async (fields) => {
        expect((await request(app).patch('/todos/1').send(fields)).status).toBe(400);
      },
    );

    it('does not apply any change when one field is invalid', async () => {
      const res = await request(app).patch('/todos/1').send({ title: 'b', priority: 'urgent' });
      expect(res.status).toBe(400);
      const [todo] = (await request(app).get('/todos')).body;
      expect(todo).toMatchObject({ title: 'a', priority: 'medium' });
    });

    it('returns 404 for a missing todo', async () => {
      expect((await request(app).patch('/todos/99').send({ title: 'b' })).status).toBe(404);
    });
  });

  describe('regressions', () => {
    it.each([['false'], [true], [null], [1]])(
      'ignores completed (%p) on create and creates an uncompleted todo',
      async (completed) => {
        const res = await request(app).post('/todos').send({ title: 'a', completed });
        expect(res.status).toBe(201);
        expect(res.body.completed).toBe(false);
      },
    );

    it.each([
      ['post', '/todos'],
      ['patch', '/todos/1'],
    ] as const)('returns a JSON 400 error for malformed JSON on %s %s', async (method, path) => {
      await request(app).post('/todos').send({ title: 'a' });
      const res = await request(app)[method](path).set('Content-Type', 'application/json').send('{"title":');
      expect(res.status).toBe(400);
      expect(res.headers['content-type']).toMatch(/application\/json/);
      expect(res.body).toEqual({ error: 'invalid JSON body' });
      expect((await request(app).get('/todos')).body).toHaveLength(1);
    });
  });
});
