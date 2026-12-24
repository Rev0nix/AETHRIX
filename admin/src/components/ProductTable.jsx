import { getProductImageUrl } from '../utils/productImages';
import SymbioteToggle from './SymbioteToggle';

const ProductTable = ({
  products,
  onEdit,
  onDelete,
  onToggleActive,
  togglingId,
  selected,
  toggleSelect,
  toggleSelectAll,
}) => (
  <div className="overflow-x-auto">
    <table className="sym-table">
      <thead>
        <tr>
          <th className="w-10">
            <input
              type="checkbox"
              aria-label="Select all products"
              checked={products.length > 0 && selected.length === products.length}
              onChange={toggleSelectAll}
              className="accent-[#2D493B]"
            />
          </th>
          <th>Product</th>
          <th>Category</th>
          <th>Price</th>
          <th>Stock</th>
          <th className="text-center">Flags</th>
          <th>Active</th>
          <th>Actions</th>
        </tr>
      </thead>

      <tbody>
        {products.map((p) => (
          <tr key={p._id}>
            <td>
              <input
                type="checkbox"
                aria-label={`Select ${p.name}`}
                checked={selected.includes(p._id)}
                onChange={() => toggleSelect(p._id)}
                className="accent-[#2D493B]"
              />
            </td>

            <td>
              <div className="flex items-center gap-3.5 min-w-[220px]">
                <img
                  src={getProductImageUrl(p.images?.[0]) || 'https://placehold.co/60x60/171717/f2f1ec?text=AX'}
                  alt={p.name}
                  className="w-12 h-12 object-cover bg-sym-ink border border-white/20 shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-semibold text-sym-ink truncate">{p.name}</div>
                  <div className="font-mono text-[10px] text-sym-dim uppercase">
                    SKU: {p.sku || p._id.slice(-8).toUpperCase()}
                  </div>
                  {p.badge && (
                    <span className="sym-badge sym-badge-crimson mt-1">{p.badge}</span>
                  )}
                </div>
              </div>
            </td>

            <td className="font-mono text-xs capitalize text-sym-muted">
              {p.category?.replace('-', ' ')}
            </td>

            <td className="font-mono font-bold text-[#7cc09e] whitespace-nowrap">
              ₹{Number(p.price || 0).toLocaleString('en-IN')}
            </td>

            <td>
              <span
                className={`sym-badge ${
                  p.stock > 20
                    ? 'sym-badge-forest'
                    : p.stock > 0
                      ? 'sym-badge-amber'
                      : 'sym-badge-crimson'
                }`}
              >
                {p.stock > 20
                  ? `${p.stock} In Stock`
                  : p.stock > 0
                    ? `${p.stock} Low`
                    : 'Out'}
              </span>
            </td>

            <td>
              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                {p.isFeatured && <span className="sym-badge sym-badge-forest">FEAT</span>}
                {p.todaysDeal && <span className="sym-badge sym-badge-amber">DEAL</span>}
                {p.isFlashSale && <span className="sym-badge sym-badge-crimson">FLASH</span>}
                {!p.isFeatured && !p.todaysDeal && !p.isFlashSale && (
                  <span className="font-mono text-xs text-sym-dim">—</span>
                )}
              </div>
            </td>

            <td>
              {typeof onToggleActive === 'function' ? (
                <SymbioteToggle
                  size="sm"
                  checked={Boolean(p.isActive)}
                  disabled={togglingId === p._id}
                  onChange={() => onToggleActive(p)}
                  ariaLabel={`Toggle availability for ${p.name}`}
                  onLabel="ON"
                  offLabel="OFF"
                />
              ) : (
                <span className={`sym-badge ${p.isActive ? 'sym-badge-forest' : 'sym-badge-neutral'}`}>
                  {p.isActive ? 'Active' : 'Inactive'}
                </span>
              )}
            </td>

            <td>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onEdit(p)}
                  className="font-mono text-[10px] uppercase tracking-wider font-bold bg-sym-forest hover:bg-sym-forest-bright border border-white/20 px-3 py-1.5 text-sym-ink transition-colors"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(p)}
                  className="font-mono text-[10px] uppercase tracking-wider font-bold bg-sym-crimson/80 hover:bg-sym-crimson border border-white/15 px-3 py-1.5 text-sym-ink transition-colors"
                >
                  Delete
                </button>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export default ProductTable;
