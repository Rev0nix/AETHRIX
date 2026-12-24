import { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { TbX, TbSearch } from 'react-icons/tb';
import { productService } from '../../services/productService';

const SearchDrawer = ({ open, onClose }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 100);
    else {
      setQuery('');
      setResults([]);
    }
  }, [open]);

  useEffect(() => {
    if (query.length < 2) {
      setResults([]);
      return;
    }
    setLoading(true);
    const timeout = setTimeout(() => {
      productService
        .searchSuggestions(query)
        .then(setResults)
        .catch(() => setResults([]))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(timeout);
  }, [query]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (query.trim()) {
      navigate(`/shop?keyword=${encodeURIComponent(query)}`);
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/75 z-[200]"
          />
          <motion.div
            initial={{ y: '-100%' }}
            animate={{ y: 0 }}
            exit={{ y: '-100%' }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="fixed top-0 left-0 right-0 z-[201] bg-sym-void border-b-2 border-sym-forest p-6 sm:p-8"
          >
            <div className="max-w-2xl mx-auto">
              <div className="flex justify-between items-center mb-6">
                <span className="eyebrow">Catalog Search</span>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close search"
                  className="w-9 h-9 border border-white/20 flex items-center justify-center text-sym-ink hover:border-sym-crimson"
                >
                  <TbX size={18} />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="relative">
                <TbSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-sym-muted text-xl" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search products, brands, categories..."
                  aria-label="Search products, brands, categories"
                  className="sym-input pl-11 py-3.5 text-base"
                />
              </form>

              {query.length >= 2 && (
                <div className="mt-6 max-h-80 overflow-y-auto border border-white/15 bg-sym-charcoal">
                  {loading && <p className="font-mono text-xs uppercase text-sym-muted p-4">Searching...</p>}
                  {!loading && results.length === 0 && (
                    <p className="font-mono text-xs uppercase text-sym-muted p-4">No products found</p>
                  )}
                  {results.map((p) => (
                    <button
                      key={p._id}
                      type="button"
                      onClick={() => {
                        navigate(`/product/${p.slug || p._id}`);
                        onClose();
                      }}
                      className="flex items-center gap-4 w-full text-left py-3 px-4 border-b border-white/10 last:border-b-0 hover:bg-sym-forest/25 transition-colors"
                    >
                      <div className="w-12 h-14 bg-sym-ink shrink-0 overflow-hidden border border-white/15">
                        {p.images?.[0]?.url && (
                          <img src={p.images[0].url} alt={p.name} className="w-full h-full object-contain p-1" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-sym-ink truncate">{p.name}</div>
                        <div className="font-mono text-[10px] uppercase text-sym-muted">
                          {p.category?.replace('-', ' ')}
                        </div>
                      </div>
                      <div className="font-mono text-sm font-bold text-[#7cc09e] shrink-0">
                        ₹{Number(p.price || 0).toLocaleString('en-IN')}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default SearchDrawer;
