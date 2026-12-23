import { WAYS, set, useStore } from '../store';

/** Colorway chips. Real radio buttons, so arrow keys work. */
export function Ways({ name, large }: { name: string; large?: boolean }) {
  const { way } = useStore();
  return (
    <fieldset className={`ways ${large ? 'large' : ''}`}>
      <legend className="sr">Colorway</legend>
      {WAYS.map((w) => (
        <label key={w.id} title={w.name}>
          <input type="radio" name={name} checked={way === w.id} onChange={() => set({ way: w.id })} />
          <span className="chip" style={{ background: w.chip[0] }}>
            <i style={{ background: w.chip[1] }} />
          </span>
          <span className="sr">{`${w.name}, ${w.look}`}</span>
        </label>
      ))}
    </fieldset>
  );
}
