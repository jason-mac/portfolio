/** The title card over the intro; the app runs the boot text and fades it out. */
export default function Intro() {
  return (
    <div id="intro">
      <div className="t">
        <h1>SILICON CITY</h1>
        <p>jason mac · an ai chip, asleep</p>
        <div className="boot" id="boot">
          powering on the die…
        </div>
      </div>
    </div>
  );
}
