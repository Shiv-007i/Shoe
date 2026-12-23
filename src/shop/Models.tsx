import { MODELS } from '../models';
import { set, useStore } from '../store';

/** Which of the four shoes stands on the stage. */
export function Models({ name }: { name: string }) {
  const { model } = useStore();
  return (
    <fieldset className="models">
      <legend className="sr">Shoe</legend>
      {MODELS.map((m) => (
        <label key={m.id}>
          <input type="radio" name={name} checked={model === m.id} onChange={() => set({ model: m.id, way: '01' })} />
          <span>{m.code}</span>
        </label>
      ))}
    </fieldset>
  );
}
