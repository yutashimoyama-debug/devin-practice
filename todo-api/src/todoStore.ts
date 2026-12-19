export interface Todo {
  id: number;
  title: string;
  completed: boolean;
  createdAt: string;
}

export class TodoStore {
  private todos: Todo[] = [];
  private nextId = 1;

  list(): Todo[] {
    return [...this.todos];
  }

  add(title: string): Todo {
    const todo: Todo = {
      id: this.nextId++,
      title,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    this.todos.push(todo);
    return todo;
  }

  setCompleted(id: number, completed: boolean): Todo | undefined {
    const todo = this.todos.find((t) => t.id === id);
    if (todo) todo.completed = completed;
    return todo;
  }

  remove(id: number): boolean {
    const index = this.todos.findIndex((t) => t.id === id);
    if (index === -1) return false;
    this.todos.splice(index, 1);
    return true;
  }
}
