import { EMAIL, GITHUB, LINKEDIN, NAME, RESUME } from '../../content/profile';

/** The card on the overview: who this is, how the city works, and quick links. */
export default function HomeCard() {
  return (
    <div id="home" className="hide">
      <h1>{NAME}</h1>
      <p>
        Computer Engineering at UBC. Software engineer intern on AI inference at
        Tenstorrent. Into distributed systems, compilers, kernels and
        deep-learning architectures.
      </p>
      <p>
        This is a sleeping AI chip at 2am. The cores are buildings and the
        network-on-chip is the streets. Each district is a section, so click one
        to fly there.
      </p>
      <div className="hint">
        drag to orbit · scroll to zoom · click a light trail to ride it, then
        steer with the arrow keys
      </div>
      <div className="quick">
        <a href={`mailto:${EMAIL}`}>email</a>
        <a href={GITHUB} target="_blank" rel="noopener">
          github
        </a>
        <a href={LINKEDIN} target="_blank" rel="noopener">
          linkedin
        </a>
        <a href={RESUME} target="_blank" rel="noopener">
          resume.pdf
        </a>
        <a href="/library">library</a>
        <a href="/classic">classic site</a>
      </div>
    </div>
  );
}
