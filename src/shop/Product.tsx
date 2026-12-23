import { modelOf, wayOf } from '../models';
import { setWay, useStore } from '../store';
import { Buy } from './Buy';
import { Ways } from './Ways';
import { rupees } from './money';

export function Product() {
  const { model, ways } = useStore();
  const way = ways[model];
  const m = modelOf(model);
  const w = wayOf(model, way);
  return (
    <div className="product">
      <h2 tabIndex={-1}>{m.code}</h2>
      <p className="price">
        {rupees(m.price)} <span>{w.name}, {w.look.toLowerCase()}</span>
      </p>
      <p className="why">{m.pitch}</p>
      <Ways name="buy-way" model={model} way={way} onPick={(id) => setWay(model, id)} />
      <Buy id="buy" model={model} way={way} />
      <p className="small">A demo shop. You won’t be charged, and it never asks for a card.</p>
    </div>
  );
}
