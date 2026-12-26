// Building blocks shared by the panel sections.
import type { ReactNode } from 'react';
import { districtByKey, type DistrictKey } from '../../../city/config';
import type { Project } from '../../../content/projects';

/** A district's section: the kicker ("District 0N · place"), its name as the title, then the content. */
export function Section({
  sec,
  place,
  children,
}: {
  sec: DistrictKey;
  place: string;
  children: ReactNode;
}) {
  const d = districtByKey(sec)!;
  return (
    <section data-sec={sec} id={`sec-${sec}`}>
      <p className="kicker">{`District 0${d.idx} · ${place}`}</p>
      <h2>{d.name}</h2>
      {children}
    </section>
  );
}

/** A card's title row: the title, then a date or a link on the right. */
export function Row({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="row">
      <h3>{title}</h3>
      {children}
    </div>
  );
}

export function Tags({ items }: { items: string[] }) {
  return (
    <div className="tags">
      {items.map((t) => (
        <span key={t}>{t}</span>
      ))}
    </div>
  );
}

/** A project card. Its id, if any, is what a sublabel in the 3D district scrolls to. */
export function ProjectCard({ p }: { p: Project }) {
  return (
    <article className="card" id={p.id}>
      <span className="glyph">{`◆ ${p.landmark}`}</span>
      <Row title={p.title}>
        <a href={p.repo} target="_blank" rel="noopener">
          github ↗
        </a>
      </Row>
      <p className="role" style={{ marginTop: 6 }}>
        {p.blurb}
      </p>
      <Tags items={p.tags} />
    </article>
  );
}
