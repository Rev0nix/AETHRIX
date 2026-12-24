import { TbSearch } from 'react-icons/tb';

export default function SearchSuggestions({
  query = '',
  products = [],
  trending = [],
  onSelectQuery,
  onSelectProduct,
}) {
  const showProducts = query.trim().length >= 2;

  return (
    <div className="absolute top-full left-0 mt-2 w-full bg-sym-void text-sym-ink shadow-[5px_5px_0_#2D493B] border border-white/25 overflow-hidden z-50">
      <div className="p-2.5">
        {showProducts ? (
          <>
            <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-sym-muted px-2 mb-2">
              Matching Products
            </p>
            {products.length === 0 ? (
              <p className="text-xs text-sym-dim px-2 py-2">
                Press Enter to search for &quot;{query.trim()}&quot;
              </p>
            ) : (
              products.map((product) => (
                <button
                  key={product._id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onSelectProduct(product)}
                  className="flex items-center justify-between gap-3 w-full px-2.5 py-2 hover:bg-sym-forest/30 transition-colors text-left text-sym-ink border-b border-white/5 last:border-b-0"
                >
                  <span className="text-xs font-medium truncate">{product.name}</span>
                  <span className="font-mono text-xs font-bold text-[#7cc09e] shrink-0">
                    ₹{Number(product.price || 0).toLocaleString('en-IN')}
                  </span>
                </button>
              ))
            )}
          </>
        ) : (
          <>
            <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-sym-muted px-2 mb-2">
              Trending Searches
            </p>
            {trending.map((item) => (
              <button
                key={item}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onSelectQuery(item)}
                className="flex items-center gap-2.5 w-full px-2.5 py-2 hover:bg-sym-forest/30 transition-colors text-left text-sym-ink"
              >
                <TbSearch className="text-sym-crimson shrink-0" size={14} />
                <span className="text-xs">{item}</span>
              </button>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
