// The overlay panel shows the timer of the main window, like the Pomodoro timer (see
// pomodoroSync.svelte.ts): the main window runs the one real timer (it rings and notifies) and
// sends its state whenever that changes; the panel sends back the buttons pressed there.
import { emit, listen } from '@tauri-apps/api/event';
import { timer, type TimerCommand, type TimerSnapshot } from './timer.svelte';

const STATE = 'nora://timer/state';
const COMMAND = 'nora://timer/command';
const ASK = 'nora://timer/ask';

const inTauri = () => '__TAURI_INTERNALS__' in window;

/** In the main window: share the timer and carry out the panel's buttons. */
export function shareTimer() {
  timer.load();
  if (!inTauri()) return;
  const send = (s: TimerSnapshot) => emit(STATE, s).catch(() => {});
  $effect.root(() => {
    // Reads every field of the snapshot, so it runs again whenever one changes (not every tick).
    $effect(() => {
      send(timer.snapshot());
    });
  });
  listen<TimerCommand>(COMMAND, (e) => timer.run(e.payload));
  listen(ASK, () => send(timer.snapshot()));
}

/** In the overlay panel: show the main window's timer and pass button presses to it. */
export function mirrorTimer() {
  if (!inTauri()) return;
  timer.mirrorOf((command) => emit(COMMAND, command).catch(() => {}));
  listen<TimerSnapshot>(STATE, (e) => timer.applySnapshot(e.payload)).then(() => emit(ASK, {}).catch(() => {}));
}
