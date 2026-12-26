import { cssVars, type BookView } from './lib';

/** One book standing on a shelf. It links to its card, so it works without JS. */
export default function Spine({ v }: { v: BookView }) {
  const { book } = v;
  return (
    <a
      className="spine"
      href={`#book-${book.id}`}
      data-id={book.id}
      data-tip={book.title}
      aria-label={`${book.title}, ${v.byline}`}
      style={cssVars({
        '--w': v.w,
        '--h': v.h,
        '--bg': v.bg,
        '--fg': v.fg,
        '--f': `${v.spineFont}px`,
      })}
    >
      <span className="spine-title" aria-hidden="true">
        {v.spineLines.map((line, i) => (
          <span key={i}>{line}</span>
        ))}
      </span>
      <span className="spine-by" aria-hidden="true">
        {v.spineBy}
      </span>
      {book.reading && <span className="spine-led" />}
    </a>
  );
}
