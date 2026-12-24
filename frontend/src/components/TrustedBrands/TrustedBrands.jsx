import { trustedBrands } from '../../data/staticContent';

const TrustedBrands = () => {
  const doubled = [...trustedBrands, ...trustedBrands];
  return (
    <section className="py-12 bg-sym-void border-b border-white/15 overflow-hidden">
      <div className="text-center mb-8">
        <span className="eyebrow">Trusted By Fans Of</span>
      </div>
      <div className="flex gap-16 whitespace-nowrap animate-marquee w-max">
        {doubled.map((brand, i) => (
          <span
            key={i}
            className="font-display text-3xl sm:text-4xl tracking-[0.16em] text-sym-ink/35 hover:text-[#7cc09e] transition-colors"
          >
            {brand}
          </span>
        ))}
      </div>
    </section>
  );
};

export default TrustedBrands;
