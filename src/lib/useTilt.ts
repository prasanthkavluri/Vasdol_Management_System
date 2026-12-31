import { useCallback, useRef, type PointerEvent } from 'react';

/**
 * Pointer-driven 3D tilt for cards. Sets --tilt-x / --tilt-y / --glare-x / --glare-y
 * CSS variables on the element; pair it with the `.tilt-card` class.
 */
export function useTilt<T extends HTMLElement = HTMLDivElement>(maxTilt = 7) {
  const ref = useRef<T>(null);

  const onPointerMove = useCallback((e: PointerEvent<T>) => {
    const el = ref.current;
    if (!el || e.pointerType === 'touch') return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.setProperty('--tilt-y', `${(px * maxTilt * 2).toFixed(2)}deg`);
    el.style.setProperty('--tilt-x', `${(-py * maxTilt * 2).toFixed(2)}deg`);
    el.style.setProperty('--glare-x', `${((px + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty('--glare-y', `${((py + 0.5) * 100).toFixed(1)}%`);
  }, [maxTilt]);

  const onPointerLeave = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--tilt-x', '0deg');
    el.style.setProperty('--tilt-y', '0deg');
  }, []);

  return { ref, onPointerMove, onPointerLeave };
}
