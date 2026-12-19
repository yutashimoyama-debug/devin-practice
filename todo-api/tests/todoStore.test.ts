import { TodoStore } from '../src/todoStore';

describe('TodoStore', () => {
  let store: TodoStore;

  beforeEach(() => {
    store = new TodoStore();
  });

  it('starts empty', () => {
    expect(store.list()).toEqual([]);
  });

  it('adds todos with incrementing ids and completed=false', () => {
    const a = store.add('a');
    const b = store.add('b');
    expect(a).toMatchObject({ id: 1, title: 'a', completed: false });
    expect(b.id).toBe(2);
    expect(store.list()).toHaveLength(2);
  });

  it('updates completed state', () => {
    const todo = store.add('a');
    expect(store.setCompleted(todo.id, true)?.completed).toBe(true);
    expect(store.setCompleted(todo.id, false)?.completed).toBe(false);
  });

  it('returns undefined when updating a missing todo', () => {
    expect(store.setCompleted(999, true)).toBeUndefined();
  });

  it('removes todos', () => {
    const todo = store.add('a');
    expect(store.remove(todo.id)).toBe(true);
    expect(store.list()).toEqual([]);
    expect(store.remove(todo.id)).toBe(false);
  });

  it('defaults dueDate to null and priority to medium', () => {
    expect(store.add('a')).toMatchObject({ dueDate: null, priority: 'medium' });
  });

  it('adds todos with dueDate and priority', () => {
    expect(store.add('a', { dueDate: '2026-12-31', priority: 'high' })).toMatchObject({
      dueDate: '2026-12-31',
      priority: 'high',
    });
  });

  it('updates only the given fields', () => {
    const todo = store.add('a', { dueDate: '2026-12-31' });
    const updated = store.update(todo.id, { title: 'b', priority: 'low' });
    expect(updated).toMatchObject({ title: 'b', priority: 'low', completed: false, dueDate: '2026-12-31' });
    expect(store.update(todo.id, { dueDate: null })?.dueDate).toBeNull();
    expect(store.update(999, { title: 'x' })).toBeUndefined();
  });

  describe('list filters', () => {
    beforeEach(() => {
      store.add('no due', { priority: 'low' });
      store.add('jan', { dueDate: '2027-01-10', priority: 'high' });
      store.add('feb', { dueDate: '2027-02-10' });
      store.setCompleted(2, true);
    });

    const titles = (todos: { title: string }[]) => todos.map((t) => t.title);

    it('filters by completed', () => {
      expect(titles(store.list({ completed: true }))).toEqual(['jan']);
      expect(titles(store.list({ completed: false }))).toEqual(['no due', 'feb']);
    });

    it('filters by priority', () => {
      expect(titles(store.list({ priority: 'medium' }))).toEqual(['feb']);
    });

    it('filters by exact dueDate', () => {
      expect(titles(store.list({ dueDate: '2027-02-10' }))).toEqual(['feb']);
    });

    it('filters by dueBefore / dueAfter (exclusive, todos without dueDate excluded)', () => {
      expect(titles(store.list({ dueBefore: '2027-02-10' }))).toEqual(['jan']);
      expect(titles(store.list({ dueAfter: '2027-01-10' }))).toEqual(['feb']);
      expect(titles(store.list({ dueAfter: '2027-01-01', dueBefore: '2027-12-31' }))).toEqual(['jan', 'feb']);
    });

    it('combines filters', () => {
      expect(titles(store.list({ completed: false, dueBefore: '2027-12-31' }))).toEqual(['feb']);
    });
  });
});
