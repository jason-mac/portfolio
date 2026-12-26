import type { ReactNode } from 'react';
import BookCover from './BookCover';
import { pad2, type BookView } from './lib';

interface CardProps {
  v: BookView;
  showCourses: boolean;
}

function Pips({ n }: { n: number }) {
  return (
    <b className="pips" role="img" aria-label={`${n} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <i key={i} className={i <= n ? 'on' : undefined} />
      ))}
    </b>
  );
}

/** The card you get when you pull a book off the shelf. */
export function BookCard({ v, showCourses }: CardProps) {
  const { book } = v;
  const courses = showCourses ? (book.courses ?? []) : [];
  const stats: [ReactNode, string][] = [];
  if (book.reading) stats.push([<b key="r">now</b>, 'reading']);
  else if (book.year) stats.push([<b key="y">{book.year}</b>, 'finished']);
  if (book.pages) stats.push([<b key="p">{book.pages}</b>, 'pages']);
  if (book.rating) stats.push([<Pips key="s" n={book.rating} />, 'rating']);
  return (
    <article
      className="readout"
      id={`book-${book.id}`}
      data-id={book.id}
      aria-labelledby={`title-${book.id}`}
    >
      <div className="phead">
        <span className="coord">
          shelf {pad2(v.shelfNo)} · slot {pad2(v.slot)}
        </span>
        <a className="close" href="#stacks" aria-label="Put the book back">
          ✕
        </a>
      </div>
      <div className="rscroll">
        <BookCover v={v} />
        <p className="kicker">
          {v.shelf.name}
          {book.reading ? ' · on the desk' : book.year ? ` · ${book.year}` : ''}
        </p>
        <h2 id={`title-${book.id}`} tabIndex={-1}>
          {book.title}
        </h2>
        <p className="by">
          {v.byline}
          {book.edition ? ` · ${book.edition}` : ''}
        </p>
        {stats.length > 0 && (
          <div className="stat">
            {stats.map(([value, label]) => (
              <div key={label}>
                {value}
                <span>{label}</span>
              </div>
            ))}
          </div>
        )}
        {book.note && <p className="legend">{book.note}</p>}
        {courses.length > 0 && (
          <>
            <span className="glyph">read for</span>
            <div className="tags">
              {courses.map((c) => (
                <span key={c}>{c}</span>
              ))}
            </div>
          </>
        )}
      </div>
      <nav className="pnav" aria-label="Neighbouring books">
        <a href={`#book-${v.prevId}`} data-step="-1">
          ← prev
        </a>
        <a href={`#book-${v.nextId}`} data-step="1">
          next →
        </a>
      </nav>
    </article>
  );
}

interface IndexProps {
  views: BookView[];
}

/** What the readout shows before you pick a book. */
export function IndexCard({ views }: IndexProps) {
  const reading = views.filter((v) => v.book.reading);
  const latest = views
    .filter((v) => !v.book.reading && v.book.year)
    .sort(
      (a, b) => (b.book.year ?? 0) - (a.book.year ?? 0) || a.order - b.order
    )
    .slice(0, 3);
  // with no years to sort by, show the longest reads instead
  const heaviest = latest.length
    ? []
    : views
        .filter((v) => !v.book.reading && v.book.pages)
        .sort((a, b) => (b.book.pages ?? 0) - (a.book.pages ?? 0))
        .slice(0, 3);
  const row = (v: BookView, tag: string) => (
    <a key={v.book.id} href={`#book-${v.book.id}`} data-id={v.book.id}>
      <b>{tag}</b>
      <span>{v.book.title}</span>
      <i>→</i>
    </a>
  );
  return (
    <article
      className="readout readout-index"
      data-id=""
      aria-labelledby="title-index"
    >
      <div className="phead">
        <span className="coord">readout · {views.length} books</span>
      </div>
      <div className="rscroll">
        <p className="kicker">nothing pulled yet</p>
        <h2 id="title-index">Pick a book</h2>
        <p>
          Pull a spine off the shelf to read its card. The arrow keys flip
          through the shelf and esc puts the book back.
        </p>
        <p className="legend">
          Thick spines are long books.
          {reading.length > 0 && ' A teal light means I am still reading it.'}
        </p>
        {reading.length > 0 && (
          <>
            <span className="glyph">on the desk</span>
            <div className="links">{reading.map((v) => row(v, 'now'))}</div>
          </>
        )}
        {latest.length > 0 && (
          <>
            <span className="glyph">latest</span>
            <div className="links">
              {latest.map((v) => row(v, String(v.book.year)))}
            </div>
          </>
        )}
        {heaviest.length > 0 && (
          <>
            <span className="glyph">heaviest</span>
            <div className="links">
              {heaviest.map((v) => row(v, `${v.book.pages}p`))}
            </div>
          </>
        )}
      </div>
    </article>
  );
}
