<script lang="ts">
  // Fixed spending and income: things paid or earned again and again (rent, a phone bill, the
  // usual coffee, a salary, a set lesson fee), saved once and added to the book with one click.
  // Items with a day of the month are monthly ones; the rest are quick adds for any day.
  import { CalendarCheck, Check, GripVertical, ListPlus, Pencil, Plus, Trash } from '@lucide/svelte';
  import Modal from './Modal.svelte';
  import { api, type Expense, type ExpenseKind, type ExpensePreset } from '../lib/api';
  import { CATEGORIES, INCOME_CATEGORIES, categoryOf, currencySymbol, fmtMoney } from '../lib/expenses.svelte';
  import { t } from '../lib/i18n.svelte';
  import { openMenu } from '../lib/menu.svelte';
  import { numeric } from '../lib/numberInput';
  import { data, load, mutate, toast } from '../lib/state.svelte';

  let {
    kind,
    month,
    entries,
    date,
    draft,
  }: {
    /** The quick-add form's side; the card follows it. */
    kind: ExpenseKind;
    /** First day of the month shown (`YYYY-MM-01`). */
    month: string;
    /** That month's entries, to tell which items were already added. */
    entries: Expense[];
    /** The quick-add form's date, for items without a day of their own. */
    date: string;
    /** What is typed in the quick-add form, to start a new item from. */
    draft: { amount: string; category: string; note: string };
  } = $props();

  let presets = $state<ExpensePreset[]>([]);
  $effect(() => {
    data.version;
    load(api.expensePresets(), []).then((p) => (presets = p));
  });

  let tab = $state<ExpenseKind>('expense');
  $effect(() => {
    tab = kind;
  });
  const categoriesFor = (k: ExpenseKind) => (k === 'income' ? INCOME_CATEGORIES : CATEGORIES);

  const list = $derived(presets.filter((p) => p.kind === tab));
  /** How many times an item was added in the month shown (same name and category). */
  const timesAdded = (p: ExpensePreset) =>
    entries.filter((e) => e.kind === p.kind && e.category === p.category && e.note.trim() === p.name).length;
  const monthly = $derived(list.filter((p) => p.day !== null));
  const monthlyTotal = $derived(monthly.reduce((s, p) => s + p.amount, 0));
  const missing = $derived(monthly.filter((p) => timesAdded(p) === 0));

  /** The item's day in the month shown (the 31st falls on a shorter month's last day). */
  function dayIn(p: ExpensePreset) {
    if (p.day === null) return date;
    const [y, m] = month.split('-').map(Number);
    const last = new Date(y, m, 0).getDate();
    return `${month.slice(0, 8)}${String(Math.min(p.day, last)).padStart(2, '0')}`;
  }
  const entryOf = (p: ExpensePreset): Expense => ({
    id: 0,
    amount: p.amount,
    category: p.category,
    date: dayIn(p),
    note: p.name,
    kind: p.kind,
  });

  async function addOne(p: ExpensePreset) {
    await mutate(api.saveExpense(entryOf(p)), t('fx.added', { name: p.name, amount: fmtMoney(p.amount) }));
  }

  /** Adds every monthly item not added yet this month, with an undo. */
  async function addMissing() {
    const items = [...missing];
    const ids: number[] = [];
    try {
      for (const p of items) ids.push(await api.saveExpense(entryOf(p)));
    } catch (err) {
      toast(String(err), 'error');
    }
    data.version++;
    if (!ids.length) return;
    toast(t('fx.addedAll', { n: ids.length, amount: fmtMoney(items.slice(0, ids.length).reduce((s, p) => s + p.amount, 0)) }), 'success', {
      label: t('common.undo'),
      run: async () => {
        for (const id of ids) await api.deleteExpense(id).catch(() => {});
        data.version++;
      },
    });
  }

  // ---- add and edit items
  let editing = $state<ExpensePreset | null>(null);
  let editAmount = $state('');
  let editDay = $state('');
  function open(p: ExpensePreset) {
    editing = { ...p };
    editAmount = String(p.amount);
    editDay = p.day ? String(p.day) : '';
  }
  /** A new item starts from whatever is typed in the quick-add form. */
  function openNew() {
    const sameSide = categoriesFor(tab).some((c) => c.id === draft.category);
    open({
      id: 0,
      kind: tab,
      // A multi-line memo: its first line names the item.
      name: draft.note.trim().split('\n')[0].trim(),
      amount: Number(draft.amount) || 0,
      category: sameSide ? draft.category : categoriesFor(tab)[0].id,
      day: null,
      position: 0,
    });
    if (!(Number(draft.amount) > 0)) editAmount = '';
  }
  function setKind(k: ExpenseKind) {
    if (!editing || editing.kind === k) return;
    editing.kind = k;
    editing.category = categoriesFor(k)[0].id;
  }
  async function save() {
    if (!editing) return;
    const name = editing.name.trim();
    const amount = Number(editAmount);
    if (!name) return toast(t('fx.nameRequired'), 'error');
    if (!(amount > 0)) return toast(t('ex.invalidAmount'), 'error');
    const day = Number(editDay);
    const ok = await mutate(
      api.saveExpensePreset({ ...editing, name, amount, day: day >= 1 && day <= 31 ? day : null }),
      editing.id ? t('fx.saved') : t('fx.created', { name }),
    );
    if (ok !== undefined) {
      tab = editing.kind;
      editing = null;
    }
  }
  async function remove(p: ExpensePreset) {
    editing = null;
    try {
      const stored = await api.deleteExpensePreset(p.id);
      data.version++;
      toast(t('clip.deleted', { name: p.name }), 'info', {
        label: t('common.undo'),
        run: () => stored && mutate(api.saveExpensePreset({ ...stored, id: 0 })),
      });
    } catch (err) {
      toast(String(err), 'error');
    }
  }
  function menu(e: MouseEvent, p: ExpensePreset) {
    openMenu(e, [
      { label: t('fx.addNow'), icon: Plus, action: () => addOne(p) },
      { label: t('menu.edit'), icon: Pencil, action: () => open(p) },
      'separator',
      { label: t('menu.delete'), icon: Trash, danger: true, action: () => remove(p) },
    ]);
  }

  // ---- drag to reorder (moves live while dragging)
  let dragOrder = $state<ExpensePreset[] | null>(null);
  let dragId = $state<number | null>(null);
  let dragChanged = false;
  const shown = $derived(dragOrder ?? list);
  function dragStart(e: DragEvent, p: ExpensePreset) {
    e.dataTransfer?.setData('application/x-nora-preset', String(p.id));
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
    dragId = p.id;
    dragOrder = [...list];
    dragChanged = false;
  }
  function dragOver(e: DragEvent, target: ExpensePreset) {
    if (dragId === null || !dragOrder) return;
    e.preventDefault();
    if (target.id === dragId) return;
    const from = dragOrder.findIndex((x) => x.id === dragId);
    const to = dragOrder.findIndex((x) => x.id === target.id);
    if (from < 0 || to < 0) return;
    const next = [...dragOrder];
    next.splice(to, 0, ...next.splice(from, 1));
    dragOrder = next;
    dragChanged = true;
  }
  function dragEnd() {
    if (dragOrder && dragChanged) {
      const ids = dragOrder.map((x) => x.id);
      const place = new Map(ids.map((id, i) => [id, i]));
      presets = presets.map((x) => ({ ...x, position: place.get(x.id) ?? x.position })).sort((a, b) => a.position - b.position);
      api.reorderExpensePresets(ids).catch((err) => toast(String(err), 'error'));
    }
    dragId = null;
    dragOrder = null;
  }
</script>

<div class="card fixed" class:income={tab === 'income'}>
  <div class="head">
    <div class="segmented kind-pick">
      <button class:active={tab === 'expense'} onclick={() => (tab = 'expense')}>{t('fx.expense')}</button>
      <button class:active={tab === 'income'} onclick={() => (tab = 'income')}>{t('fx.income')}</button>
    </div>
    <span class="spacer"></span>
    {#if monthly.length}
      <span class="muted small tabular" title={t('fx.monthlyHint')}>{t('fx.monthlyTotal', { amount: fmtMoney(monthlyTotal) })}</span>
    {/if}
  </div>

  {#if list.length}
    <div class="items" role="list">
      {#each shown as p (p.id)}
        {@const c = categoryOf(p.category)}
        {@const n = timesAdded(p)}
        <div
          class="item"
          class:dragging={dragId === p.id}
          class:done={p.day !== null && n > 0}
          style:--c={c.color}
          role="listitem"
          draggable="true"
          ondragstart={(e) => dragStart(e, p)}
          ondragover={(e) => dragOver(e, p)}
          ondrop={(e) => e.preventDefault()}
          ondragend={dragEnd}
          oncontextmenu={(e) => menu(e, p)}
        >
          <span class="grip" aria-hidden="true"><GripVertical size={14} /></span>
          <button class="add" onclick={() => addOne(p)} title={t('fx.addHint', { date: dayIn(p).slice(5).replace('-', '/') })}>
            <span class="cat-icon"><c.icon size={16} /></span>
            <span class="text">
              <span class="name truncate">{p.name}</span>
              <span class="meta faint small">
                {#if p.day !== null}<CalendarCheck size={11} /> {t('fx.everyMonth', { day: p.day })}{:else}{t(c.label)}{/if}
                {#if n > 0}<span class="times"><Check size={11} strokeWidth={3} /> {p.day !== null ? t('fx.addedThisMonth') : t('fx.timesThisMonth', { n })}</span>{/if}
              </span>
            </span>
            <span class="amount tabular">{p.kind === 'income' ? '+' : ''}{fmtMoney(p.amount)}</span>
            <span class="plus"><Plus size={15} /></span>
          </button>
          <button class="icon-btn edit" onclick={() => open(p)} aria-label={t('menu.edit')}><Pencil size={14} /></button>
        </div>
      {/each}
    </div>
  {:else}
    <p class="muted small empty-text">{tab === 'income' ? t('fx.emptyIncome') : t('fx.emptyExpense')}</p>
  {/if}

  <div class="foot">
    <button class="btn small" onclick={openNew}><Plus size={15} /> {tab === 'income' ? t('fx.newIncome') : t('fx.newExpense')}</button>
    <span class="spacer"></span>
    {#if missing.length}
      <button class="btn small primary" onclick={addMissing} title={missing.map((p) => p.name).join(', ')}>
        <ListPlus size={15} /> {t('fx.addMissing', { n: missing.length })}
      </button>
    {/if}
  </div>
</div>

{#if editing}
  <Modal title={editing.id ? t('fx.edit') : editing.kind === 'income' ? t('fx.newIncome') : t('fx.newExpense')} onclose={() => (editing = null)} width={480}>
    <div class="segmented kind-pick">
      <button class:active={editing.kind === 'expense'} onclick={() => setKind('expense')}>{t('fx.expense')}</button>
      <button class:active={editing.kind === 'income'} onclick={() => setKind('income')}>{t('fx.income')}</button>
    </div>
    <div class="field">
      <label for="fx-name">{t('fx.name')}</label>
      <!-- svelte-ignore a11y_autofocus -->
      <input id="fx-name" class="input" autofocus placeholder={editing.kind === 'income' ? t('fx.namePlaceholderIncome') : t('fx.namePlaceholder')}
        bind:value={editing.name} onkeydown={(e) => e.key === 'Enter' && !e.isComposing && save()} />
    </div>
    <div class="form-row">
      <div class="field grow">
        <label for="fx-amount">{t('ex.amount')}</label>
        <div class="money">
          <span class="symbol">{currencySymbol()}</span>
          <input id="fx-amount" class="input tabular" type="text" use:numeric={{ decimal: true }} placeholder="0" bind:value={editAmount}
            onkeydown={(e) => e.key === 'Enter' && !e.isComposing && save()} />
        </div>
      </div>
      <div class="field day-field">
        <label for="fx-day">{t('fx.day')}</label>
        <div class="money">
          <input id="fx-day" class="input tabular" type="text" use:numeric={{ max: 31 }} placeholder={t('fx.dayNone')} bind:value={editDay}
            onkeydown={(e) => e.key === 'Enter' && !e.isComposing && save()} />
          <span class="unit">{t('fx.dayUnit')}</span>
        </div>
      </div>
    </div>
    <p class="faint small hint">{t('fx.dayHint')}</p>
    <div class="field">
      <span class="label">{t('ex.category')}</span>
      <div class="cats">
        {#each categoriesFor(editing.kind) as c (c.id)}
          <button type="button" class="cat" class:on={editing.category === c.id} style:--c={c.color} onclick={() => editing && (editing.category = c.id)}>
            <span class="cat-icon"><c.icon size={16} /></span>
            <span class="truncate">{t(c.label)}</span>
          </button>
        {/each}
      </div>
    </div>
    {#snippet footer()}
      {#if editing?.id}
        {@const p = editing}
        <button class="btn ghost danger" onclick={() => remove(p)}><Trash size={15} /> {t('common.delete')}</button>
      {/if}
      <span class="spacer"></span>
      <button class="btn ghost" onclick={() => (editing = null)}>{t('common.cancel')}</button>
      <button class="btn primary" onclick={save}>{t('common.save')}</button>
    {/snippet}
  </Modal>
{/if}

<style>
  .fixed {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .head,
  .foot {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }
  .kind-pick button {
    height: 28px;
    padding: 0 12px;
    font-size: 12.5px;
  }
  .items {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .item {
    position: relative;
    display: flex;
    align-items: center;
    gap: 2px;
    border-radius: 12px;
  }
  .item:hover {
    background: var(--surface-2);
  }
  .item.dragging {
    opacity: 0.45;
  }
  .grip {
    display: grid;
    place-items: center;
    width: 16px;
    flex: none;
    color: var(--faint);
    opacity: 0;
    cursor: grab;
  }
  .item:hover .grip {
    opacity: 1;
  }
  .add {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 7px 6px;
    border: none;
    background: none;
    text-align: left;
    cursor: pointer;
  }
  .cat-icon {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    flex: none;
    border-radius: 10px;
    color: var(--c);
    background: color-mix(in srgb, var(--c) 14%, transparent);
  }
  .text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .name {
    font-weight: 650;
  }
  .meta {
    display: flex;
    align-items: center;
    gap: 4px;
    white-space: nowrap;
  }
  .times {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    margin-left: 4px;
    color: var(--success);
    font-weight: 650;
  }
  .amount {
    font-weight: 700;
    white-space: nowrap;
  }
  .income .amount {
    color: var(--success);
  }
  .item.done .name,
  .item.done .amount {
    color: var(--muted);
  }
  .plus {
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    flex: none;
    border-radius: 8px;
    color: var(--primary);
    background: var(--primary-soft);
    opacity: 0.55;
  }
  .income .plus {
    color: var(--success);
    background: color-mix(in srgb, var(--success) 14%, transparent);
  }
  .add:hover .plus {
    opacity: 1;
  }
  .edit {
    opacity: 0;
  }
  .item:hover .edit {
    opacity: 1;
  }
  .empty-text {
    margin: 0;
    padding: 4px 2px;
  }
  .form-row {
    display: flex;
    gap: 12px;
  }
  .grow {
    flex: 1;
    min-width: 0;
  }
  .day-field {
    width: 130px;
  }
  .money {
    position: relative;
    display: flex;
    align-items: center;
  }
  .money .symbol {
    position: absolute;
    left: 12px;
    color: var(--muted);
    font-weight: 650;
  }
  .money .symbol + .input {
    padding-left: 30px;
  }
  .money .unit {
    position: absolute;
    right: 12px;
    color: var(--faint);
    font-size: 13px;
    pointer-events: none;
  }
  .hint {
    margin: -6px 0 0;
  }
  .cats {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
    gap: 6px;
  }
  .cat {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    min-width: 0;
    padding: 8px 4px;
    border: 1.5px solid var(--border);
    border-radius: 12px;
    background: var(--surface);
    color: var(--muted);
    font-size: 12px;
    font-weight: 650;
    cursor: pointer;
  }
  .cat .truncate {
    max-width: 100%;
  }
  .cat.on {
    border-color: var(--c);
    background: color-mix(in srgb, var(--c) 10%, var(--surface));
    color: var(--text);
  }
</style>
