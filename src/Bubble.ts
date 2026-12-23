/**
 * The drop of ink between the two worlds. It bursts out of the Shop button until it is the whole screen,
 * and the shop is printed on it. Going back, it is sucked into the button again and the film is behind it.
 */
const RINGS = ['#ff4a10', '#141416', '#ffcf1f'];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const frames = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

function rings(from: DOMRect, colors: string[], open: boolean) {
  const x = from.left + from.width / 2;
  const y = from.top + from.height / 2;
  // Big enough to reach the far corner, with room for the wobble.
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) * 1.12;
  return colors.map((color) => {
    const el = document.createElement('i');
    el.className = 'ink-ring';
    el.style.cssText = `left:${x - r}px;top:${y - r}px;width:${2 * r}px;height:${2 * r}px;background:${color};transform:scale(${open ? 1 : 0})`;
    document.body.append(el);
    return el;
  });
}
const SMALL = { transform: 'scale(0) rotate(-50deg)', borderRadius: '42% 58% 55% 45% / 55% 42% 58% 45%' };
const FULL = { transform: 'scale(1) rotate(0deg)', borderRadius: '50%' };

/** Fills the screen from a button, runs `swap` while nobody can see, then lets go. */
export async function burst(button: Element, swap: () => void) {
  const all = rings(button.getBoundingClientRect(), RINGS, false);
  await Promise.all(
    all.map((el, i) => el.animate([SMALL, FULL], { duration: 760, delay: i * 95, easing: 'cubic-bezier(.62,.02,.2,1)', fill: 'both' }).finished),
  );
  swap();
  await frames();
  await wait(40);
  all.forEach((el) => el.remove());
}

/** Starts as the whole screen in the shop's own colour and drains into a button. */
export async function drain(button: Element, color: string, swap: () => void) {
  const all = rings(button.getBoundingClientRect(), [RINGS[0], RINGS[1], color], true);
  swap();
  await frames();
  await wait(60);
  await Promise.all(
    all.reverse().map((el, i) => el.animate([FULL, SMALL], { duration: 760, delay: i * 95, easing: 'cubic-bezier(.75,0,.35,1)', fill: 'both' }).finished),
  );
  all.forEach((el) => el.remove());
}
