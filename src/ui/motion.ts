/** Whether the device asks for less movement. */
export function reducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/** Whether cards and the arm can be animated here. Without it, cards simply appear. */
export function canAnimate(): boolean {
  return typeof Element.prototype.animate === 'function' && !reducedMotion();
}
