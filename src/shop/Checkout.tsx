import { FormEvent, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { film } from '../clock';
import { modelOf, wayOf } from '../models';
import { PACK } from '../stage/story';
import { count, keyOf, nameOf, set, total, useStore } from '../store';
import { Panel } from './Panel';
import { Sticker } from './Sticker';
import { rupees } from './money';
import { usePacking } from './usePacking';

const FIELDS = [
  { id: 'name', label: 'Name', auto: 'name', bad: 'Who is it for?', ok: (v: string) => v.trim().length > 1 },
  { id: 'street', label: 'Address', auto: 'street-address', bad: 'Where should it go?', ok: (v: string) => v.trim().length > 4 },
  { id: 'city', label: 'City', auto: 'address-level2', bad: 'Which city?', ok: (v: string) => v.trim().length > 1 },
  { id: 'pin', label: 'PIN code', auto: 'postal-code', bad: 'A PIN code has 6 digits.', ok: (v: string) => /^[1-9]\d{5}$/.test(v.replace(/\s/g, '')) },
] as const;

const CAPTIONS = [
  { t: 0, text: 'In you go.' },
  { t: PACK.fold - 0.05, text: 'Tucked in.' },
  { t: PACK.lid, text: 'Lid on.' },
  { t: PACK.tape - 0.05, text: 'Taped.' },
];

function Step({ done, title, note, children }: { done: boolean; title: string; note: string; children?: ReactNode }) {
  return (
    <li className={done ? 'done' : ''}>
      <svg className="tick" viewBox="0 0 40 40" aria-hidden="true">
        <path className="square" d="M6 7 33 6 34 33 7 34Z" />
        <path className="check" pathLength={1} d="M10 20C14 24 16 27 18 31 22 20 28 11 37 3" />
      </svg>
      <div>
        <h3>{title} <span className="sr">{done ? '(done)' : '(to do)'}</span></h3>
        <p className="hand">{note}</p>
        {children}
      </div>
    </li>
  );
}

function Kick() {
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle');
  const [n, setN] = useState(0);
  if (!film.stage) return null;
  const kick = async () => {
    if (state === 'loading') return;
    setState((s) => (s === 'ready' ? s : 'loading'));
    try {
      const { kickBox } = await import('../stage/kick');
      await kickBox(film.stage!);
      setState('ready');
      setN((k) => k + 1);
    } catch (e) {
      console.warn(e);
      setState('failed');
    }
  };
  const says = ['Kick the box', 'Again', 'Harder', 'It did nothing to you', 'Fine. Again'];
  return (
    <button className="button" onClick={kick} disabled={state === 'failed'}>
      {state === 'failed' ? 'The box refuses' : state === 'loading' ? 'Lacing up' : says[Math.min(n, says.length - 1)]}
    </button>
  );
}

/** A checklist, then the box gets packed, then an honest stop where a payment would begin. */
export function Checkout() {
  const { panel, order } = useStore();
  const [sure, setSure] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [tried, setTried] = useState(false);
  const [phase, setPhase] = useState<'form' | 'pack' | 'end'>('form');
  const endRef = useRef<HTMLHeadingElement>(null);
  const open = panel === 'checkout';
  const lines = order ?? [];
  const finish = useCallback(() => setPhase('end'), []);
  const s = usePacking(open && phase !== 'form', lines[0], finish);
  useEffect(() => {
    if (!open) return;
    setPhase('form');
    setTried(false);
    setSure(false);
  }, [open]);
  useEffect(() => {
    if (phase === 'end') endRef.current?.focus({ preventScroll: true });
  }, [phase]);

  const wrong = FIELDS.filter((f) => !f.ok(form[f.id] ?? ''));
  const left = (sure ? 0 : 1) + (wrong.length ? 1 : 0);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!sure) document.getElementById('sure')?.focus();
    else if (wrong.length) document.getElementById(`c-${wrong[0].id}`)?.focus();
    else setPhase('pack');
  };
  const pairs = count(lines);
  const caption = s === null ? null : CAPTIONS.filter((c) => s >= c.t).at(-1);
  return (
    <Panel open={open} label="Checkout" className={`order ${phase === 'form' ? '' : `packed ${phase}`}`}>
      {phase === 'pack' && (
        <div className="pack-words" style={{ color: lines[0] && wayOf(lines[0].model, lines[0].way).type }}>
          <p className="sr" role="status">Packing your order</p>
          {caption && <b key={caption.text} aria-hidden="true">{caption.text}</b>}
          <button className="text-button" onClick={finish}>Skip</button>
        </div>
      )}
      {phase === 'end' && (
        <div className="soon">
          {!film.stage && <img src="./stills/box.webp" alt="" />}
          <div className="slip">
            <p className="to"><small>To</small>{form.name}<br />{form.street}<br />{form.city} {form.pin}</p>
            {lines.map((l) => (
              <p key={keyOf(l)}><span>{l.qty} × {nameOf(l)}</span><b>{rupees(total([l]))}</b></p>
            ))}
            <p><span>{pairs === 1 ? 'One pair, packed' : `${pairs} pairs, packed`}</span><b>{rupees(total(lines))}</b></p>
            <span className="stamp" aria-hidden="true">Coming soon</span>
          </div>
          <h2 ref={endRef} tabIndex={-1}>Payments are coming soon.</h2>
          <p>It’s packed, taped and going nowhere. This is where the money part goes, and we haven’t built it. Nothing was charged and nothing was sent.</p>
          <div className="buttons">
            <button className="button hot" onClick={() => set({ panel: null })}>Keep looking</button>
            <Kick />
          </div>
          <button className="text-button" onClick={() => setPhase('form')}>Change something</button>
        </div>
      )}
      {phase === 'form' && (
        <form onSubmit={submit} noValidate>
          <h2>Before you go</h2>
          <ol className="checklist">
            <Step done={lines.length > 0} title={lines.length > 1 ? 'The shoes' : 'The shoe'} note={lines.length > 1 ? 'good taste, several times' : 'good taste'}>
              {lines.map((l) => (
                <p className="line" key={keyOf(l)}>
                  <span className="thumb" style={{ background: wayOf(l.model, l.way).world }}><Sticker model={l.model} way={l.way} /></span>
                  <span>{l.qty} × {modelOf(l.model).code} {wayOf(l.model, l.way).name}, UK {l.size}</span>
                  <b>{rupees(total([l]))}</b>
                </p>
              ))}
            </Step>
            <Step done={sure} title="The size" note="the one everybody gets wrong">
              <label className="tick-row">
                <input id="sure" type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} aria-describedby="sure-ask" />
                Yes, UK {[...new Set(lines.map((l) => l.size))].join(' and ')} is right
              </label>
              <p id="sure-ask" className="ask" role="alert">{tried && !sure ? 'Tick this so we know you checked.' : ''}</p>
            </Step>
            <Step done={wrong.length === 0} title="The door" note="where the box lands">
              <div className="fields">
                {FIELDS.map((f) => {
                  const bad = tried && !f.ok(form[f.id] ?? '');
                  return (
                    <label key={f.id} className={`f-${f.id}`}>
                      {f.label}
                      <input
                        id={`c-${f.id}`}
                        autoComplete={f.auto}
                        inputMode={f.id === 'pin' ? 'numeric' : undefined}
                        maxLength={f.id === 'pin' ? 7 : 120}
                        value={form[f.id] ?? ''}
                        aria-invalid={bad}
                        aria-describedby={`c-${f.id}-ask`}
                        onChange={(e) => setForm({ ...form, [f.id]: e.target.value })}
                      />
                      <span id={`c-${f.id}-ask`} className="ask">{bad ? f.bad : ''}</span>
                    </label>
                  );
                })}
              </div>
              <p className="small">Stays on this page. It is never saved or sent.</p>
            </Step>
            <Step done={false} title="The money" note="we never ask for a card" />
          </ol>
          <div className="pay">
            <p className="sum"><span>Total</span><b>{rupees(total(lines))}</b></p>
            <button className="button hot wide">Buy now</button>
            <p className="small" aria-live="polite">{left ? `${left} ${left === 1 ? 'thing' : 'things'} left to tick` : 'All ticked. We’ll pack it.'}</p>
          </div>
        </form>
      )}
    </Panel>
  );
}
