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
});
