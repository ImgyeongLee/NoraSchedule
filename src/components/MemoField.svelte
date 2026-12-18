<script lang="ts">
  // The money book's memo: a few lines that grow with the text, plus saved templates that can be
  // dropped in with one click. Enter starts a new line; ⌘/Ctrl+Enter submits.
  import { tick } from 'svelte';
  import { BookmarkPlus, FileText, Trash } from '@lucide/svelte';
  import Popover from './Popover.svelte';
  import { loadNoteTemplates, noteTemplates, saveNoteTemplates } from '../lib/expenses.svelte';
  import { t } from '../lib/i18n.svelte';
  import { toast } from '../lib/state.svelte';

  let {
    value = $bindable(''),
    placeholder = '',
    id,
    onsubmit,
  }: {
    value: string;
    placeholder?: string;
    id?: string;
    onsubmit?: () => void;
  } = $props();

  let area = $state<HTMLTextAreaElement>();
  let button = $state<HTMLButtonElement>();
  let open = $state(false);

  $effect(() => {
    loadNoteTemplates();
  });

  /** Grows with the text, between 3 and 10 lines. */
  function fit() {
    if (!area) return;
    area.style.height = 'auto';
    area.style.height = `${Math.min(area.scrollHeight + 2, 10 * 21 + 22)}px`;
  }
  $effect(() => {
    value;
    tick().then(fit);
  });

  async function use(template: string) {
    open = false;
    value = value.trim() ? `${value.trimEnd()}\n${template}` : template;
    await tick();
    area?.focus();
    area?.setSelectionRange(value.length, value.length);
  }

  const current = $derived(value.trim());
  const saved = $derived(noteTemplates.list.includes(current));

  async function saveCurrent() {
    if (!current || saved) return;
    await saveNoteTemplates([...noteTemplates.list, current]);
    toast(t('ex.tplSaved'), 'success');
  }

  async function remove(i: number) {
    const removed = noteTemplates.list[i];
    await saveNoteTemplates(noteTemplates.list.filter((_, j) => j !== i));
    toast(t('ex.tplDeleted'), 'info', {
      label: t('common.undo'),
      run: () => saveNoteTemplates([...noteTemplates.list.slice(0, i), removed, ...noteTemplates.list.slice(i)]),
    });
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.isComposing) {
      e.preventDefault();
      onsubmit?.();
    }
  }
</script>

<div class="memo">
  <textarea bind:this={area} {id} class="textarea" rows="3" {placeholder} bind:value {onkeydown} oninput={fit}></textarea>
  <div class="foot">
    <button bind:this={button} type="button" class="tpl-btn" class:open onclick={() => (open = !open)} aria-expanded={open}>
      <FileText size={14} /> {t('ex.templates')}
      {#if noteTemplates.list.length}<span class="n">{noteTemplates.list.length}</span>{/if}
    </button>
    <span class="spacer"></span>
    {#if onsubmit}<span class="faint small">{t('ex.memoSubmitHint')}</span>{/if}
  </div>
</div>

{#if open && button}
  <Popover anchor={button} onclose={() => (open = false)} width={300}>
    <div class="tpl">
      {#if noteTemplates.list.length}
        <div class="list">
          {#each noteTemplates.list as tpl, i (i)}
            <div class="tpl-row">
              <button type="button" class="use" onclick={() => use(tpl)} title={tpl}>
                <span class="first truncate">{tpl.split('\n')[0]}</span>
                {#if tpl.includes('\n')}<span class="faint small truncate">{tpl.split('\n').slice(1).join(' · ')}</span>{/if}
              </button>
              <button type="button" class="icon-btn del" onclick={() => remove(i)} aria-label={t('common.delete')}><Trash size={14} /></button>
            </div>
          {/each}
        </div>
      {:else}
        <p class="faint small empty-tpl">{t('ex.tplEmpty')}</p>
      {/if}
      <button type="button" class="btn small save" onclick={saveCurrent} disabled={!current || saved}>
        <BookmarkPlus size={14} /> {saved ? t('ex.tplAlready') : t('ex.tplSave')}
      </button>
    </div>
  </Popover>
{/if}

<style>
  .memo {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }
  .textarea {
    min-height: calc(3 * 1.5em + 22px);
    resize: none;
    overflow-y: auto;
  }
  .foot {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .tpl-btn {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 28px;
    padding: 0 10px;
    border: 1px solid var(--border);
    border-radius: 999px;
    background: var(--surface);
    color: var(--muted);
    font-size: 12.5px;
    font-weight: 650;
    cursor: pointer;
  }
  .tpl-btn:hover,
  .tpl-btn.open {
    border-color: var(--primary);
    color: var(--primary);
  }
  .n {
    font-size: 11px;
    font-weight: 750;
    opacity: 0.75;
  }
  .tpl {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .list {
    display: flex;
    flex-direction: column;
    gap: 2px;
    max-height: 260px;
    overflow-y: auto;
    margin: -4px -4px 0;
  }
  .tpl-row {
    display: flex;
    align-items: center;
    gap: 2px;
    border-radius: 10px;
  }
  .tpl-row:hover {
    background: var(--surface-2);
  }
  .use {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    padding: 7px 10px;
    border: none;
    background: none;
    color: var(--text);
    text-align: left;
    cursor: pointer;
  }
  .first {
    font-size: 13.5px;
    font-weight: 600;
  }
  .del {
    opacity: 0;
  }
  .tpl-row:hover .del {
    opacity: 1;
  }
  .empty-tpl {
    margin: 0;
    line-height: 1.5;
  }
  .save {
    align-self: stretch;
    justify-content: center;
  }
</style>
