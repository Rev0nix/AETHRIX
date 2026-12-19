import { TbSearch } from "react-icons/tb";

export default function SearchSuggestions({
  query = "",
  products = [],
  trending = [],
  onSelectQuery,
  onSelectProduct,
}) {
  const showProducts = query.trim().length >= 2;

  return (
    <div className="absolute top-full left-0 mt-2 w-full rounded-xl bg-white text-gray-800 shadow-2xl border border-gray-200 overflow-hidden z-50">
      <div className="p-3">
        {showProducts ? (
          <>
            <p className="text-xs font-semibold text-gray-400 mb-2">
              Matching Products
            </p>
            {products.length === 0 ? (
              <p className="text-xs text-gray-500 px-3 py-2">
                Press Enter to search for &quot;{query.trim()}&quot;
              </p>
            ) : (
              products.map((product) => (
                <button
                  key={product._id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onSelectProduct(product)}
                  className="flex items-center justify-between gap-3 w-full px-3 py-2 rounded-lg hover:bg-gray-100 transition text-left text-gray-800"
                >
                  <span className="text-sm font-medium truncate">{product.name}</span>
                  <span className="text-xs font-semibold text-gray-600 shrink-0">
                    ₹{Number(product.price || 0).toLocaleString("en-IN")}
                  </span>
                </button>
              ))
            )}
          </>
        ) : (
          <>
            <p className="text-xs font-semibold text-gray-400 mb-2">
              Trending Searches
            </p>
            {trending.map((item) => (
              <button
                key={item}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onSelectQuery(item)}
                className="flex items-center gap-3 w-full px-3 py-2 rounded-lg hover:bg-gray-100 transition text-left text-gray-800"
              >
                <TbSearch className="text-gray-400 shrink-0" />
                <span className="text-sm">{item}</span>
              </button>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
