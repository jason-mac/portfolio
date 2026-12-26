import { coverTitleSize, cssVars, pad2, type BookView } from './lib';

interface Props {
  v: BookView;
  /** Eager-load covers that are visible on first paint. */
  eager?: boolean;
}

/** A cover image from public/books, or a generated pixel cover when there is none. */
export default function BookCover({ v, eager = false }: Props) {
  const { book } = v;
  const label = `Cover of ${book.title}`;
  if (v.cover) {
    return (
      <div className="cover">
        <img
          src={v.cover.src}
          width={v.cover.width}
          height={v.cover.height}
          alt={label}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
        />
      </div>
    );
  }
  return (
    <div className="cover" role="img" aria-label={label}>
      <div
        className="gcover"
        style={cssVars({
          '--bg': v.bg,
          '--fg': v.fg,
          '--ts': `${coverTitleSize(book.title)}cqi`,
        })}
        aria-hidden="true"
      >
        <span className="gc-code">
          lib · {pad2(v.shelfNo)}.{pad2(v.slot)}
        </span>
        <span className="gc-title">{book.title}</span>
        <span className="gc-rule" />
        <span className="gc-by">{v.byline}</span>
        <span className="gc-foot">
          <span>{v.shelf.name}</span>
          <span className="gc-die" />
        </span>
      </div>
    </div>
  );
}
