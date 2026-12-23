import type Lenis from 'lenis';
import type { Stage } from './stage/Stage';
import { at } from './stage/story';

/** The one clock everything reads: where the story is, in screens of scroll. */
export const film = {
  t: 0,
  peel: 0.3,
  /** Seconds into the packing scene, or null. */
  pack: null as number | null,
  /** True while the shop page is showing: the film waits where it was left. */
  away: false,
  stage: null as Stage | null,
  lenis: null as Lenis | null,
  listeners: new Set<(t: number) => void>(),
  /** Height of one screen of film. The film ends where the flat shop begins. */
  screen: () => (document.querySelector('main')?.offsetHeight ?? innerHeight) / (at.end + 1),
  y: (t: number) => t * film.screen(),
  to(t: number) {
    if (film.lenis) film.lenis.scrollTo(film.y(t), { immediate: true, force: true });
    else scrollTo(0, film.y(t));
  },
};
