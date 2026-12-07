import { useEffect, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';

export function PlusCursor() {
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [pressed, setPressed] = useState(false);

  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);

  const smoothX = useSpring(mouseX, { stiffness: 560, damping: 38, mass: 0.35 });
  const smoothY = useSpring(mouseY, { stiffness: 560, damping: 38, mass: 0.35 });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const fineQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!fineQuery.matches || reducedQuery.matches) return;

    setEnabled(true);
    document.documentElement.classList.add('lumora-plus-cursor');

    const isInteractive = (target: EventTarget | null): boolean => {
      if (!(target instanceof Element)) return false;
      return Boolean(
        target.closest(
          'a, button, summary, input, textarea, select, [role="button"], [data-interactive="true"]'
        )
      );
    };

    const onMove = (e: PointerEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
      setVisible(true);
      setHovering(isInteractive(e.target));
    };

    const onDown = () => setPressed(true);
    const onUp = () => setPressed(false);
    const onLeave = () => setVisible(false);

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    document.addEventListener('mouseleave', onLeave);

    return () => {
      document.documentElement.classList.remove('lumora-plus-cursor');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [mouseX, mouseY]);

  if (!enabled || !visible) return null;

  const armColor = hovering ? '#FACC15' : '#FAFAFA';
  const scale = pressed ? 0.72 : hovering ? 1.28 : 1;
  const rotate = hovering ? 45 : 0;

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-[100] -translate-x-1/2 -translate-y-1/2"
      style={{ x: smoothX, y: smoothY }}
    >
      <motion.div
        animate={{ scale, rotate }}
        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
        className="relative flex h-7 w-7 items-center justify-center"
      >
        {/* Horizontal arm of PLUS */}
        <span
          className="absolute h-[2px] w-5 transition-colors duration-150"
          style={{ backgroundColor: armColor }}
        />
        {/* Vertical arm of PLUS */}
        <span
          className="absolute h-5 w-[2px] transition-colors duration-150"
          style={{ backgroundColor: armColor }}
        />
        {/* Center precision dot */}
        <span
          className="h-1 w-1 rounded-full transition-colors duration-150"
          style={{ backgroundColor: hovering ? '#09090B' : '#FACC15' }}
        />
      </motion.div>
    </motion.div>
  );
}
