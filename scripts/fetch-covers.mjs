#!/usr/bin/env node
// Fetch book covers once, at authoring time, so the live site never calls a
// third party. For every book in src/content/books.ts without an image in
// public/books/, this asks Open Library for a cover (by cover id or ISBN,
// then by title and author), saves it as public/books/<id>.jpg, and rewrites
// src/content/covers.json with each image's size and dominant colour. The
// page reads that file at build time; books with no entry get a generated cover.
// A title search only counts when the title and first author match, and saved
// images are scaled down to 400px wide.
//
//   node scripts/fetch-covers.mjs            fetch what is missing
//   node scripts/fetch-covers.mjs --force    fetch every cover again
//   node scripts/fetch-covers.mjs --only a,b only these book ids
//   node scripts/fetch-covers.mjs --no-fetch just rebuild covers.json from public/books
//
// Needs Node 22.18+ (it imports the .ts data file directly). The colour step
// uses macOS `sips` and is skipped elsewhere. You can also drop your own image
// in public/books/<id>.jpg (or .png / .webp) and run with --no-fetch.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const coverDir = path.join(root, 'public', 'books');
const manifest = path.join(root, 'src', 'content', 'covers.json');
const { BOOKS } = await import(
  pathToFileURL(path.join(root, 'src', 'content', 'books.ts')).href
);

const args = process.argv.slice(2);
const force = args.includes('--force');
const noFetch = args.includes('--no-fetch');
const onlyArg = args[args.indexOf('--only') + 1];
const only =
  args.includes('--only') && onlyArg ? new Set(onlyArg.split(',')) : null;
const UA = 'book-cover-fetch/1.0';
const EXTS = ['.jpg', '.jpeg', '.png', '.webp'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const fileFor = (id) =>
  EXTS.map((e) => path.join(coverDir, id + e)).find((f) => existsSync(f));

async function getImage(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA },
    redirect: 'follow',
  });
  if (!res.ok) return null;
  const type = res.headers.get('content-type') || '';
  const buf = Buffer.from(await res.arrayBuffer());
  // Open Library answers a missing cover with 404 (default=false); a tiny body is a placeholder
  return type.startsWith('image/') && buf.length > 2000 ? buf : null;
}

/** Lowercase letters and digits only, accents dropped. */
const norm = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** A search hit counts only if its title and first author match the book. */
function sameBook(book, doc) {
  const want = norm(book.title);
  const got = norm(doc.title);
  const titleOk =
    got.length >= 4 && (got.startsWith(want) || want.startsWith(got));
  const last = norm(book.authors[0] ?? '')
    .split(' ')
    .pop();
  const authorOk =
    !last || (doc.author_name || []).some((a) => norm(a).includes(last));
  return titleOk && authorOk;
}

async function searchCover(book) {
  const q = new URLSearchParams({
    title: book.title,
    author: book.authors[0] ?? '',
    fields: 'title,author_name,cover_i',
    limit: '10',
  });
  const res = await fetch(`https://openlibrary.org/search.json?${q}`, {
    headers: { 'User-Agent': UA },
  });
  if (!res.ok) return null;
  const data = await res.json();
  const hit = (data.docs || []).find((d) => d.cover_i && sameBook(book, d));
  return hit
    ? `https://covers.openlibrary.org/b/id/${hit.cover_i}-L.jpg?default=false`
    : null;
}

async function fetchCover(book) {
  if (book.coverId) {
    const buf = await getImage(
      `https://covers.openlibrary.org/b/id/${book.coverId}-L.jpg?default=false`
    );
    if (buf) return { buf, how: `cover id ${book.coverId}` };
    await sleep(400);
  }
  if (book.isbn) {
    const isbn = book.isbn.replace(/[^0-9X]/gi, '');
    const buf = await getImage(
      `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`
    );
    if (buf) return { buf, how: `isbn ${isbn}` };
    await sleep(400);
  }
  const url = await searchCover(book);
  if (!url) return null;
  await sleep(400);
  const buf = await getImage(url);
  return buf ? { buf, how: 'title search' } : null;
}

function imageSize(buf) {
  if (buf[0] === 0x89 && buf.toString('ascii', 1, 4) === 'PNG') {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length && buf[i] === 0xff) {
      const marker = buf[i + 1];
      const len = buf.readUInt16BE(i + 2);
      const isSof =
        marker >= 0xc0 &&
        marker <= 0xcf &&
        ![0xc4, 0xc8, 0xcc].includes(marker);
      if (isSof)
        return {
          width: buf.readUInt16BE(i + 7),
          height: buf.readUInt16BE(i + 5),
        };
      i += 2 + len;
    }
  }
  return null;
}

/** Shrink a saved cover to MAX_W wide (via macOS sips) to keep the repo small. */
const MAX_W = 400;
function shrink(file) {
  const size = imageSize(readFileSync(file));
  if (!size || size.width <= MAX_W) return;
  try {
    execFileSync(
      'sips',
      ['--resampleWidth', String(MAX_W), '-s', 'formatOptions', '82', file],
      { stdio: 'ignore' }
    );
  } catch {
    // keep the full-size image
  }
}

function hasSips() {
  try {
    execFileSync('sips', ['--help'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

/** Most common colour of a 16x16 thumbnail (via macOS sips), as #rrggbb. */
function dominantColor(file) {
  const dir = mkdtempSync(path.join(tmpdir(), 'cover-'));
  const bmp = path.join(dir, 'thumb.bmp');
  try {
    execFileSync(
      'sips',
      ['-s', 'format', 'bmp', '-z', '16', '16', file, '--out', bmp],
      {
        stdio: 'ignore',
      }
    );
    const b = readFileSync(bmp);
    const off = b.readUInt32LE(10);
    const w = b.readInt32LE(18);
    const h = Math.abs(b.readInt32LE(22));
    const bpp = b.readUInt16LE(28) / 8;
    const stride = Math.ceil((w * bpp) / 4) * 4;
    const buckets = new Map();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = off + y * stride + x * bpp;
        const [bl, g, r] = [b[p], b[p + 1], b[p + 2]];
        const key = (r >> 5) * 64 + (g >> 5) * 8 + (bl >> 5);
        const e = buckets.get(key) || { n: 0, r: 0, g: 0, b: 0 };
        e.n++;
        e.r += r;
        e.g += g;
        e.b += bl;
        buckets.set(key, e);
      }
    }
    const top = [...buckets.values()].sort((a, c) => c.n - a.n)[0];
    const hex = (v) =>
      Math.round(v / top.n)
        .toString(16)
        .padStart(2, '0');
    return `#${hex(top.r)}${hex(top.g)}${hex(top.b)}`;
  } catch {
    return undefined;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// ---------------------------------------------------------------- run
await mkdir(coverDir, { recursive: true });
const sips = hasSips();
const ids = new Set(BOOKS.map((b) => b.id));
let fetched = 0;
const missing = [];
if (!noFetch) {
  for (const book of BOOKS) {
    if (only && !only.has(book.id)) continue;
    if (book.cover) continue; // the book points at its own image
    if (fileFor(book.id) && !force) continue;
    process.stdout.write(`${book.id} ... `);
    try {
      const hit = await fetchCover(book);
      if (hit) {
        const file = path.join(coverDir, `${book.id}.jpg`);
        await writeFile(file, hit.buf);
        if (sips) shrink(file);
        fetched++;
        console.log(`saved (${hit.how})`);
      } else {
        missing.push(book.id);
        console.log('no cover found, the page will draw one');
      }
    } catch (err) {
      missing.push(book.id);
      console.log(`failed: ${err.message}`);
    }
    await sleep(600);
  }
}

const out = {};
for (const file of (await readdir(coverDir)).sort()) {
  const ext = path.extname(file).toLowerCase();
  const id = path.basename(file, path.extname(file));
  if (!EXTS.includes(ext) || !ids.has(id)) continue;
  const full = path.join(coverDir, file);
  const size = imageSize(readFileSync(full)) || { width: 400, height: 600 };
  const entry = { src: `/books/${file}`, ...size };
  const color = sips ? dominantColor(full) : undefined;
  if (color) entry.color = color;
  out[id] = entry;
}
await writeFile(manifest, JSON.stringify(out, null, 2) + '\n');
console.log(
  `\n${fetched} fetched · ${Object.keys(out).length} covers in covers.json` +
    (missing.length ? ` · no cover for: ${missing.join(', ')}` : '')
);
