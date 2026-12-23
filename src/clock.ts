import type Lenis from 'lenis';
import type { Stage } from './stage/Stage';
import { at } from './stage/story';

/** The one clock everything reads: where the story is, in screens of scroll. */
export const film = {
  t: 0,
  peel: 0.3,
  stage: null as Stage | null,
  lenis: null as Lenis | null,
  listeners: new Set<(t: number) => void>(),
  length: () => document.documentElement.scrollHeight - innerHeight,
  to(t: number) {
    const y = (t / at.end) * film.length();
    if (film.lenis) film.lenis.scrollTo(y, { immediate: true, force: true });
    else scrollTo(0, y);
  },
};
