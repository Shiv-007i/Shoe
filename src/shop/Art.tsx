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

const PLACES = { shift: Track, skid: Ramp, stomp: Street, slip: Water };
export function Art({ model, inks }: { model: ModelId; inks: [string, string] }) {
  const Place = PLACES[model];
  return (
    <svg className={`art art-${model}`} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <Place a={inks[0]} b={inks[1]} />
    </svg>
  );
}
