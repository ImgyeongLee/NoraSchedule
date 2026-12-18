// The culture log's activities ("Seen", "Took part / made", …): the user can rename them, pick
// icons, reorder, delete and add their own. Kept as one JSON setting; records store only the id.
// `planned` is the one with a meaning of its own: a D-day on its cards, and no stars or grass.
import type { Component } from 'svelte';
import {
  Bookmark, CalendarClock, Camera, Eye, Flame, Gift, Heart, Music, Package, PenTool, Repeat, ShoppingBag, Sparkles, Star, Ticket, Trophy, Users,
} from '@lucide/svelte';
import { api } from './api';
import { t, type Key } from './i18n.svelte';

type Icon = Component<{ size?: number }>;

export const ACT_ICONS: Record<string, Icon> = {
  eye: Eye, pen: PenTool, package: Package, calendar: CalendarClock, ticket: Ticket, repeat: Repeat, heart: Heart, star: Star,
  flame: Flame, camera: Camera, users: Users, gift: Gift, bag: ShoppingBag, trophy: Trophy, music: Music, bookmark: Bookmark,
  sparkles: Sparkles,
};

export interface ActDef {
  id: string;
  /** Empty for a built-in activity that keeps its translated name. */
  label: string;
  icon: string;
}

export const PLANNED = 'planned';
const BUILT_IN_NAMES: Record<string, Key> = {
  watched: 'cul.act.watched',
  made: 'cul.act.made',
  owned: 'cul.act.owned',
  planned: 'cul.act.planned',
};
const DEFAULTS: ActDef[] = [
  { id: 'watched', label: '', icon: 'eye' },
  { id: 'made', label: '', icon: 'pen' },
  { id: 'owned', label: '', icon: 'package' },
  { id: 'planned', label: '', icon: 'calendar' },
];
const KEY = 'culture.activities';
const ID = /^[a-z0-9-]{1,40}$/;

export const cultureActs = $state({ list: DEFAULTS.map((a) => ({ ...a })), loaded: false });

export async function loadCultureActs() {
  if (cultureActs.loaded) return;
  const raw = await api.getSetting(KEY).catch(() => null);
  try {
    const list = (JSON.parse(raw ?? 'null') as ActDef[] | null)?.filter(
      (a) => a && typeof a.id === 'string' && ID.test(a.id) && typeof a.label === 'string',
    );
    if (list?.length) cultureActs.list = list.map((a) => ({ id: a.id, label: a.label, icon: ACT_ICONS[a.icon] ? a.icon : 'sparkles' }));
  } catch {
    /* keep the defaults */
  }
  cultureActs.loaded = true;
}

export async function saveCultureActs(list: ActDef[]) {
  cultureActs.list = list.map((a) => ({ ...a, label: a.label.trim() }));
  await api.setSetting(KEY, JSON.stringify(cultureActs.list)).catch(() => {});
}

export const newActId = () => `a-${Date.now().toString(36)}${Math.floor(Math.random() * 36).toString(36)}`;

/** The default name of a built-in activity, or '' for one the user added. */
export const builtInName = (id: string) => (BUILT_IN_NAMES[id] ? t(BUILT_IN_NAMES[id]) : '');
export const actName = (a: ActDef) => a.label.trim() || builtInName(a.id) || t('cul.actUntitled');
export const actIcon = (a: ActDef): Icon => ACT_ICONS[a.icon] ?? Sparkles;

/** Name and icon for a record's activity; one deleted from the list still gets a name. */
export function activityOf(id: string): { id: string; name: string; icon: Icon } {
  const a = cultureActs.list.find((x) => x.id === id) ?? DEFAULTS.find((x) => x.id === id);
  return a ? { id, name: actName(a), icon: actIcon(a) } : { id, name: t('cul.actUntitled'), icon: Sparkles };
}
