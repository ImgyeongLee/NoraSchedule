// Keeps the window's native cursor in step with the CSS cursor under the mouse.
//
// In the Tauri window on macOS, WebKit sets the cursor (a hand over buttons), but AppKit now and
// then resets it to the arrow behind WebKit's back. WebKit still believes the hand is showing and
// doesn't set it again, so the arrow stays until the cursor kind changes. The culture page's
// activity grid (hundreds of small buttons) made this easy to hit. Telling the window which cursor
// we want as well makes any reset land on the right cursor.
import { getCurrentWindow, type CursorIcon } from '@tauri-apps/api/window';

const FROM_CSS: Record<string, CursorIcon> = {
  default: 'default',
  pointer: 'hand',
  text: 'text',
  'vertical-text': 'verticalText',
  move: 'move',
  grab: 'grab',
  grabbing: 'grabbing',
  'not-allowed': 'notAllowed',
  'no-drop': 'noDrop',
  crosshair: 'crosshair',
  help: 'help',
  wait: 'wait',
  progress: 'progress',
  'context-menu': 'contextMenu',
  cell: 'cell',
  alias: 'alias',
  copy: 'copy',
  'all-scroll': 'allScroll',
  'zoom-in': 'zoomIn',
  'zoom-out': 'zoomOut',
  'col-resize': 'colResize',
  'row-resize': 'rowResize',
  'ew-resize': 'ewResize',
  'ns-resize': 'nsResize',
  'nesw-resize': 'neswResize',
  'nwse-resize': 'nwseResize',
  'e-resize': 'eResize',
  'n-resize': 'nResize',
  'ne-resize': 'neResize',
  'nw-resize': 'nwResize',
  's-resize': 'sResize',
  'se-resize': 'seResize',
  'sw-resize': 'swResize',
  'w-resize': 'wResize',
};

const TEXT_FIELD =
  'textarea, [contenteditable]:not([contenteditable="false"]), input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="file"]):not([type="button"]):not([type="submit"])';

/** The cursor WebKit shows over `el`; `auto` means the I-beam in text fields, the arrow elsewhere. */
function cursorFor(el: Element | null): CursorIcon {
  if (!el) return 'default';
  const css = getComputedStyle(el).cursor;
  if (css && css !== 'auto') return FROM_CSS[css] ?? 'default';
  return el.closest(TEXT_FIELD) ? 'text' : 'default';
}

/** Starts mirroring; call once, in the Tauri app only. */
export function mirrorCursor() {
  const win = getCurrentWindow();
  let shown: CursorIcon = 'default';
  let target: EventTarget | null = null;
  let queued = false;
  const update = () => {
    queued = false;
    const next = cursorFor(target instanceof Element ? target : null);
    if (next === shown) return;
    shown = next;
    win.setCursorIcon(next).catch(() => {});
  };
  window.addEventListener(
    'mousemove',
    (e) => {
      target = e.target;
      if (!queued) {
        queued = true;
        requestAnimationFrame(update);
      }
    },
    { capture: true, passive: true },
  );
}
