// Browsing for /library: shelf filter, search, sort, the covers view and the book card.
// Without this script the page still works: every spine links to its card (#book-<id>).

type SortKey = 'shelf' | 'new' | 'title' | 'author' | 'rating';
type View = 'spines' | 'covers';

const root = document.querySelector<HTMLElement>('[data-lib]');
if (root) init(root);

function init(root: HTMLElement) {
  const all = <T extends Element = HTMLElement>(
    sel: string,
    el: ParentNode = root
  ) => Array.from(el.querySelectorAll<T>(sel));
  const one = <T extends Element = HTMLElement>(sel: string) =>
    root.querySelector<T>(sel);

  const stacks = one('#stacks');
  const covers = one('#covers');
  const grid = one('#covers .grid');
  const readouts = one('.readouts');
  if (!stacks || !covers || !grid || !readouts) return;
  const nomatch = one('#nomatch');
  const scrim = one('.scrim');
  const tip = one('#tip');
  const search = one<HTMLInputElement>('.grep input');

  const shelves = all('.shelf', stacks);
  const slots = all('.slot', stacks);
  const tiles = all('.tile', grid);
  const cards = new Map(
    all('.readout', readouts).map((c) => [c.dataset.id ?? '', c])
  );
  const mobile = matchMedia('(max-width: 760px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const behavior = (): ScrollBehavior => (reduced.matches ? 'auto' : 'smooth');

  const state = {
    shelf: 'all',
    sort: 'shelf' as SortKey,
    view: 'spines' as View,
    q: '',
    open: '',
  };
  try {
    const saved = localStorage.getItem('library:view');
    if (saved === 'spines' || saved === 'covers') state.view = saved;
  } catch {
    // storage blocked: keep the default view
  }

  // ------------------------------------------------------------ filter, search, sort
  const num = (el: HTMLElement, k: string) => Number(el.dataset[k] || 0);
  const txt = (el: HTMLElement, k: string) => el.dataset[k] ?? '';
  const byOrder = (a: HTMLElement, b: HTMLElement) =>
    num(a, 'order') - num(b, 'order');
  const compare: Record<SortKey, (a: HTMLElement, b: HTMLElement) => number> = {
    shelf: byOrder,
    new: (a, b) => num(b, 'year') - num(a, 'year') || byOrder(a, b),
    title: (a, b) => txt(a, 'title').localeCompare(txt(b, 'title')),
    author: (a, b) =>
      txt(a, 'author').localeCompare(txt(b, 'author')) ||
      txt(a, 'title').localeCompare(txt(b, 'title')),
    rating: (a, b) => num(b, 'rating') - num(a, 'rating') || byOrder(a, b),
  };

  function matches(el: HTMLElement): boolean {
    if (state.shelf !== 'all' && el.dataset.shelf !== state.shelf) return false;
    const hay = el.dataset.q ?? '';
    return state.q.split(/\s+/).every((w) => !w || hay.includes(w));
  }

  function press(attr: string, value: string) {
    for (const b of all(`[${attr}]`)) {
      b.setAttribute('aria-pressed', String(b.getAttribute(attr) === value));
    }
  }

  function apply() {
    const sorter = compare[state.sort];
    for (const shelf of shelves) {
      const rack = shelf.querySelector('.rack');
      if (!rack) continue;
      const end = rack.querySelector('.bookend');
      const mine = slots.filter((s) => s.parentElement === rack).sort(sorter);
      let any = false;
      for (const s of mine) {
        rack.insertBefore(s, end);
        s.hidden = !matches(s);
        any ||= !s.hidden;
      }
      shelf.hidden = !any;
    }
    let found = 0;
    for (const t of [...tiles].sort(sorter)) {
      grid!.appendChild(t);
      t.hidden = !matches(t);
      if (!t.hidden) found++;
    }
    stacks!.hidden = state.view !== 'spines' || found === 0;
    covers!.hidden = state.view !== 'covers' || found === 0;
    if (nomatch) nomatch.hidden = found > 0;
    root.dataset.view = state.view;
    press('data-filter', state.shelf);
    press('data-sort', state.sort);
    press('data-view', state.view);
  }

  // ------------------------------------------------------------ the book card
  let lastFocus: HTMLElement | null = null;

  function show(id: string) {
    state.open = id;
    for (const [key, card] of cards)
      card.classList.toggle('is-active', key === id);
    for (const a of all('.spine, .tile a'))
      a.classList.toggle('is-out', !!id && a.dataset.id === id);
    const sheet = !!id && mobile.matches;
    readouts!.classList.toggle('open', !!id);
    scrim?.classList.toggle('on', sheet);
    document.documentElement.classList.toggle('sheet-open', sheet);
  }

  function open(id: string, focus = false) {
    const card = cards.get(id);
    if (!id || !card) return close();
    show(id);
    history.replaceState(null, '', `#book-${id}`);
    card.querySelector('.rscroll')?.scrollTo(0, 0);
    if (focus)
      card.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
    if (!mobile.matches) {
      const r = readouts!.getBoundingClientRect();
      if (r.top < 0 || r.top > innerHeight * 0.6) {
        readouts!.scrollIntoView({ block: 'nearest', behavior: behavior() });
      }
    }
  }

  function close() {
    const had = state.open;
    show('');
    history.replaceState(null, '', location.pathname + location.search);
    if (had && lastFocus && document.contains(lastFocus)) {
      lastFocus.focus({ preventScroll: true });
    }
  }

  function visibleIds(): string[] {
    const list =
      state.view === 'spines'
        ? all('.slot', stacks!).filter((s) => !s.hidden)
        : all('.tile', grid!).filter((t) => !t.hidden);
    return list.map((el) => el.dataset.id ?? '');
  }

  function step(dir: number) {
    const ids = visibleIds();
    if (!ids.length) return;
    const i = ids.indexOf(state.open);
    const next =
      i < 0
        ? ids[dir > 0 ? 0 : ids.length - 1]
        : ids[(i + dir + ids.length) % ids.length];
    open(next);
    const sel = state.view === 'spines' ? '.spine' : '.tile a';
    root
      .querySelector<HTMLElement>(`${sel}[data-id="${CSS.escape(next)}"]`)
      ?.scrollIntoView({ block: 'nearest', behavior: behavior() });
  }

  // ------------------------------------------------------------ input
  root.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const btn = target.closest<HTMLButtonElement>('button');
    if (btn?.dataset.filter) {
      state.shelf = btn.dataset.filter;
      return apply();
    }
    if (btn?.dataset.sort) {
      state.sort = btn.dataset.sort as SortKey;
      return apply();
    }
    if (btn?.dataset.view) {
      state.view = btn.dataset.view as View;
      try {
        localStorage.setItem('library:view', state.view);
      } catch {
        // storage blocked: the choice lasts for this visit only
      }
      return apply();
    }
    if (target.closest('.scrim')) return close();
    const a = target.closest<HTMLAnchorElement>('a');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.matches('.spine, .tile a, .links a')) {
      e.preventDefault();
      const id = a.dataset.id ?? '';
      lastFocus = a.closest('.readout') ? lastFocus : a;
      if (id === state.open) return close();
      return open(id, e.detail === 0);
    }
    if (a.matches('.close')) {
      e.preventDefault();
      return close();
    }
    if (a.dataset.step) {
      e.preventDefault();
      return step(Number(a.dataset.step));
    }
  });

  search?.addEventListener('input', () => {
    state.q = search.value.trim().toLowerCase();
    apply();
  });

  addEventListener('keydown', (e) => {
    const typing = (e.target as HTMLElement).closest('input, textarea, select');
    if (e.key === 'Escape') {
      if (typing && search && search.value) {
        search.value = '';
        state.q = '';
        return apply();
      }
      if (state.open) close();
      return;
    }
    if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      if (!state.open && !(e.target as HTMLElement).closest('.spine, .tile a'))
        return;
      e.preventDefault();
      step(e.key === 'ArrowRight' ? 1 : -1);
    } else if (e.key === '/' && search) {
      e.preventDefault();
      search.focus();
    }
  });

  addEventListener('hashchange', () => {
    const id = location.hash.startsWith('#book-') ? location.hash.slice(6) : '';
    if (id && cards.has(id)) open(id);
    else if (state.open) show('');
  });

  mobile.addEventListener('change', () => show(state.open));

  // ------------------------------------------------------------ tooltip
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  if (tip) {
    root.addEventListener('pointermove', (e) => {
      const spine = (e.target as HTMLElement).closest<HTMLElement>('.spine');
      if (!spine || !finePointer.matches) {
        tip.style.display = 'none';
        return;
      }
      tip.textContent = `${spine.dataset.tip ?? ''} · ${spine.dataset.id === state.open ? 'put back' : 'pull'}`;
      tip.style.display = 'block';
      const w = tip.offsetWidth;
      const x = Math.min(innerWidth - w - 8, Math.max(8, e.clientX + 14));
      tip.style.transform = `translate(${x}px, ${Math.max(8, e.clientY - 30)}px)`;
    });
    root.addEventListener('pointerleave', () => (tip.style.display = 'none'));
    addEventListener('scroll', () => (tip.style.display = 'none'), {
      passive: true,
    });
  }

  // ------------------------------------------------------------ start
  apply();
  const first = location.hash.startsWith('#book-')
    ? location.hash.slice(6)
    : '';
  if (first && cards.has(first)) open(first);
  else show('');
  root.classList.add('ready');
}
