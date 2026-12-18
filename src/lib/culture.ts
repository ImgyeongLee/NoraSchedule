// Culture log: what each kind and activity looks like, label suggestions for the custom fields,
// and the activity grid ("grass") counted per day.
import type { Component } from 'svelte';
import { BookOpenText, Clapperboard, Gamepad2, Landmark, Music, Sparkles } from '@lucide/svelte';
import type { Book, CultureItem, CultureKind, DateStr } from './api';
import { addDays, range, today, weekStart } from './dates';
import { t, type Key } from './i18n.svelte';

type Icon = Component<{ size?: number }>;

export const CULTURE_KINDS: { id: CultureKind; label: Key; icon: Icon; color: string }[] = [
  { id: 'exhibition', label: 'cul.kind.exhibition', icon: Landmark, color: '#f2668b' },
  { id: 'movie', label: 'cul.kind.movie', icon: Clapperboard, color: '#7c74ff' },
  { id: 'music', label: 'cul.kind.music', icon: Music, color: '#22b5bf' },
  { id: 'game', label: 'cul.kind.game', icon: Gamepad2, color: '#ff8a5c' },
  { id: 'other', label: 'cul.kind.other', icon: Sparkles, color: '#94a3b8' },
];
/** Books live in the reading log, shown as one more section of the page. */
export const BOOKS = { label: 'cul.books' as Key, icon: BookOpenText as Icon, color: '#34c38f' };

export const kindOf = (id: CultureKind) => CULTURE_KINDS.find((k) => k.id === id) ?? CULTURE_KINDS[CULTURE_KINDS.length - 1];

/** Field labels offered for a kind (translated), then the ones used before on that kind. */
export function fieldSuggestions(kind: CultureKind, items: CultureItem[]): string[] {
  const presets = t(`cul.fields.${kind}` as Key).split(',').map((s) => s.trim());
  const used = items.filter((c) => c.kind === kind).flatMap((c) => c.fields.map((f) => f.label));
  return [...new Set([...presets, ...used].filter(Boolean))];
}

/** Days something was done: dated entries that are not just planned, and finished books. */
export function activityDays(items: CultureItem[], books: Book[]): Map<DateStr, string[]> {
  const days = new Map<DateStr, string[]>();
  const add = (d: DateStr, title: string) => days.set(d, [...(days.get(d) ?? []), title]);
  for (const c of items) if (c.date && c.activity !== 'planned' /* see PLANNED in cultureActs */) add(c.date, c.title);
  for (const b of books) if (b.status === 'read' && b.finished) add(b.finished, b.title);
  return days;
}

export interface GrassDay {
  date: DateStr;
  titles: string[];
  /** 0 (nothing) to 4 (busiest), relative to the busiest day in view. */
  level: number;
  /** Before the range starts or after it ends: drawn empty. */
  outside: boolean;
}

/**
 * Whole weeks (Sunday first) covering `from`–`to`, one column per week.
 * `year` = a calendar year; otherwise the 53 weeks up to today.
 */
export function grassWeeks(days: Map<DateStr, string[]>, year: number | null): GrassDay[][] {
  const to = year ? `${year}-12-31` : today();
  const from = year ? `${year}-01-01` : addDays(weekStart(to), -52 * 7);
  const first = weekStart(from);
  const span = Math.round((Date.parse(to) - Date.parse(first)) / 86_400_000) + 1;
  const all = range(first, Math.ceil(span / 7) * 7);
  const busiest = Math.max(1, ...all.map((d) => (d >= from && d <= to ? (days.get(d)?.length ?? 0) : 0)));
  const level = (n: number) => (n === 0 ? 0 : busiest <= 4 ? Math.min(4, n) : Math.min(4, Math.ceil((n / busiest) * 4)));
  const cells = all.map((d) => {
    const outside = d < from || d > to;
    const titles = outside ? [] : (days.get(d) ?? []);
    return { date: d, titles, level: level(titles.length), outside };
  });
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}
