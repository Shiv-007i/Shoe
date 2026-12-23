import type { ColorwayId, ModelId } from '../models';

/** A printed shoe. The strip holds two poses, three pulls of each, so the line can tremble like a hand-drawn cartoon. */
export const Sticker = ({ model, way, className = '' }: { model: ModelId; way: ColorwayId; className?: string }) => (
  <span className={`sticker ${className}`} aria-hidden="true" style={{ backgroundImage: `url(./stills/flat-${model}-${way}.webp)` }} />
);
