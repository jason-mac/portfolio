import { PROJECTS } from '../../../content/projects';
import { ProjectCard, Section } from './parts';

export default function ProjectsSection() {
  return (
    <Section sec="projects" place="Landmarks">
      {PROJECTS.map((p) => (
        <ProjectCard key={p.title} p={p} />
      ))}
      <p className="legend">
        The radio tower pulses like open sockets, the stacked tower pushes and
        pops call frames, and two light cycles race in the arena.
      </p>
    </Section>
  );
}
