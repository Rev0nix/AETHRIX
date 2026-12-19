import { useState, useEffect } from "react";
import { TbSearch } from "react-icons/tb";
import { useNavigate } from "react-router-dom";
import SearchSuggestions from "./SearchSuggestions";
import { productService } from "../../services/productService";

const trendingSearches = [
  "Wireless Earbuds",
  "Smartwatch",
  "Oversized Tee",
  "Action Camera",
  "Yoga Mat",
];

export default function SearchBar() {
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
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
      <div className="flex items-center bg-white rounded-xl overflow-hidden border border-gray-200">

        <TbSearch className="ml-4 text-gray-500 shrink-0" size={20} />

        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setShowSuggestions(true)}
          onBlur={() =>
            setTimeout(() => setShowSuggestions(false), 200)
          }
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              handleSearch(query);
            }
          }}
          placeholder="Search products, brands and more..."
          className="flex-1 min-w-0 px-3 py-2.5 outline-none text-gray-800 placeholder:text-gray-400 text-sm"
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
