import { useState, useEffect, useCallback } from 'react';
import Topbar from '../components/Topbar';
import ProductTable from '../components/ProductTable';
import { adminService } from '../services/adminService';

const emptyForm = {
  name: '',
  description: '',
  category: 'electronics',
  price: '',
  compareAtPrice: '',
  stock: '',
  badge: '',
  productUrl: '',
  imageUrl: '',
  rating: 0,
  numReviews: 0,
  isFeatured: false,
  todaysDeal: false,
  isFlashSale: false,
  isActive: true,
};

const Products = () => {
  const [products, setProducts] = useState([]);
  const [selected, setSelected] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState('');
  const [imageFiles, setImageFiles] = useState([]);
  const [fetchUrl, setFetchUrl] = useState('');
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const list = await adminService.getProducts({ keyword: search });
      setProducts(list);
    } catch (err) {
      console.error(err);
      setError(err.message || 'Failed to load products');
    }
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  const importProductFromUrl = async () => {
    if (!fetchUrl.trim()) {
      alert('Please enter a product URL');
      return;
    }
    setFetchingUrl(true);
    try {
      const item = await adminService.fetchProductFromUrl(fetchUrl.trim());
      setForm((f) => ({
        ...f,
        name: item.name || f.name,
        description: item.description || f.description,
        price: item.price ?? f.price,
        productUrl: fetchUrl.trim(),
        imageUrl: item.image || f.imageUrl,
        rating: item.rating ?? f.rating,
        numReviews: item.numReviews ?? f.numReviews,
      }));
    } catch (err) {
      console.error(err);
      alert(err.message || 'Could not fetch product');
    } finally {
      setFetchingUrl(false);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setImageFiles([]);
    setFetchUrl('');
    setShowForm(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setImageFiles([]);
    setFetchUrl(p.productUrl || '');

    setForm({
      name: p.name,
      description: p.description,
      category: p.category,
      price: p.price,
      compareAtPrice: p.compareAtPrice || '',
      stock: p.stock,
      badge: p.badge || '',
      productUrl: p.productUrl || '',
      imageUrl: p.images?.[0]?.url || '',
      rating: p.rating || 0,
      numReviews: p.numReviews || 0,
      isFeatured: p.isFeatured ?? false,
      todaysDeal: p.todaysDeal ?? false,
      isFlashSale: p.isFlashSale ?? false,
      isActive: p.isActive ?? true,
    });

    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    const payload = {
      ...form,
      price: Number(form.price),
      compareAtPrice: form.compareAtPrice ? Number(form.compareAtPrice) : undefined,
      stock: Number(form.stock),
    };

    try {
      let savedProduct;
      if (editing) {
        savedProduct = await adminService.updateProduct(editing._id, payload);
      } else {
        savedProduct = await adminService.createProduct(payload);
      }

      const productId = editing ? editing._id : savedProduct._id;
      if (imageFiles.length > 0 && productId) {
        await adminService.uploadProductImages(productId, imageFiles);
      }

      setImageFiles([]);
      setShowForm(false);
      load();
    } catch (err) {
      alert(err.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p) => {
    if (!confirm(`Delete "${p.name}"?`)) return;
    try {
      await adminService.deleteProduct(p._id);
      setSelected((prev) => prev.filter((id) => id !== p._id));
      load();
    } catch (err) {
      alert(err.message || 'Delete failed');
    }
  };

  const toggleSelect = (id) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selected.length === products.length) {
      setSelected([]);
    } else {
      setSelected(products.map((p) => p._id));
    }
  };

  const deleteSelected = async () => {
    if (!window.confirm(`Delete ${selected.length} products?`)) return;

    try {
      await Promise.all(selected.map((id) => adminService.deleteProduct(id)));
      setSelected([]);
      load();
    } catch (err) {
      alert(err.message || 'Delete failed');
    }
  };

  const bulkUpdate = async (updates) => {
    if (selected.length === 0) return;

    try {
      await adminService.bulkUpdateProducts(selected, updates);
      setSelected([]);
      load();
    } catch (err) {
      alert(err.message || 'Bulk update failed');
      console.error(err);
    }
  };

  return (
    <div>
      <Topbar
        title="Products"
        action={
          <div className="flex flex-wrap gap-3">
            {selected.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={deleteSelected}
                  className="bg-red-600 text-white text-[11px] font-bold px-5 py-2.5"
                >
                  Delete Selected ({selected.length})
                </button>
                <button
                  type="button"
                  onClick={() => bulkUpdate({ isFeatured: true })}
                  className="bg-yellow-600 px-4 py-2 rounded text-xs font-semibold"
                >
                  ⭐ Feature
                </button>
                <button
                  type="button"
                  onClick={() => bulkUpdate({ todaysDeal: true })}
                  className="bg-blue-600 px-4 py-2 rounded text-xs font-semibold"
                >
                  🎯 Deal
                </button>
                <button
                  type="button"
                  onClick={() => bulkUpdate({ isFlashSale: true })}
                  className="bg-orange-600 px-4 py-2 rounded text-xs font-semibold"
                >
                  🔥 Flash
                </button>
                <button
                  type="button"
                  onClick={() => bulkUpdate({ isActive: false })}
                  className="bg-gray-600 px-4 py-2 rounded text-xs font-semibold"
                >
                  🚫 Disable
                </button>
                <button
                  type="button"
                  onClick={() => bulkUpdate({ isActive: true })}
                  className="bg-green-600 px-4 py-2 rounded text-xs font-semibold"
                >
                  ✅ Enable
                </button>
              </>
            )}

            <button
              type="button"
              onClick={openCreate}
              className="bg-white text-black text-[11px] font-bold tracking-wider uppercase px-6 py-2.5"
            >
              + Add Product
            </button>
          </div>
        }
      />

      {error && <p className="text-sm text-red-400 mb-4">{error}</p>}

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search products..."
        className="bg-white/5 border border-white/10 px-4 py-2.5 text-sm mb-6 w-full max-w-sm outline-none focus:border-accent"
      />

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
        <StatCard title="Products" value={products.length} />
        <StatCard title="In Stock" value={products.filter((p) => p.stock > 20).length} />
        <StatCard title="Low Stock" value={products.filter((p) => p.stock > 0 && p.stock <= 20).length} />
        <StatCard title="Out of Stock" value={products.filter((p) => p.stock === 0).length} />
        <StatCard title="Featured" value={products.filter((p) => p.isFeatured).length} />
        <StatCard title="Flash Sale" value={products.filter((p) => p.isFlashSale).length} />
      </div>

      <div className="bg-base-900 border border-white/5 rounded-xl p-4">
        <p className="text-white/40 mb-3">{products.length} Products</p>

        <ProductTable
          products={products}
          onEdit={openEdit}
          onDelete={handleDelete}
          selected={selected}
          toggleSelect={toggleSelect}
          toggleSelectAll={toggleSelectAll}
        />
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-6" onClick={() => setShowForm(false)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit} className="bg-base-900 border border-white/10 p-8 w-full max-w-lg max-h-[85vh] overflow-y-auto">
            <h3 className="font-display text-2xl tracking-wider mb-6">{editing ? 'Edit Product' : 'New Product'}</h3>

            <Field label="Fetch From Amazon URL">
              <div className="flex gap-2">
                <input
                  value={fetchUrl}
                  onChange={(e) => setFetchUrl(e.target.value)}
                  className="input"
                  placeholder="Paste Amazon URL..."
                />

                <button
                  type="button"
                  disabled={fetchingUrl}
                  onClick={importProductFromUrl}
                  className="bg-accent px-4 disabled:opacity-50"
                >
                  {fetchingUrl ? '...' : 'Fetch'}
                </button>
              </div>
            </Field>

            <Field label="Name">
              <input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="input" />
            </Field>
            <Field label="Description">
              <textarea required rows={3} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="input resize-none" />
            </Field>
            <Field label="Category">
              <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className="input">
                {[
                  'electronics',
                  'fashion',
                  'home-kitchen',
                  'beauty',
                  'sports-fitness',
                  'gaming',
                  'books',
                  'automotive',
                  'baby-toys',
                  'groceries',
                  'pet-supplies',
                  'office',
                  'health',
                  'jewellery',
                ].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Price (₹)">
                <input required type="number" min="0" value={form.price} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))} className="input" />
              </Field>
              <Field label="Compare At (₹)">
                <input type="number" min="0" value={form.compareAtPrice} onChange={(e) => setForm((f) => ({ ...f, compareAtPrice: e.target.value }))} className="input" />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Stock">
                <input required type="number" min="0" value={form.stock} onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value }))} className="input" />
              </Field>
              <Field label="Badge">
                <select value={form.badge} onChange={(e) => setForm((f) => ({ ...f, badge: e.target.value }))} className="input">
                  <option value="">None</option>
                  {['NEW', 'SALE', 'BESTSELLER', 'LIMITED', 'TRENDING'].map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(e) => setForm((f) => ({ ...f, isFeatured: e.target.checked }))}
                />
                Featured Product
              </label>

              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.todaysDeal}
                  onChange={(e) => setForm((f) => ({ ...f, todaysDeal: e.target.checked }))}
                />
                Today&apos;s Deal
              </label>

              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.isFlashSale}
                  onChange={(e) => setForm((f) => ({ ...f, isFlashSale: e.target.checked }))}
                />
                Flash Sale
              </label>

              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                />
                Active
              </label>
            </div>

            <Field label="Product URL">
              <input
                type="text"
                value={form.productUrl}
                onChange={(e) => setForm((f) => ({ ...f, productUrl: e.target.value }))}
                placeholder="https://www.amazon.in/dp/..."
                className="input"
              />
            </Field>

            <Field label="Image URL (optional)">
              <input
                type="text"
                value={form.imageUrl}
                onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))}
                placeholder="https://..."
                className="input"
              />
            </Field>

            <Field label="Upload Product Images (Firebase Storage, max 5MB)">
              <input
                type="file"
                multiple
                accept="image/*"
                className="input"
                onChange={(e) => setImageFiles([...e.target.files])}
              />
            </Field>

            {form.imageUrl && (
              <div className="mb-4">
                <img
                  src={form.imageUrl}
                  alt="Product Preview"
                  className="w-40 rounded-lg border border-white/10"
                />
              </div>
            )}

            <div className="flex gap-3 mt-6">
              <button type="submit" disabled={saving} className="flex-1 bg-accent hover:bg-accent-dim text-sm font-semibold py-3 disabled:opacity-50">
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Product'}
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="flex-1 border border-white/15 text-sm py-3">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <style>{`.input{width:100%;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);padding:10px 14px;font-size:13px;outline:none}.input:focus{border-color:#3b82f6}`}</style>
    </div>
  );
};

const Field = ({ label, children }) => (
  <div className="mb-4">
    <label className="block text-[10px] tracking-[0.2em] uppercase text-white/40 mb-2">{label}</label>
    {children}
  </div>
);

const StatCard = ({ title, value }) => (
  <div className="rounded-xl border border-white/10 bg-white/5 p-4 shadow-sm">
    <p className="text-xs uppercase tracking-wider text-white/50">{title}</p>
    <h2 className="mt-2 text-3xl font-bold text-white">{value}</h2>
  </div>
);

export default Products;
