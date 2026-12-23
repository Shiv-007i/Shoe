import type { ShoePart } from '../shoe/load';

/** Points on the shoe that the handwritten notes hang from. */
export const NOTES: { group: ShoePart['group']; at: [number, number, number] }[] = [
  { group: 'lace', at: [0.1, 1.42, 0.12] },
  { group: 'overlay', at: [0.95, 0.98, 0.36] },
  { group: 'upper', at: [1.25, 1.22, 0.2] },
  { group: 'midsole', at: [1.45, 0.42, 0.25] },
  { group: 'outsole', at: [1.2, 0.06, 0.35] },
];
