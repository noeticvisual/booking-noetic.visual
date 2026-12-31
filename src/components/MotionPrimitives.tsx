import { useEffect, useState, type ReactNode } from 'react';
import { motion, useReducedMotion, useScroll, useSpring } from 'motion/react';

export const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const EDITORIAL_SPRING = { type: 'spring' as const, stiffness: 360, damping: 32, mass: 0.9 };

interface RevealProps {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}

export function Reveal({ children, delay = 0, y = 16, className }: RevealProps) {
  const prefersReduced = useReducedMotion();
  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.52, delay, ease: EDITORIAL_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface MaskedTextRevealProps {
  children: ReactNode;
  delay?: number;
  className?: string;
}

export function MaskedTextReveal({ children, delay = 0.05, className }: MaskedTextRevealProps) {
  const prefersReduced = useReducedMotion();
  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }
  return (
    <div className={`overflow-hidden pb-3 -mb-3 ${className ?? ''}`}>
      <motion.div
        initial={{ y: '108%', opacity: 0.15 }}
        animate={{ y: '0%', opacity: 1 }}
        transition={{ duration: 0.68, delay, ease: EDITORIAL_EASE }}
      >
        {children}
      </motion.div>
    </div>
  );
}

interface ImageCurtainRevealProps {
  children: ReactNode;
  delay?: number;
  className?: string;
}

export function ImageCurtainReveal({ children, delay = 0.08, className }: ImageCurtainRevealProps) {
  const prefersReduced = useReducedMotion();
  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      initial={{ opacity: 0, scale: 1.05 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.85, delay, ease: EDITORIAL_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface ScrollRevealProps {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}

export function ScrollReveal({ children, delay = 0, y = 20, className }: ScrollRevealProps) {
  const prefersReduced = useReducedMotion();
  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.56, delay, ease: EDITORIAL_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface StaggerGroupProps {
  children: ReactNode;
  className?: string;
  stagger?: number;
  delayChildren?: number;
}

export function StaggerGroup({
  children,
  className,
  stagger = 0.06,
  delayChildren = 0.04,
}: StaggerGroupProps) {
  const prefersReduced = useReducedMotion();
  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.12 }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: stagger,
            delayChildren,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className }: { children: ReactNode; className?: string }) {
  const prefersReduced = useReducedMotion();
  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 18 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.48, ease: EDITORIAL_EASE },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function ScrollProgressBar() {
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });

  if (prefersReduced) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX, transformOrigin: '0% 50%' }}
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] bg-[#8C683D]"
    />
  );
}

export function StoryDividerRibbon() {
  const items = [
    'storynv',
    'Graduation Editorial',
    'Wedding & Akad',
    'Prewedding Story',
    'Sumatra Barat',
    'Multi-Slot Booking',
  ];

  const renderRow = (keyPrefix: string) => (
    <div key={keyPrefix} className="flex shrink-0 items-center gap-8 pr-8">
      {items.map((label, idx) => (
        <span key={`${keyPrefix}-${idx}`} className="inline-flex items-center gap-8 whitespace-nowrap">
          <span className="font-mono text-[10px] tracking-[0.22em] uppercase text-[#5F5B54]">
            {label}
          </span>
          <span className="h-1 w-1 rounded-full bg-[#8C683D]/55" aria-hidden="true" />
        </span>
      ))}
    </div>
  );

  return (
    <div
      aria-hidden="true"
      className="studio-marquee-wrap overflow-hidden border-y border-[#141312]/8 bg-[#F8F7F4] py-3.5 select-none"
    >
      <div className="studio-marquee-track">
        {renderRow('a')}
        {renderRow('b')}
      </div>
    </div>
  );
}

interface AnimatedMetricProps {
  value: number;
  format: (v: number) => string;
  durationMs?: number;
  className?: string;
}

export function AnimatedMetric({
  value,
  format,
  durationMs = 520,
  className,
}: AnimatedMetricProps) {
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState(prefersReduced ? value : 0);

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(value);
      return;
    }
    const startVal = display;
    const delta = value - startVal;
    if (delta === 0) return;

    let frame = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(startVal + delta * eased));
      if (t < 1) {
        frame = window.requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };

    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, durationMs, prefersReduced]);

  return <span className={className}>{format(display)}</span>;
}
