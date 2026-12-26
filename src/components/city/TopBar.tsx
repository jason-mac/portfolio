import { ORDER, districtByKey } from '../../city/config';
import { RESUME } from '../../content/profile';

/** Brand, section nav (the digit on each button is its keyboard shortcut), resume link and text-mode toggle. */
export default function TopBar() {
  return (
    <header className="top">
      <a className="brand" href="?view=home" data-go="home">
        JASON MAC<small>silicon city · 02:00 am</small>
      </a>
      <nav id="nav" aria-label="Sections">
        {ORDER.map((key, i) => (
          <button key={key} data-go={key}>
            <span className="k">{i}</span>
            {districtByKey(key)?.name ?? 'Home'}
          </button>
        ))}
      </nav>
      <a className="tbtn rbtn" href={RESUME} target="_blank" rel="noopener">
        Resume · PDF
      </a>
      <button
        className="tbtn"
        id="plainBtn"
        title="Read everything as plain text"
      >
        Text mode
      </button>
    </header>
  );
}
