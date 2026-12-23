import { useSyncExternalStore } from 'react';
import type { ColorwayId } from './shoe/materials';

export const PRICE = 8999;
export const SIZES = [6, 7, 8, 9, 10, 11];
export const WAYS: { id: ColorwayId; name: string; look: string; chip: [string, string] }[] = [
  { id: '01', name: 'Ignite', look: 'Black and orange', chip: ['#1b1c1f', '#ff4a10'] },
  { id: '02', name: 'Volt', look: 'White and lime', chip: ['#efeee8', '#a6e000'] },
  { id: '03', name: 'Ultra', look: 'Black and violet', chip: ['#1b1c1f', '#6a35ff'] },
];
export const wayName = (id: ColorwayId) => WAYS.find((w) => w.id === id)!.name;
export const MAX_QTY = 5;

export interface Line {
  way: ColorwayId;
  size: number;
  qty: number;
}
interface State {
  way: ColorwayId;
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
    return raw.filter(
      (l): l is Line => WAYS.some((w) => w.id === l?.way) && SIZES.includes(l?.size) && Number.isInteger(l?.qty) && l.qty >= 1 && l.qty <= MAX_QTY,
    );
  } catch {
    return [];
  }
}

let state: State = { way: '01', size: null, bag: savedBag(), order: null, panel: null };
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
export const useStore = () => useSyncExternalStore(subscribe, get);

export function addToBag(way: ColorwayId, size: number) {
  const same = state.bag.find((l) => l.way === way && l.size === size);
  set({
    bag: same ? state.bag.map((l) => (l === same ? { ...l, qty: Math.min(MAX_QTY, l.qty + 1) } : l)) : [...state.bag, { way, size, qty: 1 }],
    panel: 'bag',
  });
}
export const setQty = (line: Line, qty: number) =>
  set({ bag: qty < 1 ? state.bag.filter((l) => l !== line) : state.bag.map((l) => (l === line ? { ...l, qty: Math.min(MAX_QTY, qty) } : l)) });
export const total = (lines: Line[]) => lines.reduce((n, l) => n + l.qty * PRICE, 0);
export const count = (lines: Line[]) => lines.reduce((n, l) => n + l.qty, 0);
