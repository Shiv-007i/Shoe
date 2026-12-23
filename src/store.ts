import { useSyncExternalStore } from 'react';
import { ColorwayId, MODELS, ModelId, modelOf, wayOf } from './models';

export const SIZES = [6, 7, 8, 9, 10, 11];
export const MAX_QTY = 5;

export interface Line {
  model: ModelId;
  way: ColorwayId;
  size: number;
  qty: number;
}
interface State {
  /** The shoe on the stand in the 3D film. */
  model: ModelId;
  /** The colour each shoe is wearing, everywhere on the site. */
  ways: Record<ModelId, ColorwayId>;
  /** One size for every shoe: it is the same foot. */
  size: number | null;
  bag: Line[];
  /** What the checkout is for: the whole bag, or one pair bought straight away. */
  order: Line[] | null;
  panel: 'bag' | 'checkout' | 'sizes' | null;
}

const KEY = 'offstep-bag';
/** Saved bags are checked line by line: storage can be edited, or left over from an older version. */
function savedBag(): Line[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((l) => l && typeof l === 'object')
      .map((l) => ({ model: 'shift', ...l }) as Line) // bags from before there was a second shoe
      .filter(
        (l) =>
          MODELS.some((m) => m.id === l.model && m.ways.some((w) => w.id === l.way)) && SIZES.includes(l.size) && Number.isInteger(l.qty) && l.qty >= 1 && l.qty <= MAX_QTY,
      );
  } catch {
    return [];
  }
}

let state: State = { model: 'shift', ways: Object.fromEntries(MODELS.map((m) => [m.id, '01'])) as State['ways'], size: null, bag: savedBag(), order: null, panel: null };
const subs = new Set<() => void>();
export const get = () => state;
export function set(next: Partial<State>) {
  state = { ...state, ...next };
  if (next.bag)
    try {
      localStorage.setItem(KEY, JSON.stringify(next.bag));
    } catch {
      // Private windows can refuse storage. The bag still works until the tab closes.
    }
  subs.forEach((f) => f());
}
export const subscribe = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
// Another tab changed the bag: show the same one here, so neither tab overwrites the other.
addEventListener('storage', (e) => {
  if (e.key !== KEY && e.key !== null) return;
  state = { ...state, bag: savedBag() };
  subs.forEach((f) => f());
});
export const useStore = () => useSyncExternalStore(subscribe, get);

export const setWay = (model: ModelId, way: ColorwayId) => set({ ways: { ...state.ways, [model]: way } });

export function addToBag(model: ModelId, way: ColorwayId, size: number) {
  const same = state.bag.find((l) => l.model === model && l.way === way && l.size === size);
  set({
    bag: same ? state.bag.map((l) => (l === same ? { ...l, qty: Math.min(MAX_QTY, l.qty + 1) } : l)) : [...state.bag, { model, way, size, qty: 1 }],
    panel: 'bag',
  });
}
export const setQty = (line: Line, qty: number) =>
  set({ bag: qty < 1 ? state.bag.filter((l) => l !== line) : state.bag.map((l) => (l === line ? { ...l, qty: Math.min(MAX_QTY, qty) } : l)) });
export const total = (lines: Line[]) => lines.reduce((n, l) => n + l.qty * modelOf(l.model).price, 0);
export const count = (lines: Line[]) => lines.reduce((n, l) => n + l.qty, 0);
export const keyOf = (l: Line) => `${l.model}-${l.way}-${l.size}`;
export const nameOf = (l: Line) => `${modelOf(l.model).code} ${wayOf(l.model, l.way).name}, UK ${l.size}`;
