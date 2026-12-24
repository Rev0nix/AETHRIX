import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { TbLayoutGrid, TbList } from 'react-icons/tb';
import { productService } from '../services/productService';
import ProductCard from '../components/ProductCard/ProductCard';
import Loader from '../components/Loader/Loader';
import SymbioteToggle from '../components/ui/SymbioteToggle/SymbioteToggle';
import { categories } from '../data/staticContent';
import { useCart } from '../hooks/useCart';

const SORT_OPTIONS = [
  { value: '', label: 'Newest' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'rating', label: 'Top Rated' },
  { value: 'name', label: 'Name A–Z' },
];

const Shop = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { addToCart } = useCart();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [viewMode, setViewMode] = useState('grid');

  const category = searchParams.get('category') || '';
  const sort = searchParams.get('sort') || '';
  const keyword = searchParams.get('keyword') || searchParams.get('search') || '';
  const subCategory = searchParams.get('subCategory') || '';
  const badge = searchParams.get('badge') || '';
  const urlMinPrice = searchParams.get('minPrice') || '';
  const urlMaxPrice = searchParams.get('maxPrice') || '';
  const [limit, setLimit] = useState(12);

  useEffect(() => {
    setMinPrice(urlMinPrice);
    setMaxPrice(urlMaxPrice);
  }, [urlMinPrice, urlMaxPrice]);

  const fetchProducts = useCallback(() => {
    setLoading(true);
    const params = { page: 1, limit };
    if (category) params.category = category;
    if (subCategory) params.subCategory = subCategory;
    if (badge) params.badge = badge;
    if (sort) params.sort = sort;
    if (keyword) params.keyword = keyword;
    if (urlMinPrice) params.minPrice = urlMinPrice;
    if (urlMaxPrice) params.maxPrice = urlMaxPrice;

    productService
      .getAll(params)
      .then((res) => {
        setProducts(res?.data || []);
        setTotal(res?.total || 0);
      })
      .catch((err) => {
        console.error(err);
        setProducts([]);
        setTotal(0);
      })
      .finally(() => setLoading(false));
  }, [category, subCategory, badge, sort, keyword, limit, urlMinPrice, urlMaxPrice]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value !== '' && value !== null && value !== undefined) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    if (key === 'category') {
      next.delete('subCategory');
    }
    setLimit(12);
    setSearchParams(next);
  };

  return (
    <div className="bg-sym-charcoal min-h-screen">
      {/* Header Band */}
      <div className="bg-sym-void border-b border-white/15 px-4 sm:px-6 lg:px-10 py-10 sm:py-12">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <div className="eyebrow mb-2">
              {subCategory
                ? `${category} → ${subCategory}`
                : category
                  ? category
                  : badge
                    ? `${badge} Collection`
                    : keyword
                      ? `Results for "${keyword}"`
                      : 'All Products'}
            </div>
            <h1 className="section-title">Shop Grid</h1>
          </div>

          <SymbioteToggle
            id="shop-sale-toggle"
            size="sm"
            checked={badge === 'SALE'}
            onChange={(next) => updateParam('badge', next ? 'SALE' : '')}
            label="Flash Sale Only"
            onLabel="ON"
            offLabel="OFF"
          />
        </div>
      </div>

      {/* Mobile / Tablet category pills */}
      <div className="lg:hidden px-4 sm:px-6 py-4 flex gap-2 overflow-x-auto border-b border-white/10 bg-sym-void/50">
        <button
          type="button"
          onClick={() => updateParam('category', '')}
          className={`shrink-0 px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.14em] border transition-colors ${
            !category
              ? 'bg-sym-forest text-sym-ink border-sym-crimson font-bold'
              : 'border-white/20 text-sym-muted hover:text-sym-ink'
          }`}
        >
          All
        </button>
        {categories.map((c) => (
          <button
            key={c.slug}
            type="button"
            onClick={() => updateParam('category', c.slug)}
            className={`shrink-0 px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.14em] border transition-colors ${
              category === c.slug
                ? 'bg-sym-forest text-sym-ink border-sym-crimson font-bold'
                : 'border-white/20 text-sym-muted hover:text-sym-ink'
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {/* Controls Bar */}
      <div className="border-b border-white/15 bg-sym-void/70 px-4 sm:px-6 lg:px-10 py-4">
        <div className="max-w-7xl mx-auto flex flex-wrap gap-3 items-center">
          {(keyword || badge || category || urlMinPrice || urlMaxPrice) && (
            <button
              type="button"
              onClick={() => {
                setLimit(12);
                setSearchParams({});
              }}
              className="font-mono text-[11px] uppercase tracking-[0.16em] text-sym-crimson hover:text-sym-ink border-b border-sym-crimson pb-0.5 transition-colors"
            >
              Clear Filters ×
            </button>
          )}

          <div className="ml-auto flex gap-2.5 items-center flex-wrap">
            <input
              type="number"
              min="0"
              aria-label="Minimum price"
              placeholder="MIN ₹"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              onBlur={() => updateParam('minPrice', minPrice)}
              onKeyDown={(e) => e.key === 'Enter' && updateParam('minPrice', minPrice)}
              className="sym-input w-24 py-2 font-mono text-xs"
            />
            <input
              type="number"
              min="0"
              aria-label="Maximum price"
              placeholder="MAX ₹"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              onBlur={() => updateParam('maxPrice', maxPrice)}
              onKeyDown={(e) => e.key === 'Enter' && updateParam('maxPrice', maxPrice)}
              className="sym-input w-24 py-2 font-mono text-xs"
            />
            <select
              aria-label="Sort products"
              value={sort}
              onChange={(e) => updateParam('sort', e.target.value)}
              className="sym-select w-auto py-2 font-mono text-xs"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 flex gap-8">
        <aside className="hidden lg:block w-64 shrink-0">
          <div className="sticky top-24 sym-panel p-5">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#7cc09e] font-bold pb-3 mb-4 border-b border-white/15">
              Departments
            </h2>

            <div className="space-y-1 max-h-[65vh] overflow-y-auto pr-1">
              <button
                type="button"
                onClick={() => updateParam('category', '')}
                className={`block w-full text-left px-3 py-2 font-mono text-[11px] uppercase tracking-[0.1em] border-l-2 transition-colors ${
                  !category
                    ? 'bg-sym-forest text-sym-ink border-sym-crimson font-bold'
                    : 'border-transparent text-sym-muted hover:text-sym-ink hover:bg-white/5'
                }`}
              >
                All Products
              </button>

              {categories.map((c) => (
                <button
                  key={c.slug}
                  type="button"
                  onClick={() => updateParam('category', c.slug)}
                  className={`block w-full text-left px-3 py-2 font-mono text-[11px] uppercase tracking-[0.1em] border-l-2 transition-colors ${
                    category === c.slug
                      ? 'bg-sym-forest text-sym-ink border-sym-crimson font-bold'
                      : 'border-transparent text-sym-muted hover:text-sym-ink hover:bg-white/5'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>
        </aside>

        <div className="flex-1 min-w-0">
          {loading ? (
            <Loader />
          ) : !products || products.length === 0 ? (
            <div className="sym-panel p-16 text-center">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-sym-muted mb-5">
                No products match your filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setLimit(12);
                  setSearchParams({});
                }}
                className="btn-outline"
              >
                Reset Catalog
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-4 mb-6 pb-4 border-b border-white/10">
                <div>
                  <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-sym-ink font-bold">
                    Showing {products.length} of {total} Products
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    aria-label="Grid view"
                    aria-pressed={viewMode === 'grid'}
                    className={`w-9 h-9 border flex items-center justify-center transition-colors ${
                      viewMode === 'grid'
                        ? 'bg-sym-forest border-sym-crimson text-sym-ink'
                        : 'border-white/20 text-sym-muted hover:text-sym-ink'
                    }`}
                  >
                    <TbLayoutGrid size={17} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    aria-label="List view"
                    aria-pressed={viewMode === 'list'}
                    className={`w-9 h-9 border flex items-center justify-center transition-colors ${
                      viewMode === 'list'
                        ? 'bg-sym-forest border-sym-crimson text-sym-ink'
                        : 'border-white/20 text-sym-muted hover:text-sym-ink'
                    }`}
                  >
                    <TbList size={17} />
                  </button>
                </div>
              </div>

              {viewMode === 'grid' ? (
                <motion.div
                  initial="hidden"
                  animate="show"
                  variants={{ hidden: {}, show: { transition: { staggerChildren: 0.04 } } }}
                  className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-5"
                >
                  {products.map((p) => (
                    <motion.div key={p._id} variants={{ hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0 } }}>
                      <ProductCard product={p} />
                    </motion.div>
                  ))}
                </motion.div>
              ) : (
                <div className="space-y-4">
                  {products.map((p) => (
                    <div
                      key={p._id}
                      className="flex flex-col sm:flex-row gap-5 sym-panel sym-hover-brutal p-4"
                    >
                      <Link
                        to={`/product/${p.slug || p._id}`}
                        className="w-full sm:w-40 h-40 bg-sym-ink border border-white/15 overflow-hidden shrink-0 flex items-center justify-center"
                      >
                        {p.images?.[0]?.url ? (
                          <img src={p.images[0].url} alt={p.name} className="w-full h-full object-contain p-2" />
                        ) : (
                          <span className="font-mono text-neutral-500 text-xs uppercase">No Image</span>
                        )}
                      </Link>
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-sym-dim mb-1">
                            {p.brand || 'AETHRIX'}
                          </p>
                          <Link
                            to={`/product/${p.slug || p._id}`}
                            className="font-heading text-lg font-bold text-sym-ink hover:text-[#7cc09e] transition-colors"
                          >
                            {p.name}
                          </Link>
                          <p className="text-sm text-sym-muted mt-2 line-clamp-2">
                            {p.shortDescription || p.description}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-4 mt-4 pt-3 border-t border-white/10">
                          <span className="font-mono text-xl font-bold text-sym-ink">
                            ₹{Number(p.price || 0).toLocaleString('en-IN')}
                          </span>
                          <button
                            type="button"
                            disabled={Number(p.stock ?? 0) <= 0}
                            onClick={() => addToCart(p, 1)}
                            className="btn-primary py-2.5 px-5"
                          >
                            {Number(p.stock ?? 0) > 0 ? 'Add to Cart' : 'Out of Stock'}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {products.length < total && (
                <div className="flex justify-center mt-12">
                  <button
                    type="button"
                    onClick={() => setLimit((prev) => prev + 12)}
                    className="btn-primary"
                  >
                    Load More Products →
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default Shop;
