import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { set, total, useStore, wayName } from '../store';
import { Panel } from './Panel';
import { rupees } from './money';

const FIELDS = [
  { id: 'name', label: 'Name', auto: 'name', bad: 'Who is it for?', ok: (v: string) => v.trim().length > 1 },
  { id: 'street', label: 'Address', auto: 'street-address', bad: 'Where should it go?', ok: (v: string) => v.trim().length > 4 },
  { id: 'city', label: 'City', auto: 'address-level2', bad: 'Which city?', ok: (v: string) => v.trim().length > 1 },
  { id: 'pin', label: 'PIN code', auto: 'postal-code', bad: 'A PIN code has 6 digits.', ok: (v: string) => /^[1-9]\d{5}$/.test(v.replace(/\s/g, '')) },
] as const;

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

/** A checklist rather than a form with a card box at the end. It stops, honestly, where a payment would begin. */
export function Checkout() {
  const { panel, order } = useStore();
  const [sure, setSure] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [tried, setTried] = useState(false);
  const [end, setEnd] = useState(false);
  const endRef = useRef<HTMLHeadingElement>(null);
  const open = panel === 'checkout';
  useEffect(() => {
    if (open) {
      setEnd(false);
      setTried(false);
      setSure(false);
    }
  }, [open]);
  useEffect(() => endRef.current?.focus(), [end]);

  const lines = order ?? [];
  const wrong = FIELDS.filter((f) => !f.ok(form[f.id] ?? ''));
  const left = (sure ? 0 : 1) + (wrong.length ? 1 : 0);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!sure) document.getElementById('sure')?.focus();
    else if (wrong.length) document.getElementById(`c-${wrong[0].id}`)?.focus();
    else setEnd(true);
  };
  return (
    <Panel open={open} label="Checkout" className="order">
      {end ? (
        <div className="soon">
          <h2 ref={endRef} tabIndex={-1}>Payments are coming soon.</h2>
          <p>You did everything right. This is where the money part goes, and we haven’t built it. Nothing was charged and nothing was sent.</p>
          <div className="slip">
            <span className="stamp" aria-hidden="true">Coming soon</span>
            {lines.map((l) => (
              <p key={l.way + l.size}><span>{l.qty} × SHIFT-01 {wayName(l.way)}, UK {l.size}</span><b>{rupees(total([l]))}</b></p>
            ))}
            <p><span>To {form.name}, {form.city}</span><b>{rupees(total(lines))}</b></p>
          </div>
          <div className="buttons">
            <button className="button hot" onClick={() => set({ panel: null })}>Back to the shoe</button>
            <button className="button" onClick={() => setEnd(false)}>Change something</button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <h2>Before you go</h2>
          <ol className="checklist">
            <Step done={lines.length > 0} title="The shoe" note={lines.length > 1 ? 'good taste, several times' : 'good taste'}>
              {lines.map((l) => (
                <p className="line" key={l.way + l.size}>
                  <img src={`./stills/thumb-${l.way}.webp`} alt="" width="80" height="60" />
                  <span>{l.qty} × {wayName(l.way)}, UK {l.size}</span>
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
            <p className="small" aria-live="polite">{left ? `${left} ${left === 1 ? 'thing' : 'things'} left to tick` : 'All ticked. Go on.'}</p>
          </div>
        </form>
      )}
    </Panel>
  );
}
