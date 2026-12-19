import express, { Request, Response } from 'express';
import { TodoStore } from './todoStore';

export function createApp(store: TodoStore = new TodoStore()) {
  const app = express();
  app.use(express.json());

  const parseId = (raw: string): number | undefined => {
    if (!/^[1-9]\d*$/.test(raw)) return undefined;
    const id = Number(raw);
    return Number.isSafeInteger(id) ? id : undefined;
  };

  app.get('/todos', (_req: Request, res: Response) => {
    res.json(store.list());
  });

  app.post('/todos', (req: Request, res: Response) => {
    const title = req.body?.title;
    if (typeof title !== 'string' || title.trim() === '') {
      return res.status(400).json({ error: 'title is required' });
    }
    res.status(201).json(store.add(title.trim()));
  });

  app.patch('/todos/:id', (req: Request, res: Response) => {
    const id = parseId(req.params.id);
    if (id === undefined) {
      return res.status(400).json({ error: 'invalid id' });
    }
    const completed = req.body?.completed;
    if (typeof completed !== 'boolean') {
      return res.status(400).json({ error: 'completed must be a boolean' });
    }
    const todo = store.setCompleted(id, completed);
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

  return app;
}
