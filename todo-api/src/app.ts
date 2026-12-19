import express, { NextFunction, Request, Response } from 'express';
import { PRIORITIES, TodoFilter, TodoStore, TodoUpdate } from './todoStore';
import { isIsoDate, isPriority } from './validation';

type Result<T> = { value: T } | { error: string };

const DUE_DATE_ERROR = 'dueDate must be an ISO 8601 date (YYYY-MM-DD) or null';
const PRIORITY_ERROR = `priority must be one of ${PRIORITIES.join(', ')}`;

function parseId(raw: string): number | undefined {
  if (!/^[1-9]\d*$/.test(raw)) return undefined;
  const id = Number(raw);
  return Number.isSafeInteger(id) ? id : undefined;
}

function parseTodoFields(body: unknown): Result<TodoUpdate> {
  const input = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const fields: TodoUpdate = {};

  if (input.title !== undefined) {
    if (typeof input.title !== 'string' || input.title.trim() === '') {
      return { error: 'title must be a non-empty string' };
    }
    fields.title = input.title.trim();
  }
  if (input.completed !== undefined) {
    if (typeof input.completed !== 'boolean') {
      return { error: 'completed must be a boolean' };
    }
    fields.completed = input.completed;
  }
  if (input.dueDate !== undefined) {
    if (input.dueDate !== null && !isIsoDate(input.dueDate)) {
      return { error: DUE_DATE_ERROR };
    }
    fields.dueDate = input.dueDate;
  }
  if (input.priority !== undefined) {
    if (!isPriority(input.priority)) {
      return { error: PRIORITY_ERROR };
    }
    fields.priority = input.priority;
  }
  return { value: fields };
}

function parseFilter(query: Request['query']): Result<TodoFilter> {
  const filter: TodoFilter = {};

  if (query.completed !== undefined) {
    if (query.completed !== 'true' && query.completed !== 'false') {
      return { error: 'completed must be true or false' };
    }
    filter.completed = query.completed === 'true';
  }
  if (query.priority !== undefined) {
    if (!isPriority(query.priority)) {
      return { error: PRIORITY_ERROR };
    }
    filter.priority = query.priority;
  }
  for (const key of ['dueDate', 'dueBefore', 'dueAfter'] as const) {
    const value = query[key];
    if (value === undefined) continue;
    if (!isIsoDate(value)) {
      return { error: `${key} must be an ISO 8601 date (YYYY-MM-DD)` };
    }
    filter[key] = value;
  }
  return { value: filter };
}

export function createApp(store: TodoStore = new TodoStore()) {
  const app = express();
  app.use(express.json());

  app.get('/todos', (req: Request, res: Response) => {
    const filter = parseFilter(req.query);
    if ('error' in filter) {
      return res.status(400).json({ error: filter.error });
    }
    res.json(store.list(filter.value));
  });

  app.post('/todos', (req: Request, res: Response) => {
    const title = req.body?.title;
    if (typeof title !== 'string' || title.trim() === '') {
      return res.status(400).json({ error: 'title is required' });
    }
    const fields = parseTodoFields({ dueDate: req.body.dueDate, priority: req.body.priority });
    if ('error' in fields) {
      return res.status(400).json({ error: fields.error });
    }
    const { dueDate, priority } = fields.value;
    res.status(201).json(store.add(title.trim(), { dueDate, priority }));
  });

  app.patch('/todos/:id', (req: Request, res: Response) => {
    const id = parseId(req.params.id);
    if (id === undefined) {
      return res.status(400).json({ error: 'invalid id' });
    }
    const fields = parseTodoFields(req.body);
    if ('error' in fields) {
      return res.status(400).json({ error: fields.error });
    }
    if (Object.keys(fields.value).length === 0) {
      return res
        .status(400)
        .json({ error: 'at least one of title, completed, dueDate, priority is required' });
    }
    const todo = store.update(id, fields.value);
    if (!todo) {
      return res.status(404).json({ error: 'todo not found' });
    }
    res.json(todo);
  });

  app.delete('/todos/:id', (req: Request, res: Response) => {
    const id = parseId(req.params.id);
    if (id === undefined) {
      return res.status(400).json({ error: 'invalid id' });
    }
    if (!store.remove(id)) {
      return res.status(404).json({ error: 'todo not found' });
    }
    res.status(204).send();
  });

  app.use((err: { status?: number; type?: string }, _req: Request, res: Response, _next: NextFunction) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'invalid JSON body' });
    }
    const status = err.status !== undefined && err.status >= 400 && err.status < 500 ? err.status : 500;
    res.status(status).json({ error: status === 500 ? 'internal server error' : 'invalid request' });
  });

  return app;
}
