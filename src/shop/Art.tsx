import type { ModelId } from '../models';

/** Flat scenery, one place per shoe. Only transforms move, so it stays light. */
const K = '#141416';
const W = '#fbf4e6';
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const star = (n: number, r0: number, r1: number) =>
  range(n * 2).map((i) => {
    const a = (i / (n * 2)) * Math.PI * 2;
    const r = i % 2 ? r0 : r1;
    return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
  }).join(' ');

/** A running track under a turning sun. */
const Track = ({ a, b }: { a: string; b: string }) => (
  <>
    <g transform="translate(1080 430)">
      <polygon className="turn-slow" points={star(18, 330, 900)} fill={b} opacity=".55" />
      <circle r="318" fill={a} />
    </g>
    <path d="M-50 690 1650 600 1650 950 -50 950Z" fill={K} />
    {range(3).map((i) => (
      <g key={i} transform={`translate(0 ${728 + i * 62}) rotate(-3)`}>
        <g className="run-left" style={{ animationDuration: `${1.5 - i * 0.3}s` }}>
          {range(12).map((j) => <rect key={j} x={j * 200} width="116" height={9 + i * 4} fill={i === 1 ? a : W} />)}
        </g>
      </g>
    ))}
    {range(5).map((i) => (
      <rect key={i} className="whoosh" x="0" y={190 + i * 84} width={260 + (i % 3) * 130} height="13" fill={K} style={{ animationDelay: `${-i * 0.31}s` }} />
    ))}
  </>
);

/** A skate ramp with a checkered edge, and sparks. */
const Ramp = ({ a, b }: { a: string; b: string }) => (
  <>
    <circle cx="420" cy="300" r="250" fill={a} />
    <g className="roll-left">
      {range(24).map((i) => <path key={i} d={`M${i * 100} 0h50v50h-50z M${i * 100 + 50} 50h50v50h-50z`} fill={b} />)}
    </g>
    <path d="M1650 170C1580 560 1290 742 760 742L-50 742-50 950 1650 950Z" fill={K} />
    <path d="M1650 230C1580 610 1290 790 760 790L-50 790" fill="none" stroke={W} strokeWidth="10" strokeDasharray="60 34" />
    <circle cx="1600" cy="176" r="24" fill={W} />
    {[[1180, 250], [1400, 420], [930, 180], [620, 610]].map(([x, y], i) => (
      <g key={i} transform={`translate(${x} ${y})`}>
        <polygon className="spark" points={star(5, 16, 46)} fill={i % 2 ? W : a} style={{ animationDelay: `${i * 0.37}s` }} />
      </g>
    ))}
  </>
);

/** A street that jumps every time the shoe lands. */
const Street = ({ a, b }: { a: string; b: string }) => (
  <>
    <g transform="translate(1000 700)">
      <polygon points={star(14, 330, 720)} fill={a} className="thud" />
    </g>
    {[[-20, 330], [150, 480], [300, 260], [470, 410], [1120, 300], [1290, 520], [1450, 360]].map(([x, h], i) => (
      <g key={x} className="jump" style={{ animationDelay: `${(i % 4) * 0.045}s` }}>
        <rect x={x} y={770 - h} width="165" height={h + 60} fill={i % 2 ? K : b} />
        {range(Math.floor(h / 78)).map((r) => range(3).map((c) => (
          <rect key={`${r}${c}`} x={x + 22 + c * 46} y={770 - h + 28 + r * 72} width="28" height="38" fill={(r * 3 + c + i) % 4 ? (i % 2 ? b : K) : W} />
        )))}
      </g>
    ))}
    <path d="M-50 768H1650V950H-50Z" fill={K} />
    <path className="thud-line" d="M640 800 780 768 860 812 960 768 1080 822 1200 768 1330 806" fill="none" stroke={W} strokeWidth="9" strokeLinejoin="round" />
  </>
);

const wave = (y: number, h: number) => `M-400 ${y}${range(12).map((i) => `q100 ${i % 2 ? h : -h} 200 0`).join('')}V950H-400Z`;
/** Puddles and rain. */
const Water = ({ a, b }: { a: string; b: string }) => (
  <>
    <circle cx="1230" cy="250" r="170" fill={b} />
    {range(9).map((i) => (
      <path key={i} className="drop" d={`M${90 + i * 175} -60q34 52 0 74q-34 -22 0 -74`} fill={i % 3 ? a : K} style={{ animationDelay: `${-((i * 0.53) % 1.7)}s` }} />
    ))}
    <path className="drift" d={wave(600, 78)} fill={b} />
    <path className="drift back" d={wave(690, 62)} fill={a} />
    <path className="drift quick" d={wave(785, 46)} fill={K} />
  </>
);

/** A pond with something in it, looking at your feet. */
const Swamp = ({ a, b }: { a: string; b: string }) => (
  <>
    <circle cx="1060" cy="400" r="290" fill={a} />
    {[[90, 300], [170, 200], [250, 330], [1420, 240], [1510, 330]].map(([x, y], i) => (
      <g key={x} className="sway" style={{ animationDelay: `${-i * 0.7}s` }}>
        <path d={`M${x} 760V${y}`} stroke={K} strokeWidth="12" />
        <rect x={x - 19} y={y - 20} width="38" height="130" rx="19" fill={K} />
      </g>
    ))}
    <path className="drift" d={wave(600, 26)} fill={b} />
    <g className="lurk">
      {[560, 690].map((x) => <g key={x}><circle cx={x} cy="668" r="54" fill={K} /><circle cx={x} cy="660" r="34" fill={W} /><path d={`M${x} 634v52`} stroke={K} strokeWidth="15" strokeLinecap="round" /></g>)}
    </g>
    <path className="drift back" d={wave(700, 24)} fill={K} />
    <path className="drift quick" d={wave(800, 18)} fill={W} />
  </>
);
const ridge = (y: number, h: number, n: number) => `M-400 950V${y}${range(n).map((i) => `l${1200 / n} ${-(h - (i % 3) * h * 0.22)}l${1200 / n} ${h - (i % 3) * h * 0.22}`).join('')}V950Z`;
/** Three ranges going past, and a flag on the last one. */
const Peaks = ({ a, b }: { a: string; b: string }) => (
  <>
    <circle cx="1180" cy="280" r="190" fill={a} />
    <path className="pass slow" d={ridge(640, 330, 6)} fill={b} />
    <path className="pass" d={ridge(760, 270, 8)} fill={W} />
    <path className="pass quick" d={ridge(850, 190, 12)} fill={K} />
    {[[380, 190], [470, 240], [300, 270]].map(([x, y], i) => <path key={i} className="puff" d="M0 0q22-22 44 0q22-22 44 0" fill="none" stroke={K} strokeWidth="8" transform={`translate(${x} ${y})`} />)}
  </>
);
/** The finish line, seen by the winner. */
const Finish = ({ a, b }: { a: string; b: string }) => (
  <>
    <g transform="translate(1010 520)"><g className="whirl">{range(10).map((i) => <path key={i} d="M0 0Q340 -240 1150 -120L1150 190Q360 -40 0 0Z" fill={b} transform={`rotate(${i * 36})`} />)}</g></g>
    <path d="M-50 780H1650V950H-50Z" fill={K} />
    <g className="roll-left">{range(26).map((i) => <path key={i} d={`M${i * 100} 780h50v36h-50z M${i * 100 + 50} 816h50v36h-50z`} fill={W} />)}</g>
    {[[300, 230], [1450, 210], [620, 160], [1290, 560]].map(([x, y], i) => <g key={i} transform={`translate(${x} ${y})`}><polygon className="spark" points={star(4, 12, 62)} fill={a} style={{ animationDelay: `${i * 0.31}s` }} /></g>)}
  </>
);
/** A beach where nobody is doing anything. */
const Beach = ({ a, b }: { a: string; b: string }) => (
  <>
    <circle className="doze" cx="1080" cy="420" r="260" fill={a} />
    <path d="M-50 600H1650V950H-50Z" fill={b} />
    <path className="drift" d={wave(640, 26)} fill={K} opacity=".25" />
    <path d="M-50 790Q500 700 1000 780T1650 760V950H-50Z" fill={W} />
    <path d="M210 800Q260 560 220 420" fill="none" stroke={K} strokeWidth="26" />
    <g className="sway">{[-150, -105, -60, -15, 25].map((d) => <path key={d} d="M220 420q110-58 210 26q-120-26-210-26Z" fill={K} transform={`rotate(${d} 220 420)`} />)}</g>
    {range(3).map((i) => <path key={i} className="zed" d="M0 0h54L4 62h56" fill="none" stroke={W} strokeWidth="13" strokeLinejoin="round" transform={`translate(${690 + i * 92} ${330 - i * 74}) scale(${1 - i * 0.2})`} style={{ animationDelay: `${i * 0.5}s` }} />)}
  </>
);

const PLACES = { shift: Track, skid: Ramp, stomp: Street, slip: Water, snap: Swamp, scout: Peaks, spike: Finish, siesta: Beach };
export function Art({ model, inks }: { model: ModelId; inks: [string, string] }) {
  const Place = PLACES[model];
  return (
    <svg className={`art art-${model}`} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <Place a={inks[0]} b={inks[1]} />
    </svg>
  );
}
