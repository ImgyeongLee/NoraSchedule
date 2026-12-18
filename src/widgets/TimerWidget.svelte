<script lang="ts">
  // The simple countdown timer (Timer page): start, pause or reset it, or pick a preset. In the
  // overlay panel it mirrors the main window's timer (see timerSync.svelte.ts).
  import { AlarmClock, Pause, Play, RotateCcw } from '@lucide/svelte';
  import { t } from '../lib/i18n.svelte';
  import { ui } from '../lib/state.svelte';
  import { BASE_PRESETS, fmtLength, timer } from '../lib/timer.svelte';

  const R = 44;
  const C = 2 * Math.PI * R;
  const presets = $derived([...new Set([...BASE_PRESETS, ...timer.presets])].sort((a, b) => a - b).slice(0, 6));
  const status = $derived(
    timer.finished ? t('timer.finished') : timer.nonstop && timer.running ? t('timer.roundN', { n: timer.rounds + 1 }) : fmtLength(timer.seconds),
  );
</script>

<div class="widget" class:finished={timer.finished}>
  <div class="w-head">
    <button class="w-title" onclick={() => (ui.page = 'timer')}><span class="w-icon"><AlarmClock size={15} /></span>{t('w.timer')}</button>
  </div>
  <div class="body">
    <div class="ring">
      <svg viewBox="0 0 104 104" width="104" height="104">
        <circle cx="52" cy="52" r={R} class="track" />
        <circle cx="52" cy="52" r={R} class="progress" stroke-dasharray={C} stroke-dashoffset={C * (1 - timer.progress)} transform="rotate(-90 52 52)" />
      </svg>
      <span class="time tabular">{timer.text}</span>
    </div>
    <div class="side">
      <span class="status truncate">{status}</span>
      <div class="buttons">
        <button class="btn primary play" title={timer.running ? t('common.pause') : undefined} onclick={() => (timer.finished ? timer.done() : timer.toggle())}>
          {#if timer.running}<Pause size={16} />{:else}<Play size={16} />{/if}
          <span class="play-label">{timer.finished ? t('timer.done') : timer.running ? t('common.pause') : timer.started ? t('common.resume') : t('pomo.start')}</span>
        </button>
        {#if timer.started && !timer.finished}
          <button class="icon-btn" onclick={() => timer.done()} title={t('pomo.reset')}><RotateCcw size={16} /></button>
        {/if}
      </div>
      {#if !timer.running}
        <div class="presets">
          {#each presets as s (s)}
            <button class="chip" class:active={s === timer.seconds} onclick={() => timer.set(s)}>{fmtLength(s)}</button>
          {/each}
        </div>
      {/if}
    </div>
  </div>
</div>

<style>
  .widget {
    --c: var(--primary);
  }
  .widget.finished {
    --c: var(--success, #34c38f);
  }
  .body {
    container-type: inline-size;
    flex: 1;
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 0;
  }
  .ring {
    position: relative;
    flex: none;
    display: grid;
    place-items: center;
  }
  .ring svg {
    display: block;
  }
  .time {
    position: absolute;
    font-size: 19px;
    font-weight: 750;
  }
  .track {
    fill: none;
    stroke: var(--surface-2);
    stroke-width: 9;
  }
  .progress {
    fill: none;
    stroke: var(--c);
    stroke-width: 9;
    stroke-linecap: round;
    transition: stroke-dashoffset 0.3s linear;
  }
  .side {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
  .status {
    color: var(--c);
    font-weight: 700;
  }
  .buttons {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  /* Longer labels (e.g. Japanese) must stay inside a small tile. */
  .play {
    min-width: 0;
    max-width: 100%;
    padding-inline: 14px;
    background: var(--c);
    box-shadow: 0 4px 14px color-mix(in srgb, var(--c) 35%, transparent);
  }
  .play :global(svg) {
    flex: none;
  }
  .play-label {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* Narrow tiles: just the icon, so the label never spills out. */
  @container (max-width: 250px) {
    .play {
      padding-inline: 10px;
    }
    .play-label {
      display: none;
    }
  }
  .presets {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .chip {
    padding: 2px 8px;
    border: 1px solid var(--border);
    border-radius: 999px;
    background: var(--surface);
    color: var(--muted);
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;
  }
  .chip:hover {
    color: var(--text);
  }
  .chip.active {
    border-color: var(--c);
    color: var(--c);
  }
</style>
