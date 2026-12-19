import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { productService } from '../services/productService';
import ProductCard from '../components/ProductCard/ProductCard';
import Loader from '../components/Loader/Loader';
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
    <div className="pt-10">
      <div className="px-6 lg:px-10 pb-8">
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
        <h1 className="section-title">Shop</h1>
      </div>

      {/* Mobile / Tablet category pills */}
      <div className="lg:hidden px-6 pb-4 flex gap-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => updateParam('category', '')}
          className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs border transition ${
            !category ? 'bg-brand-gold text-black border-brand-gold font-semibold' : 'border-white/15 text-white/70'
          }`}
        >
          All
        </button>
        {categories.map((c) => (
          <button
            key={c.slug}
            type="button"
            onClick={() => updateParam('category', c.slug)}
            className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs border transition ${
              category === c.slug ? 'bg-brand-gold text-black border-brand-gold font-semibold' : 'border-white/15 text-white/70'
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-3 px-6 lg:px-10 pb-8 border-b border-white/5 items-center">
        {(keyword || badge || category || urlMinPrice || urlMaxPrice) && (
          <button
            type="button"
            onClick={() => {
              setLimit(12);
              setSearchParams({});
            }}
            className="text-xs text-brand-gold hover:underline"
          >
            Clear all filters
          </button>
        )}

        <div className="ml-auto flex gap-3 items-center flex-wrap">
          <input
            type="number"
            min="0"
            placeholder="Min ₹"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            onBlur={() => updateParam('minPrice', minPrice)}
            onKeyDown={(e) => e.key === 'Enter' && updateParam('minPrice', minPrice)}
            className="w-24 bg-white/5 border border-white/10 text-xs px-3 py-2 outline-none focus:border-brand-gold"
          />
          <input
            type="number"
            min="0"
            placeholder="Max ₹"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            onBlur={() => updateParam('maxPrice', maxPrice)}
            onKeyDown={(e) => e.key === 'Enter' && updateParam('maxPrice', maxPrice)}
            className="w-24 bg-white/5 border border-white/10 text-xs px-3 py-2 outline-none focus:border-brand-gold"
          />
          <select
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            className="bg-white/5 border border-white/10 text-xs px-3 py-2.5 outline-none focus:border-brand-gold"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value} className="bg-base-900">
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="px-6 lg:px-10 py-10 flex gap-8">
        <aside className="hidden lg:block w-72 shrink-0">
          <div className="sticky top-24 rounded-2xl border border-white/10 bg-[#111111] p-6">
            <h2 className="text-lg font-semibold mb-6">Filters</h2>

            <div className="space-y-2 max-h-[65vh] overflow-y-auto pr-1">
              <button
                type="button"
                onClick={() => updateParam("category", "")}
                className={`block w-full text-left px-3 py-2 rounded-lg text-sm ${
                  !category ? "bg-brand-gold text-black font-semibold" : "hover:bg-white/10"
                }`}
              >
                All Products
              </button>

              {categories.map((c) => (
                <button
                  key={c.slug}
                  type="button"
                  onClick={() => updateParam("category", c.slug)}
                  className={`block w-full text-left px-3 py-2 rounded-lg text-sm ${
                    category === c.slug ? "bg-brand-gold text-black font-semibold" : "hover:bg-white/10"
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>
        </aside>

        <div className="flex-1">
          {loading ? (
            <Loader />
          ) : !products || products.length === 0 ? (
            <div className="text-center py-20 text-white/35">
              <p className="text-sm">No products match your filters.</p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-xl font-semibold text-white">
                    Showing {products.length} of {total} Products
                  </h2>
                  <p className="text-sm text-white/50 mt-1">
                    Explore premium collections curated for you.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    aria-label="Grid view"
                    className={`w-10 h-10 rounded-lg border transition ${
                      viewMode === 'grid' ? 'border-brand-gold text-brand-gold' : 'border-white/10 hover:border-brand-gold'
                    }`}
                  >
                    ⬜
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    aria-label="List view"
                    className={`w-10 h-10 rounded-lg border transition ${
                      viewMode === 'list' ? 'border-brand-gold text-brand-gold' : 'border-white/10 hover:border-brand-gold'
                    }`}
                  >
                    ☰
                  </button>
                </div>
              </div>

              {viewMode === 'grid' ? (
                <motion.div
                  initial="hidden"
                  animate="show"
                  variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05 } } }}
                  className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5"
                >
                  {products.map((p) => (
                    <motion.div key={p._id} variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }}>
                      <ProductCard product={p} />
                    </motion.div>
                  ))}
                </motion.div>
              ) : (
                <div className="space-y-4">
                  {products.map((p) => (
                    <div
                      key={p._id}
                      className="flex flex-col sm:flex-row gap-5 rounded-xl border border-white/10 bg-[#111] p-4 hover:border-brand-gold/60 transition"
                    >
                      <Link
                        to={`/product/${p.slug || p._id}`}
                        className="w-full sm:w-40 h-40 rounded-lg bg-white overflow-hidden shrink-0 flex items-center justify-center"
                      >
                        {p.images?.[0]?.url ? (
                          <img src={p.images[0].url} alt={p.name} className="w-full h-full object-contain p-2" />
                        ) : (
                          <span className="text-gray-400 text-xs">No Image</span>
                        )}
                      </Link>
                      <div className="flex-1 flex flex-col justify-between">
                        <div>
                          <p className="text-xs text-white/45 mb-1">{p.brand || 'AETHRIX'}</p>
                          <Link to={`/product/${p.slug || p._id}`} className="text-lg font-semibold hover:text-brand-gold">
                            {p.name}
                          </Link>
                          <p className="text-sm text-white/50 mt-2 line-clamp-2">{p.shortDescription || p.description}</p>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-4 mt-4">
                          <span className="text-2xl font-bold text-brand-gold">
                            ₹{Number(p.price || 0).toLocaleString('en-IN')}
                          </span>
                          <button
                            type="button"
                            disabled={Number(p.stock ?? 0) <= 0}
                            onClick={() => addToCart(p, 1)}
                            className="px-5 py-2 rounded-lg bg-brand-gold text-black text-sm font-semibold hover:brightness-110 disabled:opacity-40"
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
                    className="px-8 py-3 rounded-xl bg-brand-gold text-black font-semibold hover:brightness-95 transition"
                  >
                    Load More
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
