import { GPA, NAME } from '../../../content/profile';

/** Only shown in text mode, as the page's intro. */
export default function HomeSection() {
  return (
    <section data-sec="home">
      <h2>{NAME}</h2>
      <p>{`3rd-year Computer Engineering student at UBC (Vancouver), on the Dean's List with a GPA of ${GPA}, graduating May 2028. Software Engineer Intern on AI inference at Tenstorrent, and incoming SDE intern at Amazon.`}</p>
    </section>
  );
}
