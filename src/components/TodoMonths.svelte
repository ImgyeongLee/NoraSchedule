<script lang="ts">
  // Todos sorted into months: by their deadline, or — without one — the month they were finished
  // (done) or added (still open). Newest month first; each month folds away, and past months
  // with nothing left to do start folded.
  import { ChevronDown } from '@lucide/svelte';
  import TodoItem from '../pages/TodoItem.svelte';
  import type { Todo, TodoGroup } from '../lib/api';
  import { fmt, today, tsToDate } from '../lib/dates';
  import { t } from '../lib/i18n.svelte';

  let {
    roots,
    children,
    groups,
    showDone,
    showGroup,
    onedit,
  }: {
    /** Top-level todos of the current list, finished ones included. */
    roots: Todo[];
    children: Map<number, Todo[]>;
    groups: Map<number, TodoGroup>;
    showDone: boolean;
    showGroup: boolean;
    onedit: (t: Todo) => void;
  } = $props();

  const thisMonth = today().slice(0, 7);

  const monthOf = (x: Todo) =>
    (x.due ?? tsToDate(x.done && x.completed_at ? x.completed_at : x.created_at)).slice(0, 7);

  const months = $derived.by(() => {
    const map = new Map<string, Todo[]>();
    for (const x of roots) {
      const key = monthOf(x);
      map.set(key, [...(map.get(key) ?? []), x]);
    }
    return [...map.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([key, list]) => {
        const sorted = list.sort(
          (a, b) => Number(a.done) - Number(b.done) || (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.created_at - b.created_at,
        );
        return { key, all: sorted, shown: sorted.filter((x) => showDone || !x.done), done: sorted.filter((x) => x.done).length };
      });
  });

  // Folded or unfolded by hand, remembered in this browser; otherwise the default above.
  const FOLD_KEY = 'nora.todos.monthsOpen';
  function readFolds(): Record<string, boolean> {
    try {
      return JSON.parse(localStorage.getItem(FOLD_KEY) ?? '{}') ?? {};
    } catch {
      return {};
    }
  }
  let folds = $state<Record<string, boolean>>(readFolds());
  $effect(() => {
    const value = JSON.stringify(folds);
    try {
      localStorage.setItem(FOLD_KEY, value);
    } catch {
      /* not remembered; fine */
    }
  });
  const isOpen = (m: { key: string; all: Todo[]; done: number }) => folds[m.key] ?? (m.key >= thisMonth || m.done < m.all.length);
  const label = (key: string) => fmt(`${key}-01`, key.startsWith(thisMonth.slice(0, 4)) ? { month: 'long' } : { year: 'numeric', month: 'long' });
</script>

<div class="months">
  {#each months as m (m.key)}
    {@const open = isOpen(m)}
    <section class="month card" class:current={m.key === thisMonth}>
      <button class="month-head" onclick={() => (folds[m.key] = !open)} aria-expanded={open}>
        <span class="chev" class:closed={!open}><ChevronDown size={16} /></span>
        <span class="name">{label(m.key)}</span>
        {#if m.key === thisMonth}<span class="badge">{t('todo.thisMonth')}</span>{/if}
        <span class="spacer"></span>
        <span class="muted small tabular">{t('todo.doneOf', { done: m.done, total: m.all.length })}</span>
        <span class="bar"><span style:width="{(m.done / m.all.length) * 100}%"></span></span>
      </button>
      {#if open}
        <div class="items" role="list">
          {#each m.shown as todo (todo.id)}
            <TodoItem {todo} {children} {groups} {showDone} {showGroup} {onedit} />
          {:else}
            <p class="faint small none">{t('todo.monthAllDone')}</p>
          {/each}
        </div>
      {/if}
    </section>
  {:else}
    <div class="card"><p class="faint small none">{t('todo.nothingYet')}</p></div>
  {/each}
</div>

<style>
  .months {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .month {
    padding: 4px;
  }
  .month.current {
    box-shadow: 0 0 0 1.5px color-mix(in srgb, var(--primary) 45%, transparent), var(--shadow-sm);
  }
  .month-head {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 10px 12px;
    border: none;
    border-radius: 12px;
    background: none;
    color: var(--text);
    text-align: left;
    cursor: pointer;
  }
  .month-head:hover {
    background: var(--surface-2);
  }
  .chev {
    display: grid;
    color: var(--muted);
    transition: transform 0.15s;
  }
  .chev.closed {
    transform: rotate(-90deg);
  }
  .name {
    font-size: 15px;
    font-weight: 750;
  }
  .badge {
    padding: 2px 8px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--primary) 14%, transparent);
    color: var(--primary);
    font-size: 11px;
    font-weight: 700;
  }
  .bar {
    width: 70px;
    height: 5px;
    border-radius: 5px;
    background: var(--surface-3);
    overflow: hidden;
  }
  .bar span {
    display: block;
    height: 100%;
    background: var(--success);
    transition: width 0.3s ease;
  }
  .items {
    display: flex;
    flex-direction: column;
    padding: 0 4px 4px;
  }
  .none {
    margin: 0;
    padding: 10px 14px 12px;
  }
</style>
