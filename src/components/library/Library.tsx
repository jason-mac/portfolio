import type { Book, Shelf } from '../../content/books';
import Controls from './Controls';
import CoverGrid from './CoverGrid';
import { BookCard, IndexCard } from './Readout';
import Stacks from './Stacks';
import { buildViews, compact, type CoverMap } from './lib';

interface Props {
  books: Book[];
  shelves: Shelf[];
  covers: CoverMap;
  showCourses: boolean;
  /** Where "back to the city" goes. */
  cityHref?: string;
}

/** The /library page body. Astro renders it to static HTML; no React ships. */
export default function Library({
  books,
  shelves,
  covers,
  showCourses,
  cityHref = '/',
}: Props) {
  const { views, shelves: shown } = buildViews(books, shelves, covers, {
    showCourses,
  });
  const pages = views.reduce((n, v) => n + (v.book.pages ?? 0), 0);
  return (
    <div className="lib" data-lib>
      <header className="top">
        <a className="brand" href="/">
          JASON MAC<small>the stacks · 02:00 am</small>
        </a>
        <a className="tbtn" href={cityHref}>
          ← <span className="long">back to the </span>city
        </a>
      </header>

      <main className="wrap">
        <section className="hero">
          <div>
            <p className="kicker">District 07 · The Stacks</p>
            <h1>Library</h1>
            <p className="lede">
              Textbooks from class and books from after hours, racked like
              memory. Pull a spine to read its card.
            </p>
          </div>
          <div className="stat">
            <div>
              <b>{views.length}</b>
              <span>books</span>
            </div>
            <div>
              <b>{pages ? compact(pages) : '-'}</b>
              <span>pages</span>
            </div>
            <div>
              <b>{shown.length}</b>
              <span>shelves</span>
            </div>
          </div>
        </section>

        {views.length === 0 ? (
          <p className="empty">The shelves are empty for now.</p>
        ) : (
          <>
            <Controls shelves={shown} views={views} showCourses={showCourses} />
            <div className="stage">
              <div className="left">
                <Stacks shelves={shown} views={views} />
                <CoverGrid views={views} />
                <p className="empty" id="nomatch" hidden>
                  Nothing on the shelves matches that. Try another word.
                </p>
              </div>
              <aside className="readouts frame" aria-label="Book card">
                <IndexCard views={views} />
                {views.map((v) => (
                  <BookCard key={v.book.id} v={v} showCourses={showCourses} />
                ))}
              </aside>
            </div>
          </>
        )}
      </main>

      <footer className="foot">
        <a href={cityHref}>← silicon city</a>
        <span>·</span>
        <a href="/classic">classic site</a>
      </footer>
      <div className="scrim" aria-hidden="true" />
      <div id="tip" aria-hidden="true" />
    </div>
  );
}
