<script lang="ts">
  // A text field with suggestions, in place of <input list> + <datalist>. WebKit's own
  // datalist pop-up can black out and hang the app window on macOS, so the list opens in
  // our popover instead (see Popover.svelte). Anything can still be typed; the list only
  // helps. Keyboard: ↓/↑ move, Enter picks the highlighted one, Escape closes.
  import { tick } from 'svelte';
  import Popover from './Popover.svelte';

  let {
    value = $bindable(''),
    options,
    oninput,
    id,
    placeholder = '',
    label,
    class: className = '',
    onkeydown: keydown,
  }: {
    value: string;
    options: string[];
    /** Called on every change: typing and picking. */
    oninput?: (value: string) => void;
    id?: string;
    placeholder?: string;
    /** Accessible name when there is no visible <label for={id}>. */
    label?: string;
    class?: string;
    onkeydown?: (e: KeyboardEvent) => void;
  } = $props();

  const uid = `suggest-${Math.random().toString(36).slice(2, 9)}`;
  let input = $state<HTMLInputElement>();
  let list = $state<HTMLDivElement>();
  let open = $state(false);
  let active = $state(-1);

  // Matches for what is typed; everything when the field is empty or holds a choice as is.
  const shown = $derived.by(() => {
    const unique = [...new Set(options.map((o) => o.trim()).filter(Boolean))];
    const q = value.trim().toLowerCase();
    if (!q || unique.some((o) => o.toLowerCase() === q)) return unique;
    return unique.filter((o) => o.toLowerCase().includes(q));
  });

  function show() {
    open = true;
    active = -1;
  }

  function set(v: string) {
    value = v;
    oninput?.(v);
  }

  function pick(o: string) {
    open = false;
    active = -1;
    set(o);
    input?.focus();
  }

  async function move(step: number) {
    if (!open) show();
    if (!shown.length) return;
    active = (active + step + shown.length + (active < 0 && step < 0 ? 1 : 0)) % shown.length;
    await tick();
    list?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }

  function onkeydown(e: KeyboardEvent) {
    // Keys that finish a Korean (or any IME) syllable belong to the IME.
    if (e.isComposing || e.keyCode === 229) return keydown?.(e);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      move(e.key === 'ArrowDown' ? 1 : -1);
      return;
    }
    if (e.key === 'Enter' && open && shown[active]) {
      e.preventDefault();
      pick(shown[active]);
      return;
    }
    if (e.key === 'Tab') open = false;
    keydown?.(e);
  }
</script>

<input
  bind:this={input}
  {id}
  class="input {className}"
  {placeholder}
  {value}
  autocomplete="off"
  role="combobox"
  aria-label={label}
  aria-autocomplete="list"
  aria-expanded={open && shown.length > 0}
  aria-controls={uid}
  aria-activedescendant={open && active >= 0 ? `${uid}-${active}` : undefined}
  oninput={(e) => {
    set(e.currentTarget.value);
    if (!open) show();
    else active = -1;
  }}
  onclick={() => !open && show()}
  onblur={() => (open = false)}
  {onkeydown}
/>

{#if open && shown.length && input}
  <Popover anchor={input} onclose={() => (open = false)} width={Math.max(input.offsetWidth, 180)}>
    <div class="options" id={uid} bind:this={list} role="listbox" aria-label={label}>
      {#each shown as o, i (o)}
        <!-- mousedown keeps the focus (and the IME) in the field while picking -->
        <button
          type="button"
          tabindex="-1"
          id="{uid}-{i}"
          class="option"
          class:active={i === active}
          class:selected={o === value.trim()}
          data-i={i}
          role="option"
          aria-selected={i === active}
          onmousedown={(e) => e.preventDefault()}
          onmouseenter={() => (active = i)}
          onclick={() => pick(o)}
        >
          <span class="truncate">{o}</span>
        </button>
      {/each}
    </div>
  </Popover>
{/if}

<style>
  .options {
    display: flex;
    flex-direction: column;
    gap: 2px;
    max-height: 240px;
    overflow-y: auto;
    margin: -6px;
  }
  .option {
    display: flex;
    align-items: center;
    min-height: 34px;
    flex: none;
    padding: 0 10px;
    border: none;
    border-radius: 10px;
    background: none;
    color: var(--text);
    font-size: 13.5px;
    font-weight: 550;
    text-align: left;
    cursor: pointer;
  }
  .option.active {
    background: var(--surface-2);
  }
  .option.selected {
    color: var(--primary);
    font-weight: 650;
  }
</style>
