import { Link } from 'react-router-dom';

const categories = [
  {
    name: 'Electronics',
    image: 'https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=900&q=85',
    to: '/shop?category=electronics',
  },
  {
    name: 'Fashion',
    image: 'https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=900&q=85',
    to: '/shop?category=fashion',
  },
  {
    name: 'Watches',
    image: 'https://images.unsplash.com/photo-1524805444758-089113d48a6d?auto=format&fit=crop&w=900&q=85',
    to: '/shop?category=fashion&subCategory=Watches',
  },
  {
    name: 'Fitness',
    image: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=85',
    to: '/shop?category=sports-fitness',
  },
  {
    name: 'Beauty',
    image: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=900&q=85',
    to: '/shop?category=beauty',
  },
  {
    name: 'Gaming',
    image: 'https://images.unsplash.com/photo-1592840496694-26d035b52b48?auto=format&fit=crop&w=900&q=85',
    to: '/shop?category=gaming',
  },
];

export default function FeaturedCategories() {
  return (
    <section className="py-16 sm:py-22 px-4 sm:px-6 lg:px-10 bg-sym-charcoal border-b border-white/15">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-10 sm:mb-12 border-b border-white/15 pb-6">
          <div>
            <div className="eyebrow mb-2">Index 01 / Categories</div>
            <h2 className="section-title">Shop by Sector</h2>
          </div>
          <p className="text-sm text-sym-muted max-w-sm">
            Navigate straight into curated departments across tech, apparel, and daily carry.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {categories.map((category, idx) => (
            <Link
              key={category.name}
              to={category.to}
              className="group sym-panel sym-hover-brutal overflow-hidden block"
            >
              <div className="relative aspect-[4/5] overflow-hidden">
                <img
                  src={category.image}
                  alt={category.name}
                  className="w-full h-full object-cover grayscale-[35%] contrast-[1.08] transition-all duration-500 group-hover:scale-105 group-hover:grayscale-0"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background: 'linear-gradient(to top, rgba(13,13,13,0.92) 0%, rgba(45,73,59,0.22) 48%, transparent 100%)',
                  }}
                />
                <span className="absolute top-2 left-2 font-mono text-[10px] font-bold bg-sym-void/90 border border-white/20 px-1.5 py-0.5 text-sym-muted">
                  0{idx + 1}
                </span>
                <div className="absolute inset-x-0 bottom-0 p-3.5 border-t border-white/10 bg-sym-void/75">
                  <span className="font-display text-xl tracking-[0.1em] text-sym-ink group-hover:text-[#7cc09e] transition-colors">
                    {category.name}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
