/* One step of a player's controls, packed small for the network: [move x, move y, aim, how far away they point, buttons]. */
import { TAU, clamp } from './state.js';
export const B = { fire: 1, swap: 2, ab: 4, grab: 8 };
export const press = (o, b) => Object.assign(o, { b, fire: !!(b & B.fire), swap: !!(b & B.swap), ab: !!(b & B.ab), grab: !!(b & B.grab) });
export const packInput = (x, y, aim, d, b) => [Math.round(x * 127), Math.round(y * 127), Math.round((((aim % TAU) + TAU) % TAU) / TAU * 65535), clamp(Math.round(d), 0, 255), b];
export function readInput(a, s) {
  if (!Array.isArray(a) || a.length !== 5 || !a.every(Number.isInteger)) return null;
  const [mx, my, aim, d, b] = a;
  if (Math.abs(mx) > 127 || Math.abs(my) > 127 || aim < 0 || aim > 65535 || d < 0 || d > 255 || b < 0 || b > 15) return null;
  const l = Math.max(127, Math.hypot(mx, my)); // never faster than full speed, whatever is sent
  return press({ s, x: mx / l, y: my / l, aim: aim / 65535 * TAU, d }, b);
}
