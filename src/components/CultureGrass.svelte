<script lang="ts">
  // The culture log's activity grid: one square per day, greener the more was seen or done,
  // a column per week. Click a day to show only what happened that day.
  import { Sprout } from '@lucide/svelte';
  import { grassWeeks } from '../lib/culture';
  import type { DateStr } from '../lib/api';
  import { fmt, today } from '../lib/dates';
  import { t } from '../lib/i18n.svelte';

  let {
    days,
    picked = $bindable(null),
  }: {
    /** Titles done on each day. */
    days: Map<DateStr, string[]>;
    /** The day the list is narrowed to, if any. */
    picked?: DateStr | null;
  } = $props();

  /** null = the last 12 months. */
  let year = $state<number | null>(null);
  const thisYear = Number(today().slice(0, 4));
  const years = $derived(
    [...new Set([thisYear, ...[...days.keys()].map((d) => Number(d.slice(0, 4)))])].filter((y) => y <= thisYear).sort((a, b) => b - a),
  );

  const weeks = $derived(grassWeeks(days, year));
  const inView = $derived(weeks.flat().filter((d) => !d.outside && d.titles.length));
  const total = $derived(inView.reduce((s, d) => s + d.titles.length, 0));

  /** Month name over the first week that starts in it. */
  const monthLabels = $derived.by(() => {
    const labels = weeks.map((w, i) => {
      const first = w.find((d) => !d.outside && d.date.endsWith('-01')) ?? (i === 0 ? w.find((d) => !d.outside) : undefined);
      return first ? fmt(first.date, { month: 'short' }) : '';
    });
    // A partial first month too close to the next one would overlap it.
    if (labels.slice(1, 3).some(Boolean)) labels[0] = '';
    return labels;
  });
  const WEEKDAYS = [1, 3, 5];
  const weekdayName = (i: number) => fmt(`2026-11-0${i + 1}`, { weekday: 'short' });

  function tip(date: DateStr, titles: string[]) {
    const day = fmt(date, { year: 'numeric', month: 'short', day: 'numeric' });
    return titles.length ? `${day} · ${t('cul.grassCount', { n: titles.length })}\n${titles.join('\n')}` : `${day} · ${t('cul.grassNone')}`;
  }
</script>

<div class="card grass">
  <div class="head">
    <h3><Sprout size={17} /> {t('cul.grass')}</h3>
    <span class="muted small">
      {year ? t('cul.grassYear', { year, n: total }) : t('cul.grassRecent', { n: total })} · {t('cul.grassDays', { n: inView.length })}
    </span>
    <span class="spacer"></span>
    <div class="segmented years">
      <button class:active={year === null} onclick={() => (year = null)}>{t('cul.grassLast12')}</button>
      {#each years as y (y)}
        <button class:active={year === y} onclick={() => (year = y)}>{y}</button>
      {/each}
    </div>
  </div>

  <div class="scroll">
    <div class="grid" style:--weeks={weeks.length}>
      <span></span>
      {#each monthLabels as m, i (i)}<span class="month">{m}</span>{/each}
      {#each [0, 1, 2, 3, 4, 5, 6] as row (row)}
        <span class="weekday">{WEEKDAYS.includes(row) ? weekdayName(row) : ''}</span>
        {#each weeks as w, i (i)}
          {@const d = w[row]}
          {#if d.outside}
            <span class="cell outside"></span>
          {:else}
            <button
              class="cell l{d.level}"
              class:picked={picked === d.date}
              class:today={d.date === today()}
              title={tip(d.date, d.titles)}
              aria-label={tip(d.date, d.titles)}
              aria-pressed={picked === d.date}
              onclick={() => (picked = picked === d.date ? null : d.titles.length ? d.date : null)}
            ></button>
          {/if}
        {/each}
      {/each}
    </div>
  </div>

  <div class="legend faint small">
    {#if picked}
      <button class="btn small ghost clear" onclick={() => (picked = null)}>{t('cul.grassClear', { date: fmt(picked, { month: 'short', day: 'numeric' }) })}</button>
    {/if}
    <span class="spacer"></span>
    {t('cul.grassLess')}
    {#each [0, 1, 2, 3, 4] as l (l)}<span class="cell l{l} swatch"></span>{/each}
    {t('cul.grassMore')}
  </div>
</div>

<style>
  .grass {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 16px;
  }
  .head {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px 12px;
  }
  .head h3 {
    display: flex;
    align-items: center;
    gap: 7px;
    margin: 0;
    color: var(--success);
  }
  .years button {
    padding-inline: 10px;
    font-size: 12.5px;
  }
  .scroll {
    overflow-x: auto;
    padding-bottom: 2px;
  }
  /* Squares grow with the card, from 11 to 20 px. */
  .grid {
    display: grid;
    grid-template-columns: 26px repeat(var(--weeks), minmax(11px, 1fr));
    grid-auto-flow: row;
    gap: 3px;
    min-width: calc(26px + var(--weeks) * 14px);
    max-width: calc(26px + var(--weeks) * 23px);
  }
  .month {
    font-size: 11px;
    color: var(--faint);
    white-space: nowrap;
    overflow: visible;
  }
  .weekday {
    align-self: center;
    font-size: 10.5px;
    color: var(--faint);
  }
  .cell {
    width: 100%;
    aspect-ratio: 1;
    padding: 0;
    border: none;
    border-radius: 3px;
    background: var(--surface-3);
  }
  button.cell {
    cursor: pointer;
  }
  button.cell:hover {
    outline: 1.5px solid color-mix(in srgb, var(--success) 70%, var(--text));
    outline-offset: 0;
  }
  .cell.outside {
    background: none;
  }
  .l1 {
    background: color-mix(in srgb, var(--success) 30%, var(--surface-3));
  }
  .l2 {
    background: color-mix(in srgb, var(--success) 55%, var(--surface-3));
  }
  .l3 {
    background: color-mix(in srgb, var(--success) 78%, var(--surface-3));
  }
  .l4 {
    background: var(--success);
  }
  .cell.today {
    box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--text) 35%, transparent);
  }
  .cell.picked {
    outline: 2px solid var(--primary);
    outline-offset: 1px;
  }
  .legend {
    display: flex;
    align-items: center;
    gap: 4px;
    min-height: 28px;
  }
  .swatch {
    display: inline-block;
    width: 12px;
  }
  .clear {
    color: var(--primary);
  }
</style>
