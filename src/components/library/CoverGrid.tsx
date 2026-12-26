import BookCover from './BookCover';
import { dataFor, type BookView } from './lib';

/** Every book face out. The browse script shows this instead of the shelves. */
export default function CoverGrid({ views }: { views: BookView[] }) {
  return (
    <section id="covers" className="covers frame" aria-label="Covers" hidden>
      <ul className="grid">
        {views.map((v) => (
          <li className="tile" key={v.book.id} {...dataFor(v)}>
            <a href={`#book-${v.book.id}`} data-id={v.book.id}>
              <BookCover v={v} />
              <span className="tile-title">{v.book.title}</span>
              <span className="tile-by">{v.byline}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
