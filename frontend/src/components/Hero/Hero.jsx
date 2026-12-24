import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { TbTruckDelivery, TbRotate, TbShieldLock, TbArrowUpRight } from 'react-icons/tb';
import { productService } from '../../services/productService';

const Hero = () => {
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const res = await productService.getAll({ limit: 3 });
        const productList = Array.isArray(res?.data) ? res.data : [];
        setProducts(productList.slice(0, 3));
      } catch (error) {
        console.error('Failed to load homepage products:', error);
        setProducts([]);
      } finally {
        setLoadingProducts(false);
      }
    };
    fetchProducts();
  }, []);

  const getProductImage = (product) => {
    if (product.image) return product.image;
    if (product.imageUrl) return product.imageUrl;
    if (Array.isArray(product.images) && product.images.length > 0) {
      const firstImage = product.images[0];
      if (typeof firstImage === 'string') return firstImage;
      return firstImage?.url || firstImage?.src || '';
    }
    return '';
  };

  return (
    <section className="relative overflow-hidden bg-sym-charcoal sym-grid-bg border-b-2 border-white/15">
      {/* Subtle organic Symbiote tendril SVG accents */}
      <svg
        className="sym-tendril-drift pointer-events-none absolute -top-12 -right-24 w-[520px] h-[520px] opacity-40"
        viewBox="0 0 500 500"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M480 40C380 80 340 160 280 210C220 260 150 240 80 310"
          stroke="#2D493B"
          strokeWidth="22"
          strokeLinecap="round"
        />
        <path
          d="M490 130C410 170 365 245 290 295C215 345 190 405 140 460"
          stroke="#A31C1B"
          strokeWidth="3"
          strokeLinecap="round"
          strokeOpacity="0.8"
        />
        <path
          d="M440 0C360 100 320 130 250 185C180 240 140 310 60 390"
          stroke="#0d0d0d"
          strokeWidth="14"
          strokeLinecap="round"
        />
      </svg>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-12 sm:pt-16 pb-16 sm:pb-24">
        {/* Asymmetric brutalist top grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_0.75fr] gap-8 lg:gap-12 items-end border-b border-white/15 pb-12 sm:pb-16">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-center gap-3 mb-5">
              <span className="sym-badge sym-badge-crimson">DROP SYSTEM</span>
              <span className="eyebrow">Multi-Category Commerce</span>
            </div>

            <h1 className="font-display text-[68px] sm:text-[108px] md:text-[138px] lg:text-[168px] leading-[0.84] tracking-[0.04em] text-sym-ink">
              AETHRIX
            </h1>

            <p className="font-heading text-lg sm:text-2xl text-sym-muted mt-5 max-w-xl leading-snug">
              Hard-edged utility. Organic precision. Electronics, apparel, smart tech, and essentials engineered for everyday dominance.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="sym-panel-gloss sym-corner-marks p-6 sm:p-8"
          >
            <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-sym-muted mb-4">
              Storefront Dispatch
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col gap-3">
              <Link to="/shop" className="btn-primary w-full justify-between">
                <span>Shop All Drops</span>
                <TbArrowUpRight size={16} />
              </Link>
              <Link to="/shop?badge=SALE" className="btn-outline w-full justify-between">
                <span>Live Deals</span>
                <TbArrowUpRight size={16} />
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-2 mt-6 pt-5 border-t border-white/10 font-mono text-[10px] uppercase tracking-[0.1em] text-sym-muted">
              <div className="flex flex-col gap-1">
                <TbTruckDelivery size={16} className="text-[#7cc09e]" />
                <span>Free ₹999+</span>
              </div>
              <div className="flex flex-col gap-1">
                <TbRotate size={16} className="text-[#7cc09e]" />
                <span>7-Day Return</span>
              </div>
              <div className="flex flex-col gap-1">
                <TbShieldLock size={16} className="text-sym-crimson" />
                <span>Razorpay</span>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Live Catalog Strip */}
        <div className="mt-10 sm:mt-12">
          <div className="flex items-center justify-between mb-6 gap-4">
            <div className="flex items-center gap-3">
              <span className="w-2.5 h-2.5 bg-sym-forest border border-sym-crimson inline-block" aria-hidden="true" />
              <span className="font-mono text-xs uppercase tracking-[0.22em] text-sym-ink font-bold">
                Live From Catalog
              </span>
            </div>
            <Link
              to="/shop"
              className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#7cc09e] hover:text-sym-ink border-b border-sym-forest pb-0.5 transition-colors"
            >
              View Full Grid →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
            {loadingProducts ? (
              [1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="sym-panel p-5 animate-pulse"
                >
                  <div className="w-full h-52 bg-sym-surface mb-4" />
                  <div className="h-3 w-20 bg-sym-surface mb-2" />
                  <div className="h-5 w-4/5 bg-sym-surface mb-3" />
                  <div className="h-5 w-24 bg-sym-surface" />
                </div>
              ))
            ) : products.length === 0 ? (
              <div className="md:col-span-3 sym-panel p-10 text-center">
                <p className="font-mono text-xs uppercase tracking-[0.18em] text-sym-muted mb-5">
                  No active products in catalog right now.
                </p>
                <Link to="/shop" className="btn-outline">
                  Browse Shop
                </Link>
              </div>
            ) : (
              products.map((product, index) => {
                const image = getProductImage(product);
                return (
                  <Link
                    key={product._id}
                    to={`/product/${product.slug || product._id}`}
                    className="group sym-panel-gloss sym-hover-brutal flex flex-col p-4"
                  >
                    <div className="flex items-center justify-between mb-3 font-mono text-[10px] uppercase tracking-[0.16em] text-sym-muted">
                      <span>0{index + 1} / {product.brand || 'AETHRIX'}</span>
                      {product.badge && (
                        <span className="sym-badge sym-badge-crimson">{product.badge}</span>
                      )}
                    </div>

                    <div className="w-full h-52 mb-4 overflow-hidden bg-sym-ink/95 border border-white/10 flex items-center justify-center">
                      {image ? (
                        <img
                          src={image}
                          alt={product.name || 'Product'}
                          className="w-full h-full object-contain p-3 transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <span className="font-mono text-xs text-neutral-500 uppercase">No Image</span>
                      )}
                    </div>

                    <h3 className="font-heading text-base sm:text-lg font-bold text-sym-ink line-clamp-2 group-hover:text-[#7cc09e] transition-colors">
                      {product.name}
                    </h3>

                    <div className="mt-auto pt-3 flex items-center justify-between border-t border-white/10">
                      <span className="font-mono text-lg font-bold text-sym-ink">
                        ₹{Number(product.price || 0).toLocaleString('en-IN')}
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#7cc09e] group-hover:text-sym-crimson transition-colors">
                        Inspect →
                      </span>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
