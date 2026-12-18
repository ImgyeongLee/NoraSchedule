// To-dos as shown on the calendar (in their group's color): on their due date, or, with
// Settings → To-dos, done ones on the day they were done or added. Includes the ones removed
// from the to-do list but kept on the calendar.
import { api, type Todo } from './api';
import { calPrefs } from './calPrefs.svelte';
import { DEFAULT_COLOR } from './colors';
import { tsToDate } from './dates';
import { t } from './i18n.svelte';
import type { CalTodo } from './lanes';
import { data, mutate, toast } from './state.svelte';

/** The day a to-do goes on, or null when it has none. */
export function calendarDay(todo: Todo): string | null {
  if (todo.done && calPrefs.todoDoneDay === 'completed' && todo.completed_at) return tsToDate(todo.completed_at);
  if (todo.done && calPrefs.todoDoneDay === 'created') return tsToDate(todo.created_at);
  return todo.due;
}

export async function loadCalendarTodos(): Promise<CalTodo[]> {
  const [todos, groups] = await Promise.all([api.calendarTodos().catch(() => []), api.todoGroups().catch(() => [])]);
  const color = new Map(groups.map((g) => [g.id, g.color]));
  return todos.flatMap((todo) => {
    const day = calendarDay(todo);
    return day ? [{ todo, day, color: (todo.group_id !== null && color.get(todo.group_id)) || DEFAULT_COLOR }] : [];
  });
}

export function setCalendarTodoDone(todo: Todo, done: boolean) {
  return mutate(api.setTodoDone(todo.id, done), done ? t('cal.todoDone', { name: todo.title }) : undefined);
}

/** Deleting from the to-do list: kept on the calendar when Settings → To-dos says so. */
export function removeTodoFromList(todo: Todo, withSubs: boolean) {
  if (calPrefs.todoKeepOnCalendar) return hideTodo(todo);
  return mutate(api.deleteTodo(todo.id), withSubs ? t('todo.deletedWithSubs') : t('todo.deleted'));
}

/** Takes a to-do off the list (it stays on the calendar), with an undo. */
export async function hideTodo(todo: Todo) {
  try {
    await api.setTodoHidden(todo.id, true);
    data.version++;
    toast(t('todo.hiddenFromList', { name: todo.title }), 'info', {
      label: t('common.undo'),
      run: () => mutate(api.setTodoHidden(todo.id, false)),
    });
  } catch (err) {
    toast(String(err), 'error');
  }
}
