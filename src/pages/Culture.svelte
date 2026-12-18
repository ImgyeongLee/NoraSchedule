<script lang="ts">
  // Culture log: exhibitions, films, music, games and more — what was seen, taken part in or
  // worked on, owned, or is planned — with stars, a review or work notes, a poster and any extra
  // fields. Books keep their own reading log, shown here as the "Books" section.
  // (The page id is still `reading`, so sidebar order and settings carry over.)
  import { CalendarCheck, LayoutGrid, List, Pencil, Plus, Search, Settings2, Sprout, Trash, X } from '@lucide/svelte';
  import Modal from '../components/Modal.svelte';
  import ConfirmButton from '../components/ConfirmButton.svelte';
  import CultureActEditor from '../components/CultureActEditor.svelte';
  import CultureGrass from '../components/CultureGrass.svelte';
  import DateField from '../components/DateField.svelte';
  import ImagePicker from '../components/ImagePicker.svelte';
  import StarRating from '../components/StarRating.svelte';
  import Suggest from '../components/Suggest.svelte';
  import Reading from './Reading.svelte';
  import { api, type Book, type CultureActivity, type CultureItem, type CultureKind, type DateStr } from '../lib/api';
  import { BOOKS, CULTURE_KINDS, activityDays, fieldSuggestions, kindOf } from '../lib/culture';
  import { PLANNED, actIcon, actName, activityOf, cultureActs, loadCultureActs } from '../lib/cultureActs.svelte';
  import { diffDays, fmt, today } from '../lib/dates';
  import { imageUrl } from '../lib/images';
  import { t } from '../lib/i18n.svelte';
  import { openMenu } from '../lib/menu.svelte';
  import { data, load, mutate, toast } from '../lib/state.svelte';

  const loadRichEditor = () => import('../components/RichEditor.svelte');

  type Section = 'all' | CultureKind | 'books';
  type ActivityFilter = 'all' | CultureActivity;
  type Sort = 'date' | 'title' | 'rating';
  type View = 'cards' | 'list';

  // Per-viewer conveniences, remembered in this browser only.
  const PREFS_KEY = 'nora.culture';
  function readPrefs(): { section?: Section; activity?: ActivityFilter; sort?: Sort; view?: View; grass?: boolean } {
    try {
      return JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') ?? {};
    } catch {
      return {};
    }
  }
  const prefs = readPrefs();
  const SECTIONS: Section[] = ['all', ...CULTURE_KINDS.map((k) => k.id), 'books'];
  let section = $state<Section>(SECTIONS.includes(prefs.section as Section) ? prefs.section! : 'all');
  let activity = $state<ActivityFilter>(typeof prefs.activity === 'string' ? prefs.activity : 'all');
  // The activities are the user's own list; a remembered filter for one since deleted falls back to all.
  $effect(() => {
    loadCultureActs();
  });
  $effect(() => {
    if (cultureActs.loaded && activity !== 'all' && !cultureActs.list.some((a) => a.id === activity)) activity = 'all';
  });
  let editingActs = $state(false);
  /** Where "seen it after all" and new records go: the first activity that isn't "planned". */
  const doneActivity = () => (cultureActs.list.find((a) => a.id !== PLANNED) ?? cultureActs.list[0])?.id ?? 'watched';
  let sort = $state<Sort>(prefs.sort === 'title' || prefs.sort === 'rating' ? prefs.sort : 'date');
  let view = $state<View>(prefs.view === 'list' ? 'list' : 'cards');
  let showGrass = $state(prefs.grass !== false);
  $effect(() => {
    const value = JSON.stringify({ section, activity, sort, view, grass: showGrass });
    try {
      localStorage.setItem(PREFS_KEY, value);
    } catch {
      /* not remembered; fine */
    }
  });

  let items = $state<CultureItem[]>([]);
  let books = $state<Book[]>([]);
  $effect(() => {
    data.version;
    load(api.cultureItems(), []).then((x) => (items = x));
    load(api.books(), []).then((x) => (books = x));
  });

  let query = $state('');
  /** A day picked on the grid narrows the list to it. */
  let picked = $state<DateStr | null>(null);
  const todayStr = today();

  const collator = new Intl.Collator('ko', { numeric: true, sensitivity: 'base' });
  const SORTS: Record<Sort, (a: CultureItem, b: CultureItem) => number> = {
    date: (a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.created_at - a.created_at,
    title: (a, b) => collator.compare(a.title, b.title),
    rating: (a, b) => b.rating - a.rating || (b.date ?? '').localeCompare(a.date ?? ''),
  };

  const inSection = $derived(items.filter((c) => section === 'all' || c.kind === section));
  const shown = $derived.by(() => {
    const q = query.trim().toLowerCase();
    return inSection
      .filter((c) => activity === 'all' || c.activity === activity)
      .filter((c) => !picked || c.date === picked)
      .filter((c) => !q || [c.title, c.review, ...c.fields.flatMap((f) => [f.label, f.value])].some((s) => s.toLowerCase().includes(q)))
      .sort(SORTS[sort]);
  });
  const countFor = (s: Section) => (s === 'all' ? items.length : s === 'books' ? books.length : items.filter((c) => c.kind === s).length);
  const activityCount = (a: ActivityFilter) => inSection.filter((c) => a === 'all' || c.activity === a).length;

  const days = $derived(activityDays(items, books));
  const thisYear = todayStr.slice(0, 4);
  const doneThisYear = $derived(items.filter((c) => c.activity !== PLANNED && c.date?.startsWith(thisYear)).length);
  const upcoming = $derived(items.filter((c) => c.activity === PLANNED && c.date && c.date >= todayStr).length);

  // ---- editor
  let editing = $state<CultureItem | null>(null);
  let error = $state('');

  function blank(): CultureItem {
    const kind = section !== 'all' && section !== 'books' ? section : 'movie';
    const act = activity === 'all' ? doneActivity() : activity;
    return {
      id: 0, title: '', kind, activity: act, date: act === 'owned' ? null : todayStr, rating: 0, review: '', image: null,
      fields: fieldSuggestions(kind, []).slice(0, 2).map((label) => ({ label, value: '' })), created_at: 0,
    };
  }

  function edit(c: CultureItem) {
    error = '';
    editing = { ...c, fields: c.fields.length ? c.fields.map((f) => ({ ...f })) : [{ label: '', value: '' }] };
  }

  /** Changing the kind of a new entry swaps the suggested empty fields for that kind's. */
  function setKind(kind: CultureKind) {
    if (!editing || editing.kind === kind) return;
    const untouched = editing.fields.every((f) => !f.value.trim());
    editing.kind = kind;
    if (untouched) editing.fields = fieldSuggestions(kind, items).slice(0, 2).map((label) => ({ label, value: '' }));
  }

  /** Seen it after all: opens the editor so stars and a review can follow. */
  function markDone(c: CultureItem) {
    edit({ ...c, activity: doneActivity(), date: c.date && c.date <= todayStr ? c.date : todayStr });
  }

  function cancel() {
    const uploaded = editing?.image && editing.image !== items.find((x) => x.id === editing?.id)?.image;
    editing = null;
    if (uploaded) api.removeUnusedImages().catch(() => {});
  }

  async function save() {
    if (!editing) return;
    if (!editing.title.trim()) return (error = t('cul.needTitle'));
    const item = { ...editing, rating: editing.activity === PLANNED ? 0 : editing.rating };
    const ok = await mutate(api.saveCultureItem(item), editing.id ? t('cul.saved') : t('cul.added'));
    if (ok !== undefined) editing = null;
  }

  async function remove(c: CultureItem) {
    editing = null;
    try {
      const stored = await api.deleteCultureItem(c.id);
      data.version++;
      toast(t('clip.deleted', { name: c.title }), 'info', {
        label: t('common.undo'),
        run: () => stored && mutate(api.saveCultureItem({ ...stored, id: 0 }), t('cul.saved')),
      });
    } catch (err) {
      toast(String(err), 'error');
    }
  }

  function itemMenu(ev: MouseEvent, c: CultureItem) {
    openMenu(ev, [
      { label: t('common.edit'), icon: Pencil, action: () => edit(c) },
      ...(c.activity === PLANNED ? [{ label: t('cul.markDone'), icon: CalendarCheck, action: () => markDone(c) }] : []),
      'separator',
      { label: t('common.delete'), icon: Trash, danger: true, action: () => remove(c) },
    ]);
  }

  /** "D-12" for planned dates ahead, nothing otherwise. */
  const dLabel = (c: CultureItem) => {
    if (c.activity !== PLANNED || !c.date) return '';
    const n = diffDays(c.date, todayStr);
    return n === 0 ? t('cul.dToday') : n > 0 ? `D-${n}` : '';
  };
  const dateText = (d: DateStr) => fmt(d, d.startsWith(thisYear) ? { month: 'short', day: 'numeric' } : { year: 'numeric', month: 'short', day: 'numeric' });
  const fieldsLine = (c: CultureItem) => c.fields.filter((f) => f.value).map((f) => f.value).slice(0, 2).join(' · ');
  const reviewLabel = (a: CultureActivity) => (a === 'made' ? t('cul.workLog') : a === PLANNED ? t('cul.memo') : t('cul.review'));
  const labelOptions = $derived(editing ? fieldSuggestions(editing.kind, items) : []);
</script>

<div class="page">
  <div class="page-header">
    <div>
      <h1>{t('nav.reading')}</h1>
      <p class="sub">{t('cul.subtitle')}</p>
    </div>
    <span class="spacer"></span>
    <div class="summary">
      <span><strong class="tabular">{doneThisYear}</strong> {t('cul.thisYear')}</span>
      {#if upcoming}<span><strong class="tabular">{upcoming}</strong> {t('cul.upcoming')}</span>{/if}
    </div>
    <button class="icon-btn grass-toggle" class:on={showGrass} onclick={() => (showGrass = !showGrass)} aria-pressed={showGrass}
      title={showGrass ? t('cul.grassHide') : t('cul.grassShow')}><Sprout size={18} /></button>
    {#if section !== 'books'}
      <button class="btn primary" onclick={() => edit(blank())}><Plus size={17} /> {t('cul.add')}</button>
    {/if}
  </div>

  {#if showGrass}
    <CultureGrass {days} bind:picked />
  {/if}

  <div class="sections" role="tablist" aria-label={t('cul.kind')}>
    <button class="chip" class:active={section === 'all'} role="tab" aria-selected={section === 'all'} onclick={() => (section = 'all')}>
      {t('cul.all')} <span class="n">{countFor('all')}</span>
    </button>
    {#each CULTURE_KINDS as k (k.id)}
      <button class="chip" class:active={section === k.id} role="tab" aria-selected={section === k.id} style:--c={k.color} onclick={() => (section = k.id)}>
        <k.icon size={15} /> {t(k.label)} <span class="n">{countFor(k.id)}</span>
      </button>
    {/each}
    <span class="divider"></span>
    <button class="chip" class:active={section === 'books'} role="tab" aria-selected={section === 'books'} style:--c={BOOKS.color} onclick={() => (section = 'books')}>
      <BOOKS.icon size={15} /> {t(BOOKS.label)} <span class="n">{countFor('books')}</span>
    </button>
  </div>

  {#if section === 'books'}
    <Reading embedded />
  {:else}
    <div class="toolbar">
      <div class="segmented acts">
        <button class:active={activity === 'all'} onclick={() => (activity = 'all')}>{t('cul.allActs')} <span class="n">{activityCount('all')}</span></button>
        {#each cultureActs.list as a (a.id)}
          {@const Icon = actIcon(a)}
          <button class:active={activity === a.id} onclick={() => (activity = a.id)}><Icon size={14} /> {actName(a)} <span class="n">{activityCount(a.id)}</span></button>
        {/each}
      </div>
      <button class="icon-btn" onclick={() => (editingActs = true)} title={t('cul.actsTitle')} aria-label={t('cul.actsTitle')}><Settings2 size={16} /></button>
      <span class="spacer"></span>
      <div class="segmented">
        <button class:active={sort === 'date'} onclick={() => (sort = 'date')}>{t('cul.sortDate')}</button>
        <button class:active={sort === 'title'} onclick={() => (sort = 'title')}>{t('read.sortTitle')}</button>
        <button class:active={sort === 'rating'} onclick={() => (sort = 'rating')}>{t('read.sortRating')}</button>
      </div>
      <div class="segmented icons" role="group" aria-label={t('books.view')}>
        <button class:active={view === 'cards'} onclick={() => (view = 'cards')} title={t('cul.viewCards')} aria-label={t('cul.viewCards')}><LayoutGrid size={16} /></button>
        <button class:active={view === 'list'} onclick={() => (view = 'list')} title={t('cul.viewList')} aria-label={t('cul.viewList')}><List size={16} /></button>
      </div>
      <label class="search">
        <Search size={15} />
        <input class="input" placeholder={t('cul.search')} bind:value={query} />
      </label>
    </div>

    {#if picked}
      <p class="picked muted small">
        {t('cul.onDay', { date: fmt(picked, { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' }) })}
        <button class="icon-btn" onclick={() => (picked = null)} aria-label={t('common.close')}><X size={14} /></button>
      </p>
    {/if}

    {#if shown.length}
      {#if view === 'cards'}
        <div class="cards">
          {#each shown as c (c.id)}
            {@const k = kindOf(c.kind)}
            {@const a = activityOf(c.activity)}
            <button class="item-card card" style:--c={k.color} onclick={() => edit(c)} oncontextmenu={(ev) => itemMenu(ev, c)}>
              <span class="poster" class:blank={!c.image} style:background-image={c.image ? `url('${imageUrl(c.image)}')` : undefined}>
                {#if !c.image}<span class="poster-icon"><k.icon size={34} /></span>{/if}
                <span class="kind-badge"><k.icon size={12} /> {t(k.label)}</span>
                {#if dLabel(c)}<span class="d-badge">{dLabel(c)}</span>{/if}
              </span>
              <span class="body">
                <span class="title two-lines">{c.title}</span>
                {#if fieldsLine(c)}<span class="faint small truncate">{fieldsLine(c)}</span>{/if}
                <span class="meta small">
                  <span class="act" class:planned={c.activity === PLANNED}><a.icon size={12} /> {a.name}</span>
                  {#if c.date}<span class="faint">{dateText(c.date)}</span>{/if}
                </span>
                {#if c.rating}<StarRating value={c.rating} size={13} />{/if}
              </span>
            </button>
          {/each}
        </div>
      {:else}
        <div class="card rows">
          {#each shown as c (c.id)}
            {@const k = kindOf(c.kind)}
            {@const a = activityOf(c.activity)}
            <button class="row-item" style:--c={k.color} onclick={() => edit(c)} oncontextmenu={(ev) => itemMenu(ev, c)}>
              <span class="thumb" class:blank={!c.image} style:background-image={c.image ? `url('${imageUrl(c.image)}')` : undefined}>
                {#if !c.image}<k.icon size={18} />{/if}
              </span>
              <span class="row-text">
                <span class="strong truncate">{c.title}</span>
                <span class="faint small truncate">{[t(k.label), a.name, fieldsLine(c)].filter(Boolean).join(' · ')}</span>
              </span>
              {#if c.rating}<StarRating value={c.rating} size={13} />{/if}
              {#if dLabel(c)}<span class="d-chip">{dLabel(c)}</span>{/if}
              <span class="row-date faint small tabular">{c.date ? dateText(c.date) : ''}</span>
            </button>
          {/each}
        </div>
      {/if}
    {:else}
      <div class="card">
        <div class="empty small-empty">
          {#if query.trim() || picked || activity !== 'all'}
            <p>{t('cul.noMatch')}</p>
          {:else}
            <p>{t('cul.empty')}</p>
            <button class="btn small" onclick={() => edit(blank())}><Plus size={14} /> {t('cul.add')}</button>
          {/if}
        </div>
      </div>
    {/if}
  {/if}
</div>

{#if editingActs}
  <CultureActEditor {items} onclose={() => (editingActs = false)} />
{/if}

{#if editing}
  <Modal title={editing.id ? t('cul.edit') : t('cul.add')} onclose={cancel} width={680}>
    <div class="editor">
      <div class="side">
        <ImagePicker bind:value={editing.image} />
        <span class="faint small poster-hint">{t('cul.posterHint')}</span>
      </div>
      <div class="main-fields">
        <div class="field">
          <label for="cul-title">{t('cul.title')}</label>
          <!-- svelte-ignore a11y_autofocus -->
          <input id="cul-title" class="input" bind:value={editing.title} autofocus={!editing.id} placeholder={t('cul.titlePlaceholder')}
            onkeydown={(e) => e.key === 'Enter' && !e.isComposing && save()} />
        </div>
        <div class="field">
          <span class="label">{t('cul.kind')}</span>
          <div class="kind-pick">
            {#each CULTURE_KINDS as k (k.id)}
              <button type="button" class="kind" class:on={editing.kind === k.id} style:--c={k.color} onclick={() => setKind(k.id)}>
                <k.icon size={16} /> {t(k.label)}
              </button>
            {/each}
          </div>
        </div>
        <div class="field">
          <div class="label-row">
            <span class="label">{t('cul.activity')}</span>
            <button type="button" class="btn small ghost edit-acts" onclick={() => (editingActs = true)}><Settings2 size={13} /> {t('cul.actsEdit')}</button>
          </div>
          <div class="segmented act-pick">
            {#each cultureActs.list as a (a.id)}
              {@const Icon = actIcon(a)}
              <button type="button" class:active={editing.activity === a.id} onclick={() => editing && (editing.activity = a.id)}>
                <Icon size={14} /> {actName(a)}
              </button>
            {/each}
          </div>
        </div>
        <div class="two">
          <div class="field">
            <label for="cul-date">{editing.activity === PLANNED ? t('cul.plannedOn') : t('cul.date')}</label>
            <DateField id="cul-date" value={editing.date} clearable onchange={(v) => editing && (editing.date = v || null)} />
          </div>
          {#if editing.activity !== PLANNED}
            <div class="field">
              <span class="label">{t('read.rating')}</span>
              <div class="rating-row">
                <StarRating value={editing.rating} size={24} onchange={(v) => editing && (editing.rating = v)} />
                <span class="muted small">{editing.rating ? (editing.rating / 2).toFixed(1) : t('read.noRating')}</span>
              </div>
            </div>
          {/if}
        </div>
      </div>
    </div>

    <div class="field">
      <span class="label">{t('cul.fields')}</span>
      <div class="custom-fields">
        {#each editing.fields as f, i (i)}
          <div class="custom-row">
            <Suggest class="f-label" placeholder={t('cul.fieldLabel')} label={t('cul.fieldLabel')} bind:value={f.label} options={labelOptions} />
            <input class="input" placeholder={t('cul.fieldValue')} aria-label={t('cul.fieldValue')} bind:value={f.value} />
            <button type="button" class="icon-btn" onclick={() => editing && editing.fields.splice(i, 1)} aria-label={t('common.delete')}><X size={15} /></button>
          </div>
        {/each}
        <button type="button" class="btn small ghost add-field" onclick={() => editing?.fields.push({ label: '', value: '' })}>
          <Plus size={14} /> {t('cul.addField')}
        </button>
      </div>
    </div>

    <div class="field">
      <span class="label">{reviewLabel(editing.activity)}</span>
      <div class="review">
        {#await loadRichEditor() then { default: RichEditor }}
          <RichEditor value={editing.review} placeholder={t('cul.reviewPlaceholder')} onchange={(md) => editing && (editing.review = md)} />
        {/await}
      </div>
    </div>

    {#if error}<p class="error">{error}</p>{/if}
    {#snippet footer()}
      {#if editing?.id}<ConfirmButton onconfirm={() => editing && remove(editing)} />{/if}
      <span class="spacer"></span>
      <button class="btn ghost" onclick={cancel}>{t('common.cancel')}</button>
      <button class="btn primary" onclick={save}>{editing?.id ? t('common.save') : t('common.add')}</button>
    {/snippet}
  </Modal>
{/if}

<style>
  .summary {
    display: flex;
    align-items: center;
    gap: 14px;
    color: var(--muted);
    font-size: 13px;
  }
  .summary strong {
    color: var(--text);
    font-size: 15px;
  }
  .grass-toggle.on {
    color: var(--success);
    background: color-mix(in srgb, var(--success) 12%, transparent);
  }
  .sections {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 12px;
  }
  .chip {
    --c: var(--primary);
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 34px;
    padding: 0 12px;
    border: 1.5px solid var(--border);
    border-radius: 999px;
    background: var(--surface);
    color: var(--muted);
    font-weight: 650;
    font-size: 13.5px;
    cursor: pointer;
  }
  .chip:hover {
    border-color: color-mix(in srgb, var(--c) 50%, var(--border));
  }
  .chip.active {
    border-color: var(--c);
    background: color-mix(in srgb, var(--c) 12%, var(--surface));
    color: var(--c);
  }
  .n {
    font-size: 11.5px;
    font-weight: 700;
    opacity: 0.7;
  }
  .divider {
    width: 1px;
    height: 20px;
    margin: 0 4px;
    background: var(--border);
  }
  .toolbar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    margin-bottom: 16px;
  }
  .acts button,
  .act-pick button {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .icons button {
    display: grid;
    place-items: center;
    padding-inline: 10px;
  }
  .search {
    display: flex;
    align-items: center;
    gap: 6px;
    width: 200px;
    color: var(--faint);
  }
  .search .input {
    height: 34px;
  }
  .picked {
    display: flex;
    align-items: center;
    gap: 4px;
    margin: -6px 0 12px;
  }

  /* ---- cards */
  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
    gap: 14px;
  }
  /* Explicit widths: the macOS WebKit the app runs on doesn't stretch a <button>'s flex
     children, so the poster (empty but for its background) collapsed to nothing. */
  .item-card {
    display: flex;
    flex-direction: column;
    width: 100%;
    padding: 0;
    overflow: hidden;
    text-align: left;
    cursor: pointer;
    transition:
      transform 0.12s,
      box-shadow 0.12s;
  }
  .item-card:hover {
    transform: translateY(-2px);
    box-shadow: var(--shadow-lg);
  }
  .poster {
    position: relative;
    width: 100%;
    display: grid;
    place-items: center;
    aspect-ratio: 3 / 4;
    background: center / cover no-repeat;
  }
  .poster.blank {
    background-image: linear-gradient(150deg, color-mix(in srgb, var(--c) 30%, var(--surface)), color-mix(in srgb, var(--c) 8%, var(--surface)));
  }
  .poster-icon {
    color: color-mix(in srgb, var(--c) 75%, var(--text));
    opacity: 0.6;
  }
  .kind-badge,
  .d-badge {
    position: absolute;
    top: 8px;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    backdrop-filter: blur(6px);
  }
  .kind-badge {
    left: 8px;
    color: #fff;
    background: color-mix(in srgb, var(--c) 85%, #000);
  }
  .d-badge {
    right: 8px;
    color: var(--primary);
    background: color-mix(in srgb, var(--surface) 90%, transparent);
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: 4px;
    width: 100%;
    box-sizing: border-box;
    padding: 10px 12px 12px;
    min-width: 0;
  }
  .title {
    font-weight: 700;
    line-height: 1.35;
  }
  .meta {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px 8px;
  }
  .act {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: var(--muted);
    font-weight: 600;
  }
  .act.planned {
    color: var(--primary);
  }

  /* ---- list */
  .rows {
    display: flex;
    flex-direction: column;
    padding: 6px;
  }
  .row-item {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-width: 0;
    padding: 8px 10px;
    border: none;
    border-radius: 12px;
    background: none;
    color: var(--text);
    text-align: left;
    cursor: pointer;
  }
  .row-item:hover {
    background: var(--surface-2);
  }
  .thumb {
    display: grid;
    place-items: center;
    width: 40px;
    height: 54px;
    flex: none;
    border-radius: 8px;
    background: center / cover no-repeat;
    color: var(--c);
  }
  .thumb.blank {
    background: color-mix(in srgb, var(--c) 16%, var(--surface));
  }
  .row-text {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .d-chip {
    padding: 2px 8px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--primary) 12%, transparent);
    color: var(--primary);
    font-size: 11.5px;
    font-weight: 700;
  }
  .row-date {
    width: 92px;
    flex: none;
    text-align: right;
  }

  /* ---- editor */
  .editor {
    display: grid;
    grid-template-columns: 170px minmax(0, 1fr);
    gap: 16px;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .side :global(.drop),
  .side :global(.preview) {
    min-height: 0;
    height: 226px;
  }
  .side :global(.actions) {
    left: 8px;
    right: 8px;
    flex-direction: column;
  }
  .poster-hint {
    text-align: center;
  }
  .main-fields {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
  }
  .main-fields .field {
    margin: 0;
  }
  .kind-pick {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .kind {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 34px;
    padding: 0 12px;
    border: 1.5px solid var(--border);
    border-radius: 10px;
    background: var(--surface);
    color: var(--muted);
    font-weight: 650;
    cursor: pointer;
  }
  .kind.on {
    border-color: var(--c);
    background: color-mix(in srgb, var(--c) 12%, var(--surface));
    color: var(--c);
  }
  .act-pick {
    display: flex;
    flex-wrap: wrap;
  }
  .label-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .edit-acts {
    height: 24px;
    padding: 0 8px;
    font-size: 12px;
  }
  .act-pick button {
    flex: 1;
    justify-content: center;
  }
  .two {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 12px;
  }
  .rating-row {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 40px;
  }
  .custom-fields {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .custom-row {
    display: grid;
    grid-template-columns: 150px minmax(0, 1fr) auto;
    align-items: center;
    gap: 6px;
  }
  .custom-row :global(.f-label) {
    font-weight: 650;
  }
  .add-field {
    align-self: flex-start;
  }
  .review {
    min-height: 160px;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    overflow: hidden;
  }
  .error {
    color: var(--danger);
  }
  @container main (max-width: 720px) {
    .summary {
      display: none;
    }
    .search {
      width: 100%;
    }
    .editor {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
