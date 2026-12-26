// The library at /library: every book on the shelves.
//
// PLACEHOLDERS: the six books below are well-known SAMPLE entries, only here
// to test the layout. Replace them with the real reading list.
//
// To add a book, append an entry to BOOKS. Only id, title, authors and shelf
// are required. Then run `node scripts/fetch-covers.mjs` to fetch its cover
// from Open Library by ISBN (books without a cover get a generated one).

export interface Shelf {
  /** Short key that books point at. */
  key: string;
  /** Shelf name, shown in pixel type. */
  name: string;
  /** Lowercase subtitle under the name. */
  sub: string;
}

export interface Book {
  /** Unique url-safe slug. Also the cover file name: public/books/<id>.jpg */
  id: string;
  title: string;
  /** Shorter title for the spine, for example 'DDIA'. */
  short?: string;
  authors: string[];
  /** Key of a shelf in SHELVES. */
  shelf: string;
  /** For example '4th ed.' */
  edition?: string;
  /** Year finished (or the year of the course that used it). */
  year?: number;
  /** Courses it was read for, for example 'UBC CPEN 211'. */
  courses?: string[];
  /** 1 to 5. */
  rating?: 1 | 2 | 3 | 4 | 5;
  /** One short line in your own words. */
  note?: string;
  /** Still reading it: the spine gets a teal light. */
  reading?: boolean;
  /** ISBN-10 or ISBN-13, used to fetch the cover. */
  isbn?: string;
  /** Page count. Sets the spine thickness. */
  pages?: number;
  /** Cover image path under public/, if not public/books/<id>.jpg */
  cover?: string;
  /** Spine colour override, for example '#c8102e'. */
  color?: string;
}

/** Show course codes on the cards. */
export const SHOW_COURSES = true;

/** Shelves, top to bottom. */
export const SHELVES: Shelf[] = [
  { key: 'systems', name: 'Systems', sub: 'under the hood' },
  { key: 'craft', name: 'Craft', sub: 'how to build things' },
  { key: 'fiction', name: 'Fiction', sub: 'off the clock' },
];

export const BOOKS: Book[] = [
  {
    id: 'sample-ddia',
    title: 'Designing Data-Intensive Applications',
    short: 'DDIA',
    authors: ['Martin Kleppmann'],
    shelf: 'systems',
    year: 2026,
    rating: 5,
    note: 'Sample note. Replication, partitioning and logs, all in one place.',
    isbn: '9781449373320',
    pages: 616,
  },
  {
    id: 'sample-csapp',
    title: "Computer Systems: A Programmer's Perspective",
    authors: ['Randal E. Bryant', "David R. O'Hallaron"],
    shelf: 'systems',
    edition: '3rd ed.',
    year: 2025,
    courses: ['SAMPLE 101'],
    rating: 4,
    isbn: '9780134092669',
    pages: 1120,
  },
  {
    id: 'sample-sicp',
    title: 'Structure and Interpretation of Computer Programs',
    short: 'SICP',
    authors: ['Harold Abelson', 'Gerald Jay Sussman'],
    shelf: 'craft',
    edition: '2nd ed.',
    year: 2024,
    rating: 4,
    isbn: '9780262510875',
    pages: 657,
  },
  {
    id: 'sample-pragmatic',
    title: 'The Pragmatic Programmer',
    authors: ['David Thomas', 'Andrew Hunt'],
    shelf: 'craft',
    year: 2026,
    reading: true,
    isbn: '9780135957059',
    pages: 352,
  },
  {
    id: 'sample-dune',
    title: 'Dune',
    authors: ['Frank Herbert'],
    shelf: 'fiction',
    year: 2023,
    rating: 5,
    note: 'Sample note. Spice, sand and a very long dinner scene.',
    isbn: '9780441172719',
    pages: 617,
  },
  {
    id: 'sample-hail-mary',
    title: 'Project Hail Mary',
    authors: ['Andy Weir'],
    shelf: 'fiction',
    year: 2025,
    rating: 4,
    isbn: '9780593135204',
    pages: 496,
  },
];
