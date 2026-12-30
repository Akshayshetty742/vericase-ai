import { useRef } from 'react';
import { motion, useMotionValue, useSpring, useMotionTemplate } from 'framer-motion';

export default function TiltCard({
  children,
  className = '',
  glowColor = 'rgba(249, 115, 22, 0.16)',
  maxTilt = 3,
}) {
  const ref = useRef(null);
  const rotateX = useMotionValue(0);
  const rotateY = useMotionValue(0);
  const mouseX = useMotionValue(50);
  const mouseY = useMotionValue(50);
  const opacity = useMotionValue(0);

  const springConfig = { stiffness: 260, damping: 22, mass: 0.5 };
  const smoothRotateX = useSpring(rotateX, springConfig);
  const smoothRotateY = useSpring(rotateY, springConfig);
  const smoothOpacity = useSpring(opacity, { stiffness: 240, damping: 26 });

  const spotlightBg = useMotionTemplate`radial-gradient(240px circle at ${mouseX}% ${mouseY}%, ${glowColor}, transparent 70%)`;

  const handleMouseMove = (e) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;

    mouseX.set(px * 100);
    mouseY.set(py * 100);
    rotateY.set((px - 0.5) * 2 * maxTilt);
    rotateX.set(-(py - 0.5) * 2 * maxTilt);
  };

  const handleMouseEnter = () => {
    opacity.set(1);
  };

  const handleMouseLeave = () => {
    opacity.set(0);
    rotateX.set(0);
    rotateY.set(0);
  };

  return (
    <div style={{ perspective: '1200px' }} className="h-full">
      <motion.div
        ref={ref}
        onMouseMove={handleMouseMove}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        style={{
          rotateX: smoothRotateX,
          rotateY: smoothRotateY,
          transformStyle: 'preserve-3d',
        }}
        className={`relative overflow-hidden h-full ${className}`}
      >
        {/* Subtle spotlight hover glow */}
        <motion.div
          aria-hidden="true"
          style={{
            background: spotlightBg,
            opacity: smoothOpacity,
          }}
          className="pointer-events-none absolute inset-0 rounded-[inherit] z-0"
        />
        <div className="relative z-10 h-full">{children}</div>
      </motion.div>
    </div>
  );
}
