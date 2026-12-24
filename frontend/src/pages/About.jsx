import { Link } from 'react-router-dom';

const About = () => {
  return (
    <div>
      <div className="bg-sym-void sym-grid-bg py-20 px-6 text-center border-b border-white/15">
        <div className="eyebrow mb-4">Our Story</div>
        <h1 className="section-title">About AETHRIX</h1>
        <p className="text-sm sm:text-base text-sym-muted max-w-lg mx-auto mt-5 leading-relaxed">
          Multi-category commerce built on sharp utility — curated across tech, apparel, home, and fitness.
        </p>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
        <h2 className="font-display text-4xl tracking-wider mb-5">The Vision</h2>
        <p className="text-sym-muted leading-8 mb-6">
          AETHRIX started with a direct premise: quality shouldn&apos;t be scattered across a dozen cluttered stores.
          Whether upgrading your electronics, refining your wardrobe, outfitting a workspace, or building a home gym —
          every department should share one uncompromising standard.
        </p>
        <p className="text-sym-muted leading-8 mb-12">
          Every product is selected and reviewed before it hits the catalog, cutting out noise so you get real
          value at honest pricing.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-white/15 border border-white/15 mb-14">
          {['Inspire Confidence', 'Champion Individuality', 'Quality Always'].map((v, i) => (
            <div key={v} className="bg-sym-void p-9 text-center">
              <div className="font-display text-5xl text-sym-crimson mb-2">0{i + 1}</div>
              <div className="font-mono text-xs tracking-[0.16em] uppercase text-sym-ink font-semibold">{v}</div>
            </div>
          ))}
        </div>

        <h2 className="font-display text-4xl tracking-wider mb-5">Our Mission</h2>
        <p className="text-sym-muted leading-8 mb-12">
          To operate a fast, trustworthy multi-category storefront where checkout is transparent, delivery is reliable,
          and support is responsive.
        </p>

        <div className="text-center">
          <Link to="/shop" className="btn-primary">Explore the Collection →</Link>
        </div>
      </div>
    </div>
  );
};

export default About;
