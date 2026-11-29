// Lightweight 3D tilt: cards lean toward the pointer. Pure CSS variables, no library.
// Only runs on devices with a real hover pointer and when the person has not asked for reduced motion.

export function initTilt() {
  if (!matchMedia('(hover: hover)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let current = null;
  document.addEventListener('pointermove', (e) => {
    const el = e.target.closest?.('.tilt');
    if (current && current !== el) { current.style.setProperty('--rx', '0deg'); current.style.setProperty('--ry', '0deg'); current = null; }
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty('--ry', `${(x * 12).toFixed(2)}deg`);
    el.style.setProperty('--rx', `${(-y * 12).toFixed(2)}deg`);
    current = el;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { if (current) { current.style.setProperty('--rx', '0deg'); current.style.setProperty('--ry', '0deg'); current = null; } }, true);
}
