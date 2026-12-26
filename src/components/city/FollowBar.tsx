/** Steering pad buttons: data-steer is quarter turns to the right of where the view faces. */
const PAD: [number, string, string][] = [
  [3, '←', 'turn left'],
  [0, '↑', 'go straight'],
  [1, '→', 'turn right'],
  [2, '↓', 'turn around'],
];

/** Shown while riding a packet: its id, the route or game status, the steering pad, pause and stop. */
export default function FollowBar() {
  return (
    <div id="follow" role="status">
      <span>
        riding packet <b id="fid">0x00</b>
      </span>
      <span id="froute">—</span>
      <span id="ftime" aria-hidden="true"></span>
      <span className="fpad" aria-label="steer">
        {PAD.map(([q, arrow, label]) => (
          <button key={q} type="button" data-steer={q} aria-label={label}>
            {arrow}
          </button>
        ))}
      </span>
      <button type="button" id="fpause">
        pause (space)
      </button>
      <button id="fstop">stop (esc)</button>
    </div>
  );
}
