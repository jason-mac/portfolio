import type { ViewKey } from './state';

/** querySelector for elements that the page markup always has. */
export function $<T extends Element = HTMLElement>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Silicon City: missing ${selector}`);
  return el;
}

/** Set text only when it changed. */
export function setText(el: Element, s: string) {
  if (el.textContent !== s) el.textContent = s;
}

/** Keep the address bar on the current view, so a reload or a shared link comes back to it. */
export function setViewQuery(key: ViewKey) {
  if (history.replaceState) history.replaceState(null, '', `?view=${key}`);
}
