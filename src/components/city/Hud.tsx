/** Bottom-right HUD: the clock, network load, decode rate, and the minimap of the die. The app fills in the numbers. */
export default function Hud() {
  return (
    <div id="hud">
      <div className="hudbox" id="hudbox">
        <div>
          <span id="clock">02:00 am</span> · <span className="amb">sim</span>
        </div>
        {/* one line on purpose: split, the space after "noc" becomes its own text node */}
        {/* prettier-ignore */}
        <div>noc <span className="bars"><i id="nocbar" style={{ width: '40%' }}></i></span> <b id="pkts">–</b> pkt/s</div>
        <div>
          decode <b id="toks">–</b> tok/s
        </div>
      </div>
      <canvas
        id="mini"
        width={132}
        height={132}
        title="Die floorplan: click a district"
      ></canvas>
    </div>
  );
}
