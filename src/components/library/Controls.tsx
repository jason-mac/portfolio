import type { Shelf } from '../../content/books';
import type { BookView } from './lib';

interface Props {
  shelves: Shelf[];
  views: BookView[];
  showCourses: boolean;
}

/** Shelf filter, search, sort and view switches. Hidden until the browse script runs. */
export default function Controls({ shelves, views, showCourses }: Props) {
  const hasYears = views.some((v) => v.book.year);
  const hasRatings = views.some((v) => v.book.rating);
  return (
    <div className="controls" role="region" aria-label="Browse the library">
      <div className="chips" role="group" aria-label="Shelf">
        <button type="button" data-filter="all" aria-pressed="true">
          All<i>{views.length}</i>
        </button>
        {shelves.map((s) => (
          <button
            type="button"
            key={s.key}
            data-filter={s.key}
            aria-pressed="false"
          >
            {s.name}
            <i>{views.filter((v) => v.shelf === s).length}</i>
          </button>
        ))}
      </div>
      <div className="tools">
        <label className="grep">
          <span>grep</span>
          <input
            type="search"
            name="q"
            placeholder={
              showCourses ? 'title, author, course' : 'title, author'
            }
            autoComplete="off"
            spellCheck={false}
            aria-label="Search the library"
          />
        </label>
        <div className="toggles">
          <div className="seg" role="group" aria-label="Sort">
            <span className="seg-k" aria-hidden="true">
              sort
            </span>
            <button type="button" data-sort="shelf" aria-pressed="true">
              shelf
            </button>
            {hasYears && (
              <button type="button" data-sort="new" aria-pressed="false">
                newest
              </button>
            )}
            <button type="button" data-sort="title" aria-pressed="false">
              a-z
            </button>
            <button type="button" data-sort="author" aria-pressed="false">
              author
            </button>
            {hasRatings && (
              <button type="button" data-sort="rating" aria-pressed="false">
                rating
              </button>
            )}
          </div>
          <div className="seg" role="group" aria-label="View">
            <button type="button" data-view="spines" aria-pressed="true">
              spines
            </button>
            <button type="button" data-view="covers" aria-pressed="false">
              covers
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
