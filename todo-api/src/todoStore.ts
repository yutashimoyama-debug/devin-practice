export const PRIORITIES = ['low', 'medium', 'high'] as const;
export type Priority = (typeof PRIORITIES)[number];

export interface Todo {
  id: number;
  title: string;
  completed: boolean;
  dueDate: string | null;
  priority: Priority;
  createdAt: string;
}

export interface NewTodoOptions {
  dueDate?: string | null;
  priority?: Priority;
}

export type TodoUpdate = Partial<Pick<Todo, 'title' | 'completed' | 'dueDate' | 'priority'>>;

export interface TodoFilter {
  completed?: boolean;
  priority?: Priority;
  dueDate?: string;
  dueBefore?: string;
  dueAfter?: string;
}

export class TodoStore {
  private todos: Todo[] = [];
  private nextId = 1;

  list(filter: TodoFilter = {}): Todo[] {
    const { completed, priority, dueDate, dueBefore, dueAfter } = filter;
    return this.todos.filter(
      (t) =>
        (completed === undefined || t.completed === completed) &&
        (priority === undefined || t.priority === priority) &&
        (dueDate === undefined || t.dueDate === dueDate) &&
        (dueBefore === undefined || (t.dueDate !== null && t.dueDate < dueBefore)) &&
        (dueAfter === undefined || (t.dueDate !== null && t.dueDate > dueAfter)),
    );
  }

  add(title: string, options: NewTodoOptions = {}): Todo {
    const todo: Todo = {
      id: this.nextId++,
      title,
      completed: false,
      dueDate: options.dueDate ?? null,
      priority: options.priority ?? 'medium',
      createdAt: new Date().toISOString(),
    };
    this.todos.push(todo);
    return todo;
  }

  update(id: number, changes: TodoUpdate): Todo | undefined {
    const todo = this.todos.find((t) => t.id === id);
    if (!todo) return undefined;
    if (changes.title !== undefined) todo.title = changes.title;
    if (changes.completed !== undefined) todo.completed = changes.completed;
    if (changes.dueDate !== undefined) todo.dueDate = changes.dueDate;
    if (changes.priority !== undefined) todo.priority = changes.priority;
    return todo;
  }

  setCompleted(id: number, completed: boolean): Todo | undefined {
    return this.update(id, { completed });
  }

  remove(id: number): boolean {
    const index = this.todos.findIndex((t) => t.id === id);
    if (index === -1) return false;
    this.todos.splice(index, 1);
    return true;
  }
}
