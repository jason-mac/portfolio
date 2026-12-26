import AboutSection from './sections/AboutSection';
import CompilersSection from './sections/CompilersSection';
import ContactSection from './sections/ContactSection';
import EducationSection from './sections/EducationSection';
import HomeSection from './sections/HomeSection';
import ProjectsSection from './sections/ProjectsSection';
import WorkSection from './sections/WorkSection';

/** The side panel: one section per district (the app shows the open one), with prev and next at the bottom. */
export default function Panel() {
  return (
    <aside id="panel" aria-label="Section content">
      <div className="phead">
        <span id="pcoord" className="coord">
          district
        </span>
        <button
          className="close"
          id="closeBtn"
          aria-label="Back to the city overview"
          title="Back to city (Esc)"
        >
          ✕
        </button>
      </div>
      <div className="pscroll" id="pscroll">
        <HomeSection />
        <WorkSection />
        <ProjectsSection />
        <CompilersSection />
        <EducationSection />
        <AboutSection />
        <ContactSection />
      </div>
      <div className="pnav">
        <button id="prevBtn">← prev</button>
        <button id="nextBtn">next →</button>
      </div>
    </aside>
  );
}
