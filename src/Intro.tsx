import { useEffect, useRef, useState } from 'react';

/** The first beats: colour, word, which foot. Two a second at most, so it never strobes. */
const STEPS = [
  { word: 'LEFT', bg: '#ff6a1e', ink: '#141416', side: -1 },
  { word: 'RIGHT', bg: '#b9ee1e', ink: '#141416', side: 1 },
  { word: 'LEFT', bg: '#ff8fc2', ink: '#141416', side: -1 },
  { word: 'RIGHT', bg: '#2f5bff', ink: '#fbf4e6', side: 1 },
];
const BEAT = 430;
const SEEN = 'offstep-seen';
const seen = () => {
  try {
    return sessionStorage.getItem(SEEN) === '1';
  } catch {
    return false;
  }
};

/**
 * The opening, and the loader. Somebody marches in time while the shoe loads,
 * then the last step lands late and knocks the brand crooked.
 */
export function Intro({ ready, onDone, onGone }: { ready: boolean; onDone: () => void; onGone: () => void }) {
  const [beat, setBeat] = useState(() => (seen() ? -1 : 0));
  const [phase, setPhase] = useState<'march' | 'off' | 'open' | 'gone'>('march');
  const skip = useRef(false);
  const live = useRef({ ready, onDone, onGone });
  live.current = { ready, onDone, onGone };

  useEffect(() => {
    if (phase !== 'march') return;
    const quick = beat < 0;
    const t = setTimeout(() => {
      // Keep marching until the shoe is here.
      if (live.current.ready && (quick || beat >= STEPS.length - 1 || skip.current)) setPhase('off');
      else setBeat((b) => (b < 0 ? b : b + 1));
    }, quick ? 120 : skip.current ? 60 : BEAT);
    return () => clearTimeout(t);
  }, [beat, phase, ready]);

  useEffect(() => {
    if (phase === 'march' || phase === 'gone') return;
    // The late step waits a beat and a half before it lands.
    const t = setTimeout(
      () => {
        if (phase === 'off') {
          live.current.onDone();
          try {
            sessionStorage.setItem(SEEN, '1');
          } catch {
            // It just plays in full next time.
          }
          setPhase('open');
        } else {
          setPhase('gone');
          live.current.onGone();
        }
      },
      phase === 'off' ? (skip.current ? 500 : 1350) : 850,
    );
    return () => clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    const f = () => void (skip.current = true);
    const events = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const;
    events.forEach((e) => addEventListener(e, f, { passive: true }));
    return () => events.forEach((e) => removeEventListener(e, f));
  }, []);

  const s = STEPS[Math.max(0, beat) % STEPS.length];
  const print = Math.floor(Math.max(0, beat) / 2);
  return (
    <div className={`loader intro ${phase} ${phase === 'open' || phase === 'gone' ? 'gone' : ''}`} role="status" aria-label={phase === 'gone' ? undefined : 'Loading'} aria-hidden={phase === 'gone'}>
      {phase === 'march' && beat >= 0 && (
        <div className="march" key={beat} style={{ background: s.bg, color: s.ink }} aria-hidden="true">
          <i className="foot" style={{ left: s.side < 0 ? '26%' : '74%', '--flip': s.side } as React.CSSProperties} />
          <b style={{ [s.side < 0 ? 'right' : 'left']: '4vw' }} className={s.side < 0 ? 'from-right' : 'from-left'}>
            {s.word}
          </b>
          {print > 0 && <span className="count">{print * 2 + (s.side > 0 ? 2 : 1)}</span>}
        </div>
      )}
      {phase !== 'march' && phase !== 'gone' && (
        // Two halves of one poster, cut along the brand's slash.
        <>
          {['top', 'bottom'].map((half) => (
            <div className={`slab ${half}`} key={half} aria-hidden="true">
              <div className="crash">
                <b>OFF</b>
                <b>STEP</b>
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
