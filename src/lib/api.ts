// Typed wrappers around the Rust commands in src-tauri/src/commands.rs.
import { invoke } from '@tauri-apps/api/core';

/** Local date-time as `YYYY-MM-DDTHH:MM:SS` (no timezone). */
export type DateTime = string;
/** Local date as `YYYY-MM-DD`. */
export type DateStr = string;

export type Freq = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface Repeat {
  freq: Freq;
  interval: number;
  /** Weekly only: 0 = Sunday … 6 = Saturday. Empty = the first occurrence's weekday. */
  weekdays: number[];
  /** Last date an occurrence may start on. */
  until: DateStr | null;
  /** Total number of occurrences. */
  count: number | null;
}

/** For repeating events: change only this occurrence, or the whole series. */
/** What an uploaded image is for (see `Purpose` in src-tauri/src/images.rs). */
export type ImagePurpose = 'cover' | 'card' | 'header' | 'sticker';

export type Scope = 'one' | 'all';

export interface CalEvent {
  id: number;
  title: string;
  start: DateTime;
  /** Exclusive end for timed events; the last day (at 00:00) for all-day events. */
  end: DateTime;
  all_day: boolean;
  color: number;
  location: string;
  links: string[];
  memo: string;
  repeat: Repeat | null;
  /** Skipped occurrence dates of a series. */
  exdates: DateStr[];
  /** For an occurrence of a repeating event: the date it falls on. */
  occurrence: DateStr | null;
  /** Called off but kept on the calendar (shown struck through). */
  cancelled: boolean;
  /** Ids of the attached tags. */
  tags: number[];
  /** Remind this many minutes before the start; null for no reminder. */
  reminder: number | null;
}

/** A user-defined label for events, optionally grouped under a category. */
export interface Tag {
  id: number;
  name: string;
  color: number;
  /** Free-text group, e.g. "Work"; empty for none. */
  category: string;
}

/** Sent by the backend when an event's reminder time arrives. */
export interface Reminder {
  event: CalEvent;
  /** When the event starts (09:00 for all-day events). */
  starts_at: DateTime;
}

export interface DDay {
  id: number;
  title: string;
  date: DateStr;
  color: number;
  /** Cover image file name (see lib/images.ts), or null. */
  image: string | null;
  /** Counts toward the same month and day every year (birthdays, anniversaries). */
  yearly: boolean;
  /** For past dates, count the date itself as day 1 (D+1) instead of day 0. */
  count_from_one: boolean;
  /** Card shape on the D-Day page: landscape (`wide`) or portrait (`tall`). */
  shape: DDayShape;
  /** Place in the custom (dragged) order on the D-Day page; ties go by date. */
  position: number;
}

export type DDayShape = 'normal' | 'wide' | 'tall';

export interface TodoGroup {
  id: number;
  name: string;
  color: number;
}

export interface Todo {
  id: number;
  group_id: number | null;
  parent_id: number | null;
  title: string;
  notes: string;
  done: boolean;
  due: DateStr | null;
  /** Optional deadline time `HH:MM`, only used together with `due`. */
  due_time: string | null;
  created_at: number;
  completed_at: number | null;
  /** Set on today's copy of a routine. */
  routine_id?: number | null;
  /** Removed from the to-do list but kept on the calendar (only from `calendarTodos`). */
  hidden?: boolean;
}

export type RoutineFreq = 'weekly' | 'biweekly' | 'monthly';

export interface Routine {
  id: number;
  title: string;
  group_id: number | null;
  /** Days it repeats on, 0 = Sunday … 6 = Saturday; empty means every day (weekly and biweekly). */
  weekdays: number[];
  /** Paused routines are kept but not added. */
  active: boolean;
  created_at: number;
  /** Every week, every other week (counted from the week of `start`) or every month. */
  freq: RoutineFreq;
  /** Monthly: days of the month, 1–31; days a month doesn't have fall on its last day. */
  month_days: number[];
  /** Biweekly: any day in the first week. */
  start: DateStr | null;
}

export interface BookmarkFolder {
  id: number;
  name: string;
  parent_id: number | null;
  color: number;
}

export interface Bookmark {
  id: number;
  folder_id: number | null;
  title: string;
  url: string;
  /** Preset icon id, see lib/bookmarks.ts. */
  kind: string;
  note: string;
  created_at: number;
}

export type ExpenseKind = 'expense' | 'income';

export interface Expense {
  id: number;
  amount: number;
  /** Preset category id, see lib/expenses.svelte.ts. */
  category: string;
  date: DateStr;
  note: string;
  kind: ExpenseKind;
}

/** A fixed spending or income item (rent, a salary), saved once and added with one click. */
export interface ExpensePreset {
  id: number;
  kind: ExpenseKind;
  /** Becomes the entry's note. */
  name: string;
  amount: number;
  category: string;
  /** Day of the month it is usually due or paid (1–31), or null for whenever. */
  day: number | null;
  position: number;
}

export type DiaryMood = '' | 'great' | 'good' | 'love' | 'okay' | 'tired' | 'sad' | 'angry';
export type DiaryLayout = 'classic' | 'photo' | 'simple';
export type DiaryPaper = 'lined' | 'grid' | 'dots' | 'plain';

export interface DiarySticker {
  id: string;
  image: string;
  /** Center as a fraction (0–1) of the open book. */
  x: number;
  y: number;
  /** Width as a fraction of the open book's width. */
  w: number;
  /** Rotation in degrees. */
  rot: number;
}

export interface DiaryEntry {
  date: DateStr;
  mood: DiaryMood;
  layout: DiaryLayout;
  paper: DiaryPaper;
  /** "Today in one line". */
  line: string;
  /** The writing, as HTML from the editor (keeps highlighter colors). */
  body: string;
  photo: string | null;
  stickers: DiarySticker[];
  updated_at: number;
}

export type CommissionStatus = 'inquiry' | 'queued' | 'working' | 'review' | 'done';

export interface CommissionPayment {
  /** In the currency chosen in the expense settings. */
  amount: number;
  date: DateStr;
}

export interface Commission {
  id: number;
  title: string;
  client_id: number | null;
  /** What kind of piece, e.g. "흉상", "SD"; free text. */
  kind: string;
  status: CommissionStatus;
  price: number;
  /** Money received so far (deposit, balance…), oldest first. */
  payments: CommissionPayment[];
  deadline: DateStr | null;
  /** Revisions done so far. */
  revisions: number;
  links: string[];
  /** Finished piece or reference image, see lib/images.ts. */
  image: string | null;
  memo: string;
  created_at: number;
  /** Set when moved to "done". */
  delivered: DateStr | null;
  /** Where it was taken (a commission site); empty for direct deals. */
  platform: string;
  /** How the platform fee is given: a percentage of the price or a fixed amount. */
  fee_kind: 'percent' | 'amount';
  fee: number;
}

export interface CommissionClient {
  id: number;
  name: string;
  /** How to reach them (an X handle, e-mail…); free text. */
  contact: string;
  memo: string;
}

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface Meal {
  id: number;
  date: DateStr;
  slot: MealSlot;
  name: string;
  kcal: number;
  /** false = planned (going to eat it), true = already eaten. */
  eaten: boolean;
}

export interface Workout {
  id: number;
  date: DateStr;
  /** Preset exercise id, see lib/health.svelte.ts. */
  kind: string;
  minutes: number;
  /** Calories burned: the estimate when it was saved, or the user's own number. */
  kcal: number;
  note: string;
}

/** A medicine (or supplement) and when to take it. */
export interface Medication {
  id: number;
  name: string;
  /** Free text: "1 tablet", "500 mg". */
  dose: string;
  /** Times to take it each day, `HH:MM`; empty means once a day at no set time. */
  times: string[];
  /** Taken only when needed: no schedule, each time taken is logged. */
  as_needed: boolean;
  color: number;
  note: string;
  /** Only scheduled from `start` to `end` (both optional). */
  start: DateStr | null;
  end: DateStr | null;
  /** Stopped medicines keep their records but are no longer scheduled. */
  active: boolean;
  created_at: number;
}

/** One dose taken. */
export interface MedLog {
  id: number;
  med_id: number;
  date: DateStr;
  /** The scheduled time (`HH:MM`, or '' for no set time); for as-needed medicines, when it was taken. */
  slot: string;
  taken_at: number;
}

/** One night's sleep, filed under the day you woke up. */
export interface SleepLog {
  id: number;
  date: DateStr;
  bed: string;
  wake: string;
  /** 1–5, or 0 when not rated. */
  quality: number;
  wakeups: number;
  nap_minutes: number;
  note: string;
}

/** How a day felt. Scores are 1–5, or 0 when not picked. */
export interface Condition {
  id: number;
  date: DateStr;
  mood: number;
  energy: number;
  stress: number;
  /** Preset ids ("tired", "appetite_down") or the user's own words. */
  tags: string[];
  note: string;
}

/** Which TRPG list an entry belongs to. */
export type TrpgKind = 'rulebook' | 'scenario_book' | 'played' | 'wishlist';

export interface TrpgEntry {
  id: number;
  kind: TrpgKind;
  title: string;
  /** Scenario writer, or the book's author / publisher. */
  writer: string;
  /** Rule system, e.g. "CoC 7th". */
  system: string;
  links: string[];
  /** Cover image file name (books), see lib/images.ts. */
  image: string | null;
  /** When it was played (`played` entries). */
  date: DateStr | null;
  /** Roles played, comma-separated: 'gm', 'pl', 'HO1', 'PC2'… (see lib/trpgRoles.ts); '' when not recorded. */
  role: string;
  /** Kept from an earlier version (who played together); no longer shown. */
  pair: string;
  /** User-named group the entry is filed under, e.g. "CoC 타이만"; '' for none. */
  folder: string;
  memo: string;
  created_at: number;
  /** Place in the custom (dragged) order of its list; ties are shown A–Z. */
  position: number;
  /** Times a played session was played again after the first (`played` entries); it counts 1 + this. */
  play_count: number;
}

export type BookStatus = 'want' | 'reading' | 'read';

export interface Book {
  id: number;
  title: string;
  author: string;
  publisher: string;
  status: BookStatus;
  /** Cover image file name, see lib/images.ts. */
  image: string | null;
  /** 0 when unknown. */
  total_pages: number;
  /** The page read up to. */
  current_page: number;
  /** Half stars: 0 (not rated) to 10 (five stars). */
  rating: number;
  started: DateStr | null;
  finished: DateStr | null;
  /** Markdown. */
  review: string;
  created_at: number;
}

export type CultureKind = 'exhibition' | 'movie' | 'music' | 'game' | 'other';
/**
 * Activity id: built in `watched`, `made` (took part / worked on it), `owned`, `planned`, or one the
 * user added (`a-…`); names and order are in lib/cultureActs.svelte.ts.
 */
export type CultureActivity = string;

export interface CultureField {
  label: string;
  value: string;
}

export interface CultureItem {
  id: number;
  title: string;
  kind: CultureKind;
  activity: CultureActivity;
  /** When it was seen or done; for `planned`, when it is planned for. */
  date: DateStr | null;
  /** Half stars: 0 (not rated) to 10 (five stars). */
  rating: number;
  /** Review or work notes, Markdown. */
  review: string;
  /** Poster or key image file name, see lib/images.ts. */
  image: string | null;
  /** Free-form extra details ("Director", "Venue", …). */
  fields: CultureField[];
  created_at: number;
}

export interface BackupManifest {
  format: number;
  app_version: string;
  exported_at: number;
  counts: { events: number; todos: number; memos: number; ddays: number; bookmarks: number; expenses: number; trpg?: number; books?: number; culture?: number; meals?: number; workouts?: number; commissions?: number; diary?: number; images: number };
}

export interface Memo {
  id: number;
  title: string;
  body: string;
  created_at: number;
  updated_at: number;
  group_id: number | null;
}

export interface MemoGroup {
  id: number;
  name: string;
  color: number;
}

export interface PomodoroSession {
  id: number;
  started_at: number;
  ended_at: number;
  label: string;
  /** Time actually spent focusing, without pauses. */
  focused_secs: number;
  /** false when stopped early (paused and left, skipped or reset). */
  completed: boolean;
}

export interface Activity {
  app: string;
  title: string;
  start: number;
  end: number;
}

export interface ActivitySummary {
  total: number;
  per_day: number[];
  apps: { app: string; secs: number }[];
  titles: { app: string; title: string; secs: number }[];
}

export type TrackState = 'starting' | 'tracking' | 'idle' | 'paused' | 'untracked' | 'unavailable';

export interface TrackerStatus {
  state: TrackState;
  app: string;
  title: string;
  segment_secs: number;
  /** Apps focused recently (most recent first), offered as suggestions for the tracked list. */
  recent_apps: string[];
}

export interface TrackerSettings {
  paused: boolean;
  idle_threshold_secs: number;
  /** Apps whose time is recorded; every other app is skipped. */
  tracked_apps: string[];
}

export const api = {
  /** Paints the native title bar (Windows 11) in the theme's colors, as 0xRRGGBB. */
  setTitlebarColors: (caption: number, text: number, dark: boolean) =>
    invoke<void>('set_titlebar_colors', { caption, text, dark }),
  getSetting: (key: string) => invoke<string | null>('get_setting', { key }),

  exportData: (path: string) => invoke<BackupManifest>('export_data', { path }),
  inspectBackup: (path: string) => invoke<BackupManifest>('inspect_backup', { path }),
  /** Replaces all data with the backup and restarts the app (does not return on success). */
  importData: (path: string) => invoke<void>('import_data', { path }),
  /** Deletes all data and restarts the app (does not return on success). */
  resetAllData: () => invoke<void>('reset_all_data'),
  setSetting: (key: string, value: string) => invoke<void>('set_setting', { key, value }),

  eventsBetween: (from: DateStr, to: DateStr) => invoke<CalEvent[]>('events_between', { from, to }),
  saveEvent: (event: CalEvent, scope: Scope = 'all') => invoke<number>('save_event', { event, scope }),
  /** Returns the stored event as it was before deleting, for undo. */
  deleteEvent: (id: number, occurrence: DateStr | null = null, scope: Scope = 'all') =>
    invoke<CalEvent | null>('delete_event', { id, occurrence, scope }),
  restoreOccurrence: (id: number, day: DateStr) => invoke<void>('restore_occurrence', { id, day }),

  tags: () => invoke<Tag[]>('tags'),
  /** Creates (id 0) or updates a tag; returns its id. */
  saveTag: (tag: Tag) => invoke<number>('save_tag', { tag }),
  /** Deletes a tag and removes it from every event. */
  deleteTag: (id: number) => invoke<void>('delete_tag', { id }),

  ddays: () => invoke<DDay[]>('ddays'),
  saveDday: (dday: DDay) => invoke<void>('save_dday', { dday }),
  deleteDday: (id: number) => invoke<void>('delete_dday', { id }),
  reorderDdays: (ids: number[]) => invoke<void>('reorder_ddays', { ids }),
  /** Sends raw image bytes; Rust optimizes and stores them and returns the file name. */
  /** `purpose` sets how large the image is kept; stickers keep transparency. */
  importImage: (bytes: Uint8Array, purpose: ImagePurpose = 'cover') =>
    invoke<string>('import_image', bytes, { headers: { purpose } }),
  removeUnusedImages: () => invoke<void>('remove_unused_images'),

  todoGroups: () => invoke<TodoGroup[]>('todo_groups'),
  addTodoGroup: (name: string, color: number) => invoke<number>('add_todo_group', { name, color }),
  updateTodoGroup: (group: TodoGroup) => invoke<void>('update_todo_group', { group }),
  deleteTodoGroup: (id: number) => invoke<void>('delete_todo_group', { id }),
  /** Also adds today's copies of routines (once a day). */
  todos: () => invoke<Todo[]>('todos'),
  routines: () => invoke<Routine[]>('routines'),
  saveRoutine: (routine: Routine) => invoke<number>('save_routine', { routine }),
  deleteRoutine: (id: number) => invoke<void>('delete_routine', { id }),
  addTodo: (groupId: number | null, parentId: number | null, title: string, due: DateStr | null = null, dueTime: string | null = null) =>
    invoke<number>('add_todo', { groupId, parentId, title, due, dueTime }),
  updateTodo: (todo: Todo) => invoke<void>('update_todo', { todo }),
  setTodoDone: (id: number, done: boolean) => invoke<void>('set_todo_done', { id, done }),
  deleteTodo: (id: number) => invoke<void>('delete_todo', { id }),
  /** Every to-do, including the ones removed from the list but kept on the calendar. */
  calendarTodos: () => invoke<Todo[]>('calendar_todos'),
  /** Takes a to-do (and its sub-todos) off the list but keeps it on the calendar, or puts it back. */
  setTodoHidden: (id: number, hidden: boolean) => invoke<void>('set_todo_hidden', { id, hidden }),

  bookmarkFolders: () => invoke<BookmarkFolder[]>('bookmark_folders'),
  saveBookmarkFolder: (folder: BookmarkFolder) => invoke<number>('save_bookmark_folder', { folder }),
  deleteBookmarkFolder: (id: number) => invoke<void>('delete_bookmark_folder', { id }),
  bookmarks: () => invoke<Bookmark[]>('bookmarks'),
  saveBookmark: (bookmark: Bookmark) => invoke<number>('save_bookmark', { bookmark }),
  /** Saves the order bookmarks are shown in; `ids` lists them first to last. */
  reorderBookmarks: (ids: number[]) => invoke<void>('reorder_bookmarks', { ids }),
  deleteBookmark: (id: number) => invoke<Bookmark | null>('delete_bookmark', { id }),

  expensesBetween: (from: DateStr, to: DateStr) => invoke<Expense[]>('expenses_between', { from, to }),
  saveExpense: (expense: Expense) => invoke<number>('save_expense', { expense }),
  deleteExpense: (id: number) => invoke<Expense | null>('delete_expense', { id }),
  expensePresets: () => invoke<ExpensePreset[]>('expense_presets'),
  saveExpensePreset: (preset: ExpensePreset) => invoke<number>('save_expense_preset', { preset }),
  deleteExpensePreset: (id: number) => invoke<ExpensePreset | null>('delete_expense_preset', { id }),
  reorderExpensePresets: (ids: number[]) => invoke<void>('reorder_expense_presets', { ids }),

  diaryBetween: (from: DateStr, to: DateStr) => invoke<DiaryEntry[]>('diary_between', { from, to }),
  /** A blank page (nothing written or chosen) is removed instead of saved. */
  saveDiaryEntry: (entry: DiaryEntry) => invoke<void>('save_diary_entry', { entry }),
  deleteDiaryEntry: (date: DateStr) => invoke<DiaryEntry | null>('delete_diary_entry', { date }),

  /** The newest version published on GitHub, or null if there is none yet. */
  latestRelease: () => invoke<{ version: string; url: string } | null>('latest_release'),

  commissions: () => invoke<Commission[]>('commissions'),
  saveCommission: (commission: Commission) => invoke<number>('save_commission', { commission }),
  deleteCommission: (id: number) => invoke<Commission | null>('delete_commission', { id }),
  commissionClients: () => invoke<CommissionClient[]>('commission_clients'),
  saveCommissionClient: (client: CommissionClient) => invoke<number>('save_commission_client', { client }),
  deleteCommissionClient: (id: number) => invoke<void>('delete_commission_client', { id }),

  medications: () => invoke<Medication[]>('medications'),
  saveMedication: (medication: Medication) => invoke<number>('save_medication', { medication }),
  deleteMedication: (id: number) => invoke<void>('delete_medication', { id }),
  medLogsBetween: (from: DateStr, to: DateStr) => invoke<MedLog[]>('med_logs_between', { from, to }),
  setMedTaken: (medId: number, date: DateStr, slot: string, taken: boolean) => invoke<void>('set_med_taken', { medId, date, slot, taken }),
  sleepBetween: (from: DateStr, to: DateStr) => invoke<SleepLog[]>('sleep_between', { from, to }),
  /** One night per date: saving another for the same date replaces it. */
  saveSleep: (sleep: SleepLog) => invoke<number>('save_sleep', { sleep }),
  deleteSleep: (id: number) => invoke<SleepLog | null>('delete_sleep', { id }),
  conditionsBetween: (from: DateStr, to: DateStr) => invoke<Condition[]>('conditions_between', { from, to }),
  /** One record per date; an empty one is removed instead (returns 0). */
  saveCondition: (condition: Condition) => invoke<number>('save_condition', { condition }),

  mealsBetween: (from: DateStr, to: DateStr) => invoke<Meal[]>('meals_between', { from, to }),
  saveMeal: (meal: Meal) => invoke<number>('save_meal', { meal }),
  deleteMeal: (id: number) => invoke<Meal | null>('delete_meal', { id }),
  workoutsBetween: (from: DateStr, to: DateStr) => invoke<Workout[]>('workouts_between', { from, to }),
  saveWorkout: (workout: Workout) => invoke<number>('save_workout', { workout }),
  deleteWorkout: (id: number) => invoke<Workout | null>('delete_workout', { id }),

  trpgEntries: () => invoke<TrpgEntry[]>('trpg_entries'),
  saveTrpgEntry: (entry: TrpgEntry) => invoke<number>('save_trpg_entry', { entry }),
  deleteTrpgEntry: (id: number) => invoke<TrpgEntry | null>('delete_trpg_entry', { id }),
  reorderTrpgEntries: (ids: number[]) => invoke<void>('reorder_trpg_entries', { ids }),

  books: () => invoke<Book[]>('books'),
  saveBook: (book: Book) => invoke<number>('save_book', { book }),
  deleteBook: (id: number) => invoke<Book | null>('delete_book', { id }),

  cultureItems: () => invoke<CultureItem[]>('culture_items'),
  saveCultureItem: (item: CultureItem) => invoke<number>('save_culture_item', { item }),
  deleteCultureItem: (id: number) => invoke<CultureItem | null>('delete_culture_item', { id }),
  /** Moves every record of one activity to another; returns how many moved. */
  moveCultureActivity: (from: string, to: string) => invoke<number>('move_culture_activity', { from, to }),

  memos: () => invoke<Memo[]>('memos'),
  createMemo: (title: string, groupId: number | null = null) => invoke<number>('create_memo', { title, groupId }),
  setMemoGroup: (id: number, groupId: number | null) => invoke<void>('set_memo_group', { id, groupId }),
  memoGroups: () => invoke<MemoGroup[]>('memo_groups'),
  saveMemoGroup: (group: MemoGroup) => invoke<number>('save_memo_group', { group }),
  deleteMemoGroup: (id: number) => invoke<void>('delete_memo_group', { id }),
  updateMemo: (id: number, title: string, body: string) => invoke<void>('update_memo', { id, title, body }),
  deleteMemo: (id: number) => invoke<void>('delete_memo', { id }),

  savePomodoroSession: (id: number | null, startedAt: number, endedAt: number, focusedSecs: number, completed: boolean, label: string) =>
    invoke<number>('save_pomodoro_session', { id, startedAt, endedAt, focusedSecs, completed, label }),
  pomodoroSessions: (fromTs: number, toTs: number) =>
    invoke<PomodoroSession[]>('pomodoro_sessions', { fromTs, toTs }),

  activitySummary: (days: DateStr[], titleLimit = 50) =>
    invoke<ActivitySummary>('activity_summary', { days, titleLimit }),
  activityTimeline: (day: DateStr) => invoke<Activity[]>('activity_timeline', { day }),
  trackerStatus: () => invoke<TrackerStatus>('tracker_status'),
  trackerSettings: () => invoke<TrackerSettings>('tracker_settings'),
  setTrackerSettings: (settings: TrackerSettings) => invoke<void>('set_tracker_settings', { settings }),
};
