import { JOBS } from '../../../content/work';
import { Row, Section } from './parts';

export default function WorkSection() {
  return (
    <Section sec="work" place="Inference">
      {JOBS.map((job) => (
        <article
          key={job.id}
          className={job.soon ? 'card soon' : 'card'}
          id={job.id}
        >
          <Row title={job.company}>
            <span className="when">{job.when}</span>
          </Row>
          <p className="role">{job.role}</p>
          {job.bullets && (
            <ul>
              {job.bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          )}
          {job.summary && <p style={{ margin: 0 }}>{job.summary}</p>}
        </article>
      ))}
      <p className="legend">
        In this district, the 8 tall towers are prefill nodes and the 20 low
        blocks are decode nodes, the same shape as the Kimi K2.7 deployment. The
        light arcs between them are KV-cache handoffs. The crane marks the
        Amazon site.
      </p>
    </Section>
  );
}
