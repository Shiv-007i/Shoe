import { MODELS, ModelId } from './models';

/** Two pages: the 3D film, and the shop. The address says which, so Back, Forward, reload and shared links all work. */
export interface Page {
  name: 'film' | 'shop';
  /** A shop link can lead straight to one shoe. */
  shoe?: ModelId;
}
export const read = (): Page => {
  const [, name, shoe] = location.hash.split('/');
  if (name !== 'shop') return { name: 'film' };
  return { name: 'shop', shoe: MODELS.find((m) => m.id === shoe)?.id };
};
export const href = (p: Page) => (p.name === 'film' ? '#/' : `#/shop${p.shoe ? `/${p.shoe}` : ''}`);
