// Library helpers: turn the raw book list into what the shelves draw.
// Pure functions only, so they run at build time with no browser or Node APIs.
import type { CSSProperties } from 'react';
import type { Book, Shelf } from '../../content/books';

/** One entry of src/content/covers.json, written by scripts/fetch-covers.mjs */
export interface CoverInfo {
  src: string;
  width: number;
  height: number;
  /** Dominant colour of the cover, used for the spine. */
  color?: string;
}
export type CoverMap = Record<string, CoverInfo | undefined>;

export interface BookView {
  book: Book;
  shelf: Shelf;
  /** 1-based shelf number. */
  shelfNo: number;
  /** 1-based position on its shelf. */
  slot: number;
  /** Position in the whole library, in shelf order. */
  order: number;
  cover?: CoverInfo;
  /** Spine and generated cover colours. */
  bg: string;
  fg: string;
  /** Spine size in px at desktop scale. */
  w: number;
  h: number;
  /** 'A · B' */
  byline: string;
  /** First author's surname, for the foot of the spine. */
  spineBy: string;
  /** Title on the spine, split into one or two lines. */
  spineLines: string[];
  /** Spine title size in px. */
  spineFont: number;
  /** Lowercase text the search box matches against. */
  search: string;
  prevId: string;
  nextId: string;
}

/** Night-time spine colours: [background, text]. */
const PALETTE: [string, string][] = [
  ['#ffb867', '#1d1206'],
  ['#6fe0d6', '#062421'],
  ['#e6dcc6', '#2b2318'],
  ['#b4532a', '#ffe8d1'],
  ['#7a2632', '#ffd9a3'],
  ['#24305e', '#ffd9a3'],
  ['#17504c', '#c4f7ef'],
  ['#4a2a55', '#f3dcff'],
  ['#3f5a35', '#eaf3cc'],
  ['#c9962e', '#1f1606'],
  ['#2e5d8a', '#e6f2ff'],
  ['#333a57', '#d9dbe7'],
];

/** FNV-1a: a small stable hash, so a book keeps its colour between builds. */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function rgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance([r, g, b]: [number, number, number]): number {
  const f = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

/** Lift very dark colours a little so a spine never vanishes into the night. */
function liftDark(hex: string): string {
  const c = rgb(hex);
  if (!c || luminance(c) > 0.025) return hex;
  const mix = c.map((v, i) => Math.round(v * 0.7 + [58, 65, 96][i] * 0.3));
  return '#' + mix.map((v) => v.toString(16).padStart(2, '0')).join('');
}

/** Pick a readable text colour for a background. */
export function inkFor(bg: string): string {
  const c = rgb(bg);
  if (!c) return '#f4ead8';
  return luminance(c) > 0.32 ? '#14121a' : '#f4ead8';
}

export function colorsFor(book: Book, cover?: CoverInfo): [string, string] {
  const own = book.color ?? cover?.color;
  if (own && rgb(own)) {
    const bg = liftDark(own);
    return [bg, inkFor(bg)];
  }
  return PALETTE[hash(book.id) % PALETTE.length];
}

/** Thickness follows the page count; height is a stable pseudo-random. */
export function sizeFor(book: Book): [number, number] {
  const r = hash(book.id + ':size');
  const w = book.pages
    ? Math.round(Math.min(46, Math.max(18, 14 + book.pages / 32)))
    : 22 + (r % 13);
  const h = 188 + ((r >>> 8) % 49);
  return [w, h];
}

/** The spine title: the short title if there is one, else the title without its subtitle. */
export function spineText(book: Book): string {
  if (book.short) return book.short;
  const cut = book.title.split(/:\s| - /)[0];
  return cut.length >= 4 ? cut : book.title;
}

/** Tallest spine, in px at desktop scale. The rack rows are 244px. */
const MAX_H = 240;
/** --k on phones (library.css), where spine type has a 7px floor. */
const PHONE_K = 0.8;

/**
 * Fit the spine title: one line if it fits, two lines on thicker spines, and
 * the spine grows taller (up to MAX_H) to make room; past that CSS cuts the
 * title with an ellipsis. Silkscreen capitals advance about 0.74em each, plus
 * the 0.6px letter spacing; 104px of the spine goes to padding and the author.
 */
export function spineLayout(book: Book, w: number, h: number) {
  const font = w >= 40 ? 10 : w >= 26 ? 9 : 8;
  // per-letter advance in desktop px; on phones the 7px floor can make it longer
  const adv = Math.max(
    font * 0.75 + 0.6,
    (Math.max(7, font * PHONE_K) * 0.75 + 0.6 * PHONE_K) / PHONE_K
  );
  const cap = Math.max(4, Math.floor((h - 104) / adv));
  const text = spineText(book).toUpperCase();
  let lines = [text];
  if (text.length > cap && w >= 23 && text.includes(' ')) {
    const words = text.split(' ');
    let bestScore = Infinity;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(' ');
      const b = words.slice(i).join(' ');
      const over = Math.max(0, a.length - cap) + Math.max(0, b.length - cap);
      const score = over * 100 + Math.abs(a.length - b.length);
      if (score < bestScore) {
        bestScore = score;
        lines = [a, b];
      }
    }
  }
  const longest = Math.max(...lines.map((l) => l.length));
  const need = Math.ceil(104 + longest * adv);
  return { lines, font, h: Math.max(h, Math.min(MAX_H, need)) };
}

/**
 * Title size for a generated cover, in cqi (percent of the cover width): the
 * biggest size where no word has to break and the title fits in the space.
 */
export function coverTitleSize(title: string): number {
  const words = title
    .toUpperCase()
    .replace(/-/g, '- ')
    .split(/\s+/)
    .filter(Boolean);
  for (const f of [16, 13, 11, 9.5, 8, 7]) {
    const per = Math.floor(78 / (0.76 * f));
    if (words.some((w) => w.length > per)) continue;
    let lines = 1;
    let used = 0;
    for (const w of words) {
      const need = used ? used + 1 + w.length : w.length;
      if (need <= per) used = need;
      else {
        lines++;
        used = w.length;
      }
    }
    if (lines * f * 1.08 <= 62) return f;
  }
  return 6;
}

export function surname(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts[parts.length - 1] ?? name;
}

const LOST = '_unshelved';

export function buildViews(
  books: Book[],
  shelves: Shelf[],
  covers: CoverMap,
  { showCourses = true }: { showCourses?: boolean } = {}
): { views: BookView[]; shelves: Shelf[] } {
  // A book whose shelf key matches no shelf still shows up, on a spare shelf.
  const known = new Set(shelves.map((s) => s.key));
  const lost = books.filter((b) => !known.has(b.shelf));
  const all = lost.length
    ? [...shelves, { key: LOST, name: 'Unshelved', sub: 'shelf key not found' }]
    : shelves;
  const views: BookView[] = [];
  all.forEach((shelf, si) => {
    const onShelf =
      shelf.key === LOST ? lost : books.filter((b) => b.shelf === shelf.key);
    onShelf.forEach((book, bi) => {
      const found = covers[book.id];
      const cover = book.cover
        ? { width: 400, height: 600, ...found, src: book.cover }
        : found;
      const [bg, fg] = colorsFor(book, cover);
      const [w, h0] = sizeFor(book);
      const spine = spineLayout(book, w, h0);
      const h = spine.h;
      views.push({
        book,
        shelf,
        shelfNo: si + 1,
        slot: bi + 1,
        order: views.length,
        cover,
        bg,
        fg,
        w,
        h,
        byline: book.authors.join(' · '),
        spineBy:
          surname(book.authors[0] ?? '') +
          (book.authors.length > 2 ? ' +' : ''),
        spineLines: spine.lines,
        spineFont: spine.font,
        search: [
          book.title,
          book.authors.join(' '),
          book.edition,
          shelf.name,
          book.year,
          // hidden course codes must not match a search either
          ...(showCourses ? (book.courses ?? []) : []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase(),
        prevId: '',
        nextId: '',
      });
    });
  });
  views.forEach((v, i) => {
    v.prevId = views[(i - 1 + views.length) % views.length].book.id;
    v.nextId = views[(i + 1) % views.length].book.id;
  });
  return {
    views,
    shelves: all.filter((s) => views.some((v) => v.shelf === s)),
  };
}

export const pad2 = (n: number) => String(n).padStart(2, '0');

/** React needs custom properties cast through CSSProperties. */
export function cssVars(vars: Record<string, string | number>): CSSProperties {
  return vars as CSSProperties;
}

/** 12345 -> '12.3k' */
export function compact(n: number): string {
  if (n < 1000) return String(n);
  const k = n / 1000;
  return (k >= 100 ? Math.round(k) : Math.round(k * 10) / 10) + 'k';
}

/** Data attributes the browse script sorts and filters by. */
export function dataFor(v: BookView): Record<string, string | number> {
  return {
    'data-id': v.book.id,
    'data-shelf': v.shelf.key,
    'data-order': v.order,
    'data-year': v.book.year ?? '',
    'data-rating': v.book.rating ?? '',
    'data-title': v.book.title.toLowerCase(),
    'data-author': surname(v.book.authors[0] ?? '').toLowerCase(),
    'data-q': v.search,
  };
}
