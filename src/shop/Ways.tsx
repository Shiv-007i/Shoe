import { ColorwayId, ModelId, modelOf } from '../models';

interface Props {
  name: string;
  model: ModelId;
  way: ColorwayId;
  onPick: (way: ColorwayId, chip: HTMLElement) => void;
  large?: boolean;
}
/** Colorway chips. Real radio buttons, so arrow keys work. */
export const Ways = ({ name, model, way, onPick, large }: Props) => (
  <fieldset className={`ways ${large ? 'large' : ''}`}>
    <legend className="sr">Colorway</legend>
    {modelOf(model).ways.map((w) => (
      <label key={w.id} title={w.name}>
        <input type="radio" name={name} checked={way === w.id} onChange={(e) => onPick(w.id, e.currentTarget.parentElement!)} />
        <span className="chip" style={{ background: w.chip[0] }}>
          <i style={{ background: w.chip[1] }} />
        </span>
        <span className="sr">{`${w.name}, ${w.look}`}</span>
      </label>
    ))}
  </fieldset>
);
