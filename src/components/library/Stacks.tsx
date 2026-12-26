import type { Shelf } from '../../content/books';
import Spine from './Spine';
import { dataFor, pad2, type BookView } from './lib';

interface Props {
  shelves: Shelf[];
  views: BookView[];
}

/** The bookcase: one labelled shelf per category, spines standing on planks. */
export default function Stacks({ shelves, views }: Props) {
  return (
    <section id="stacks" className="stacks frame" aria-label="Bookshelf">
      {shelves.map((shelf, i) => {
        const books = views.filter((v) => v.shelf === shelf);
        return (
          <section
            className="shelf"
            key={shelf.key || 'unshelved'}
            data-shelf={shelf.key}
            aria-labelledby={`shelf-${i + 1}`}
          >
            <h2 className="shelf-head" id={`shelf-${i + 1}`}>
              <span className="num">{pad2(i + 1)}</span>
              {shelf.name}
              <small>
                {shelf.sub} · {books.length}{' '}
                {books.length === 1 ? 'book' : 'books'}
              </small>
            </h2>
            <ul className="rack">
              {books.map((v) => (
                <li className="slot" key={v.book.id} {...dataFor(v)}>
                  <Spine v={v} />
                </li>
              ))}
              <li className="bookend" aria-hidden="true" />
            </ul>
          </section>
        );
      })}
    </section>
  );
}
