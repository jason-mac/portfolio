import { Fragment } from 'react';
import { RESUME } from '../../../content/profile';
import { SKILLS } from '../../../content/skills';
import { Section } from './parts';

export default function AboutSection() {
  return (
    <Section sec="about" place="Home Block">
      <p>
        I'm Jason, a 3rd-year Computer Engineering student at UBC in Vancouver.
        I like the layers under the model: distributed systems, compilers,
        kernels and deep-learning architectures.
      </p>
      <p>
        Away from the keyboard you'll find me at the gym, on a basketball court,
        or playing MapleStory and Clash of Clans.
      </p>
      <dl className="skills card">
        {SKILLS.map(({ group, items }) => (
          <Fragment key={group}>
            <dt>{group}</dt>
            <dd className="tags">
              {items.map((t) => (
                <span key={t}>{t}</span>
              ))}
            </dd>
          </Fragment>
        ))}
      </dl>
      <p>
        <a href={RESUME} target="_blank" rel="noopener">
          Read the full resume (PDF) ↗
        </a>
      </p>
    </Section>
  );
}
