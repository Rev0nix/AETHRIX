import { useState, useEffect, useRef } from 'react';
import { useInView } from 'framer-motion';
import { liveStats } from '../../data/staticContent';

const Counter = ({ value, suffix }) => {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!inView) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setCount(value);
      return;
    }
    const duration = 1400;
    const start = performance.now();
    const animate = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.floor(eased * value));
      if (progress < 1) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  }, [inView, value]);

  return (
    <span ref={ref} className="font-display text-5xl md:text-6xl text-[#7cc09e] tracking-[0.06em]">
      {count.toLocaleString('en-IN')}
      {suffix}
    </span>
  );
};

const LiveStats = () => {
  return (
    <section className="py-16 px-4 sm:px-6 bg-sym-void/45 border-b border-white/15">
      <div className="max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-px bg-white/15 border border-white/15">
        {liveStats.map((stat) => (
          <div key={stat.label} className="bg-sym-charcoal p-8 text-center">
            <Counter value={stat.value} suffix={stat.suffix} />
            <div className="font-mono text-[10px] tracking-[0.22em] uppercase text-sym-muted mt-2">
              {stat.label}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default LiveStats;
