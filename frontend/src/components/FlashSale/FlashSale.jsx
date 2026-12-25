import { Link } from 'react-router-dom';
import { TbBolt, TbArrowUpRight } from 'react-icons/tb';

export default function FlashSale() {
  return (
    <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-10 bg-sym-void/45 border-b border-white/15">
      <div className="max-w-7xl mx-auto sym-panel-crimson p-8 sm:p-12 shadow-[6px_6px_0_#2D493B] relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-8">
          <div>
            <div className="inline-flex items-center gap-2 sym-badge sym-badge-crimson mb-4">
              <TbBolt size={14} />
              <span>Flash Sale / Active</span>
            </div>

            <h2 className="font-display text-5xl sm:text-7xl tracking-[0.05em] text-sym-ink leading-[0.9]">
              UP TO 50% OFF
            </h2>

            <p className="text-sm sm:text-base text-sym-muted mt-4 max-w-lg leading-relaxed">
              Limited-time markdowns across electronics, fashion, accessories, and everyday gear.
            </p>
          </div>

          <Link to="/shop?badge=SALE" className="sym-btn-crimson whitespace-nowrap">
            <span>Shop Deals</span>
            <TbArrowUpRight size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
}
