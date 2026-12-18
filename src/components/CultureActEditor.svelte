<script lang="ts">
  // Edits the culture log's activities: names, icons, order; add new ones, delete old ones.
  // Records of a deleted activity move to the first one left (not "planned", if possible).
  import { ArrowDown, ArrowUp, CalendarClock, Plus, Trash } from '@lucide/svelte';
  import Modal from './Modal.svelte';
  import Popover from './Popover.svelte';
  import { api, type CultureItem } from '../lib/api';
  import { ACT_ICONS, PLANNED, actIcon, actName, builtInName, cultureActs, newActId, saveCultureActs, type ActDef } from '../lib/cultureActs.svelte';
  import { t } from '../lib/i18n.svelte';
  import { data, toast } from '../lib/state.svelte';

  let { items, onclose }: { items: CultureItem[]; onclose: () => void } = $props();

  let draft = $state<ActDef[]>(cultureActs.list.map((a) => ({ ...a })));
  let iconFor = $state<{ index: number; anchor: HTMLElement } | null>(null);
  let saving = $state(false);

  const used = (id: string) => items.filter((c) => c.activity === id).length;
  const removed = $derived(cultureActs.list.filter((a) => !draft.some((d) => d.id === a.id)));
  /** Where records of deleted activities go. */
  const fallback = $derived(draft.find((a) => a.id !== PLANNED) ?? draft[0]);
  const moving = $derived(removed.reduce((n, a) => n + used(a.id), 0));

  function move(i: number, step: number) {
    const j = i + step;
    if (j < 0 || j >= draft.length) return;
    [draft[i], draft[j]] = [draft[j], draft[i]];
  }

  function add() {
    draft.push({ id: newActId(), label: '', icon: 'sparkles' });
    // Focus the new name field.
    setTimeout(() => document.querySelector<HTMLInputElement>('.act-row:last-child input')?.focus());
  }

  async function save() {
    if (!draft.length || saving) return;
    saving = true;
    try {
      if (fallback) for (const a of removed) if (used(a.id)) await api.moveCultureActivity(a.id, fallback.id);
      await saveCultureActs(draft);
      data.version++;
      toast(t('cul.actsSaved'), 'success');
      onclose();
    } catch (err) {
      toast(String(err), 'error');
    } finally {
      saving = false;
    }
  }
</script>

<Modal title={t('cul.actsTitle')} {onclose} width={520}>
  <p class="muted small hint">{t('cul.actsHint')}</p>
  <div class="acts">
    {#each draft as a, i (a.id)}
      {@const Icon = actIcon(a)}
      <div class="act-row">
        <button type="button" class="icon-pick" onclick={(e) => (iconFor = { index: i, anchor: e.currentTarget })} title={t('cul.actIcon')} aria-label={t('cul.actIcon')}>
          <Icon size={17} />
        </button>
        <div class="name">
          <input class="input" bind:value={a.label} placeholder={builtInName(a.id) || t('cul.actNamePlaceholder')} aria-label={t('cul.actName')} />
          {#if a.id === PLANNED}<span class="note faint small"><CalendarClock size={12} /> {t('cul.actPlannedNote')}</span>{/if}
          {#if used(a.id)}<span class="count faint small tabular">{t('cul.grassCount', { n: used(a.id) })}</span>{/if}
        </div>
        <button type="button" class="icon-btn" onclick={() => move(i, -1)} disabled={i === 0} aria-label={t('cul.actUp')}><ArrowUp size={15} /></button>
        <button type="button" class="icon-btn" onclick={() => move(i, 1)} disabled={i === draft.length - 1} aria-label={t('cul.actDown')}><ArrowDown size={15} /></button>
        <button type="button" class="icon-btn danger" onclick={() => draft.splice(i, 1)} disabled={draft.length === 1} aria-label={t('common.delete')}><Trash size={15} /></button>
      </div>
    {/each}
  </div>
  <button type="button" class="btn small ghost add" onclick={add}><Plus size={14} /> {t('cul.addAct')}</button>

  {#if moving && fallback}
    <p class="warn small">{t('cul.actsMove', { n: moving, to: actName(fallback) })}</p>
  {/if}

  {#snippet footer()}
    <span class="spacer"></span>
    <button class="btn ghost" onclick={onclose}>{t('common.cancel')}</button>
    <button class="btn primary" onclick={save} disabled={saving}>{t('common.save')}</button>
  {/snippet}
</Modal>

{#if iconFor}
  {@const at = iconFor.index}
  <Popover anchor={iconFor.anchor} onclose={() => (iconFor = null)} width={236}>
    <div class="icons">
      {#each Object.entries(ACT_ICONS) as [key, Icon] (key)}
        <button type="button" class="icon-choice" class:on={draft[at]?.icon === key} aria-label={key}
          onclick={() => { if (draft[at]) draft[at].icon = key; iconFor = null; }}>
          <Icon size={17} />
        </button>
      {/each}
    </div>
  </Popover>
{/if}

<style>
  .hint {
    margin: 0 0 12px;
    line-height: 1.5;
  }
  .acts {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .act-row {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .icon-pick {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    flex: none;
    margin-right: 4px;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    color: var(--primary);
    cursor: pointer;
  }
  .icon-pick:hover {
    border-color: var(--primary);
  }
  .name {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }
  .note {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .count {
    position: absolute;
    top: 11px;
    right: 12px;
    pointer-events: none;
  }
  .add {
    margin-top: 8px;
  }
  .warn {
    margin: 10px 0 0;
    padding: 8px 12px;
    border-radius: var(--radius-sm);
    background: color-mix(in srgb, var(--warning) 14%, transparent);
    color: var(--text);
  }
  .icons {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 4px;
  }
  .icon-choice {
    display: grid;
    place-items: center;
    width: 100%;
    height: 32px;
    border: none;
    border-radius: 8px;
    background: none;
    color: var(--muted);
    cursor: pointer;
  }
  .icon-choice:hover {
    background: var(--surface-2);
    color: var(--text);
  }
  .icon-choice.on {
    background: color-mix(in srgb, var(--primary) 14%, transparent);
    color: var(--primary);
  }
</style>
