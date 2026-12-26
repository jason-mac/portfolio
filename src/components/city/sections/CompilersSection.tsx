import { COMPILER_PROJECTS } from '../../../content/projects';
import { ProjectCard, Section } from './parts';

export default function CompilersSection() {
  return (
    <Section sec="compilers" place="The Compiler Works">
      {COMPILER_PROJECTS.map((p) => (
        <ProjectCard key={p.title} p={p} />
      ))}
      <p className="legend">
        Source rides the conveyor: the lexer cuts characters into tokens, the
        parser grows an AST (watch the visitor walk it node by node), and the
        lowering tower takes it from AST to IR to optimized assembly.
      </p>
    </Section>
  );
}
