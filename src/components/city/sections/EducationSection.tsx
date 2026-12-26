import { SCHOOLS } from '../../../content/education';
import { Row, Section, Tags } from './parts';

export default function EducationSection() {
  return (
    <Section sec="education" place="UBC Campus">
      {SCHOOLS.map((s) => (
        <article key={s.name} className="card">
          <Row title={s.name}>
            <span className="when">{s.when}</span>
          </Row>
          <p className="role">{s.role}</p>
          {s.stats && (
            <div className="stat">
              {s.stats.map(([value, caption]) => (
                <div key={caption}>
                  <b>{value}</b>
                  <span>{caption}</span>
                </div>
              ))}
            </div>
          )}
          {s.coursework && (
            <>
              <span className="glyph">Coursework</span>
              <Tags items={s.coursework} />
            </>
          )}
        </article>
      ))}
      <p className="legend">
        A pocket UBC: the Ladner Clock Tower, the fountain at Martha Piper
        Plaza, the old Main Library front of the Irving K. Barber Learning
        Centre, the Engineers' Cairn with its red E, and the MacLeod Building,
        home of Electrical &amp; Computer Engineering. The SRAM warehouses
        behind it blink as bits flip.
      </p>
    </Section>
  );
}
