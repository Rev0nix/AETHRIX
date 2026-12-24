import { useState, useEffect } from 'react';
import { TbSearch } from 'react-icons/tb';
import { useNavigate } from 'react-router-dom';
import SearchSuggestions from './SearchSuggestions';
import { productService } from '../../services/productService';

const trendingSearches = [
  'Wireless Earbuds',
  'Smartwatch',
  'Oversized Tee',
  'Action Camera',
  'Yoga Mat',
];

export default function SearchBar() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState([]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(() => {
      productService
        .searchSuggestions(trimmed)
        .then((res) => setSuggestions(Array.isArray(res) ? res : []))
        .catch(() => setSuggestions([]));
    }, 220);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSearch = (value) => {
    const search = value.trim();
    if (!search) return;
    navigate(`/shop?keyword=${encodeURIComponent(search)}`);
    setShowSuggestions(false);
  };

  return (
    <div className="relative hidden lg:block w-full">
      <div className="flex items-center bg-sym-void border border-white/20 focus-within:border-sym-forest transition-colors">
        <TbSearch className="ml-3 text-sym-muted shrink-0" size={16} />
        <input
          type="text"
          value={query}
          aria-label="Search products"
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setShowSuggestions(true)}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSearch(query);
          }}
          placeholder="SEARCH CATALOG..."
          className="flex-1 min-w-0 bg-transparent px-2.5 py-2 outline-none text-sym-ink placeholder:text-sym-dim font-mono text-[11px] tracking-[0.06em]"
        />
      </div>

      {showSuggestions && (
        <SearchSuggestions
          query={query}
          products={suggestions}
          trending={trendingSearches}
          onSelectQuery={(item) => {
            setQuery(item);
            handleSearch(item);
          }}
          onSelectProduct={(product) => {
            setShowSuggestions(false);
            navigate(`/product/${product.slug || product._id}`);
          }}
        />
      )}
    </div>
  );
}
