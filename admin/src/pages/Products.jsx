import { useState, useEffect, useCallback } from 'react';
import Topbar from '../components/Topbar';
import StatCard from '../components/StatCard';
import ProductTable from '../components/ProductTable';
import SymbioteToggle from '../components/SymbioteToggle';
import { adminService } from '../services/adminService';
import {
  PRODUCT_IMAGE_ACCEPT,
  validateProductImageFiles,
  getProductImageUrl,
  getProductImageKey,
  getProductImageProviderLabel,
} from '../utils/productImages';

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
  const [existingImages, setExistingImages] = useState([]);
  const [imageFiles, setImageFiles] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);
  const [imageError, setImageError] = useState('');
  const [uploadProgress, setUploadProgress] = useState(null);
  const [deletingImageKey, setDeletingImageKey] = useState('');
  const [fetchUrl, setFetchUrl] = useState('');
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState('');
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

  useEffect(() => {
    if (!imageFiles || imageFiles.length === 0 || typeof URL?.createObjectURL !== 'function') {
      setImagePreviews([]);
      return undefined;
    }
    const previews = imageFiles.map((file) => ({
      name: file.name,
      size: file.size,
      previewUrl: URL.createObjectURL(file),
    }));
    setImagePreviews(previews);
    return () => {
      previews.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, [imageFiles]);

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
    setExistingImages([]);
    setImageFiles([]);
    setImageError('');
    setUploadProgress(null);
    setDeletingImageKey('');
    setFetchUrl('');
    setShowForm(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setExistingImages(Array.isArray(p.images) ? p.images : []);
    setImageFiles([]);
    setImageError('');
    setUploadProgress(null);
    setDeletingImageKey('');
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
      imageUrl: getProductImageUrl(p.images?.[0]),
      rating: p.rating || 0,
      numReviews: p.numReviews || 0,
      isFeatured: p.isFeatured ?? false,
      todaysDeal: p.todaysDeal ?? false,
      isFlashSale: p.isFlashSale ?? false,
      isActive: p.isActive ?? true,
    });

    setShowForm(true);
  };

  const handleImageFilesChange = (e) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length === 0) {
      setImageFiles([]);
      setImageError('');
      return;
    }
    try {
      validateProductImageFiles(selectedFiles);
      setImageFiles(selectedFiles);
      setImageError('');
    } catch (err) {
      setImageFiles([]);
      setImageError(err.message || 'Invalid image file selected');
      e.target.value = '';
    }
  };

  const handleDeleteExistingImage = async (img, index) => {
    if (!editing?._id || saving || deletingImageKey) return;
    if (!window.confirm('Remove this image from the product?')) return;

    const key = getProductImageKey(img, index);
    const removedUrl = getProductImageUrl(img);
    setDeletingImageKey(key);
    setImageError('');

    try {
      const nextImages = await adminService.deleteProductImage(editing._id, img);
      setExistingImages(nextImages);
      setEditing((prev) => (prev ? { ...prev, images: nextImages } : prev));
      setForm((f) =>
        f.imageUrl === removedUrl ? { ...f, imageUrl: getProductImageUrl(nextImages[0]) } : f
      );
      load();
    } catch (err) {
      setImageError(err.message || 'Failed to remove image');
    } finally {
      setDeletingImageKey('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving || deletingImageKey) return;
    setSaving(true);
    setImageError('');
    setUploadProgress(null);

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
        setEditing(savedProduct);
        setExistingImages(Array.isArray(savedProduct.images) ? savedProduct.images : []);
      }

      const productId = savedProduct?._id || editing?._id;
      if (imageFiles.length > 0 && productId) {
        const updatedImages = await adminService.uploadProductImages(productId, imageFiles, {
          alt: payload.name,
          onProgress: setUploadProgress,
        });
        setExistingImages(updatedImages);
        setEditing((prev) => (prev ? { ...prev, images: updatedImages } : prev));
        setForm((f) => ({ ...f, imageUrl: getProductImageUrl(updatedImages[0]) || f.imageUrl }));
      }

      setImageFiles([]);
      setShowForm(false);
      load();
    } catch (err) {
      const msg = err.message || 'Save failed';
      setImageError(msg);
      load();
      alert(msg);
    } finally {
      setUploadProgress(null);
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

  const handleToggleActive = async (p) => {
    if (togglingId) return;
    setTogglingId(p._id);
    try {
      await adminService.bulkUpdateProducts([p._id], { isActive: !p.isActive });
      await load();
    } catch (err) {
      alert(err.message || 'Could not update product availability');
    } finally {
      setTogglingId('');
    }
  };

  const toggleSelect = (id) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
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
        subtitle="Catalog Inventory"
        action={
          <div className="flex flex-wrap gap-2">
            {selected.length > 0 && (
              <>
                <button type="button" onClick={deleteSelected} className="sym-btn-crimson py-2 px-4">
                  Delete ({selected.length})
                </button>
                <button type="button" onClick={() => bulkUpdate({ isFeatured: true })} className="btn-outline py-2 px-3">
                  Feature
                </button>
                <button type="button" onClick={() => bulkUpdate({ todaysDeal: true })} className="btn-outline py-2 px-3">
                  Deal
                </button>
                <button type="button" onClick={() => bulkUpdate({ isFlashSale: true })} className="btn-outline py-2 px-3">
                  Flash
                </button>
                <button type="button" onClick={() => bulkUpdate({ isActive: false })} className="btn-outline py-2 px-3">
                  Disable
                </button>
                <button type="button" onClick={() => bulkUpdate({ isActive: true })} className="btn-outline py-2 px-3">
                  Enable
                </button>
              </>
            )}

            <button type="button" onClick={openCreate} className="btn-primary py-2.5 px-5">
              + Add Product
            </button>
          </div>
        }
      />

      {error && (
        <div className="sym-badge sym-badge-crimson py-2 px-3 mb-5 normal-case tracking-normal text-xs">
          {error}
        </div>
      )}

      <input
        value={search}
        aria-label="Search products"
        onChange={(e) => setSearch(e.target.value)}
        placeholder="SEARCH PRODUCTS, SKU, CATEGORY..."
        className="sym-input font-mono text-xs mb-6 max-w-sm"
      />

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-6">
        <StatCard label="Products" value={products.length} />
        <StatCard label="In Stock" value={products.filter((p) => p.stock > 20).length} />
        <StatCard label="Low Stock" value={products.filter((p) => p.stock > 0 && p.stock <= 20).length} />
        <StatCard label="Out" value={products.filter((p) => p.stock === 0).length} accent="crimson" />
        <StatCard label="Featured" value={products.filter((p) => p.isFeatured).length} />
        <StatCard label="Flash Sale" value={products.filter((p) => p.isFlashSale).length} accent="crimson" />
      </div>

      <div className="sym-panel overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/15 bg-sym-surface flex justify-between items-center">
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-sym-muted">
            {products.length} Products
          </span>
        </div>

        <ProductTable
          products={products}
          onEdit={openEdit}
          onDelete={handleDelete}
          onToggleActive={handleToggleActive}
          togglingId={togglingId}
          selected={selected}
          toggleSelect={toggleSelect}
          toggleSelectAll={toggleSelectAll}
        />
      </div>

      {showForm && (
        <div
          className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 sm:p-6"
          onClick={() => {
            if (!saving && !deletingImageKey) setShowForm(false);
          }}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmit}
            className="sym-panel-gloss sym-corner-marks shadow-[8px_8px_0_#2D493B] p-6 sm:p-8 w-full max-w-xl max-h-[88vh] overflow-y-auto"
          >
            <h3 className="font-display text-3xl tracking-[0.1em] mb-6 pb-3 border-b border-white/15">
              {editing ? 'Edit Product' : 'New Product'}
            </h3>

            <Field label="Fetch From Amazon URL">
              <div className="flex gap-2">
                <input
                  value={fetchUrl}
                  onChange={(e) => setFetchUrl(e.target.value)}
                  className="sym-input"
                  placeholder="Paste Amazon URL..."
                />
                <button
                  type="button"
                  disabled={fetchingUrl}
                  onClick={importProductFromUrl}
                  className="btn-primary px-4 py-2 shrink-0"
                >
                  {fetchingUrl ? '...' : 'Fetch'}
                </button>
              </div>
            </Field>

            <Field label="Name">
              <input
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="sym-input"
              />
            </Field>
            <Field label="Description">
              <textarea
                required
                rows={3}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                className="sym-textarea resize-none"
              />
            </Field>
            <Field label="Category">
              <select
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className="sym-select"
              >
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Price (₹)">
                <input
                  required
                  type="number"
                  min="0"
                  value={form.price}
                  onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                  className="sym-input font-mono"
                />
              </Field>
              <Field label="Compare At (₹)">
                <input
                  type="number"
                  min="0"
                  value={form.compareAtPrice}
                  onChange={(e) => setForm((f) => ({ ...f, compareAtPrice: e.target.value }))}
                  className="sym-input font-mono"
                />
              </Field>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Stock">
                <input
                  required
                  type="number"
                  min="0"
                  value={form.stock}
                  onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value }))}
                  className="sym-input font-mono"
                />
              </Field>
              <Field label="Badge">
                <select
                  value={form.badge}
                  onChange={(e) => setForm((f) => ({ ...f, badge: e.target.value }))}
                  className="sym-select"
                >
                  <option value="">None</option>
                  {['NEW', 'SALE', 'BESTSELLER', 'LIMITED', 'TRENDING'].map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </Field>
            </div>

            {/* Symbiote Toggles for Product Availability & Flags */}
            <div className="sym-panel p-4 mb-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SymbioteToggle
                id="prod-featured"
                size="sm"
                checked={form.isFeatured}
                onChange={(next) => setForm((f) => ({ ...f, isFeatured: next }))}
                label="Featured Product"
              />
              <SymbioteToggle
                id="prod-deal"
                size="sm"
                checked={form.todaysDeal}
                onChange={(next) => setForm((f) => ({ ...f, todaysDeal: next }))}
                label="Today's Deal"
              />
              <SymbioteToggle
                id="prod-flash"
                size="sm"
                checked={form.isFlashSale}
                onChange={(next) => setForm((f) => ({ ...f, isFlashSale: next }))}
                label="Flash Sale"
              />
              <SymbioteToggle
                id="prod-active"
                size="sm"
                checked={form.isActive}
                onChange={(next) => setForm((f) => ({ ...f, isActive: next }))}
                label="Active (Visible)"
              />
            </div>

            <Field label="Product URL">
              <input
                type="text"
                value={form.productUrl}
                onChange={(e) => setForm((f) => ({ ...f, productUrl: e.target.value }))}
                placeholder="https://www.amazon.in/dp/..."
                className="sym-input"
              />
            </Field>

            <Field label="Image URL (optional)">
              <input
                type="text"
                value={form.imageUrl}
                onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))}
                placeholder="https://..."
                className="sym-input"
              />
            </Field>

            <Field label="Upload Product Images (JPEG, PNG, WebP — max 5MB)">
              <input
                type="file"
                multiple
                accept={PRODUCT_IMAGE_ACCEPT}
                disabled={saving}
                className="sym-input disabled:opacity-50"
                onChange={handleImageFilesChange}
              />
              {imageError && <p className="mt-2 font-mono text-xs text-sym-crimson">{imageError}</p>}
              {uploadProgress && (
                <p className="mt-2 font-mono text-xs text-[#7cc09e]">
                  Uploading image{' '}
                  {Math.min(uploadProgress.completed + (uploadProgress.stage === 'uploading' ? 1 : 0), uploadProgress.total)}{' '}
                  of {uploadProgress.total}: {uploadProgress.fileName}
                </p>
              )}
            </Field>

            {imagePreviews.length > 0 && (
              <div className="mb-4">
                <p className="sym-label">Selected For Upload ({imagePreviews.length})</p>
                <div className="flex flex-wrap gap-3">
                  {imagePreviews.map((item) => (
                    <div key={item.previewUrl} className="w-24 sym-panel p-1.5">
                      <img src={item.previewUrl} alt={item.name} className="w-full h-20 object-cover" />
                      <p className="mt-1 truncate font-mono text-[10px] text-sym-muted">{item.name}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {existingImages.length > 0 && (
              <div className="mb-4">
                <p className="sym-label">Existing Product Images ({existingImages.length})</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {existingImages.map((img, index) => {
                    const imgKey = getProductImageKey(img, index);
                    const imgUrl = getProductImageUrl(img);
                    const provider = getProductImageProviderLabel(img);
                    const isDeleting = deletingImageKey === imgKey;
                    return (
                      <div key={imgKey} className="sym-panel p-2 flex flex-col gap-2">
                        {imgUrl ? (
                          <img
                            src={imgUrl}
                            alt={(typeof img === 'object' && img.alt) || form.name || 'Product'}
                            className="w-full h-24 object-cover bg-sym-ink"
                          />
                        ) : (
                          <div className="w-full h-24 bg-sym-charcoal flex items-center justify-center font-mono text-[10px] text-sym-dim">
                            No Preview
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[9px] uppercase tracking-wider text-sym-muted">
                            {provider}
                          </span>
                          <button
                            type="button"
                            disabled={saving || Boolean(deletingImageKey)}
                            onClick={() => handleDeleteExistingImage(img, index)}
                            className="font-mono text-[10px] uppercase text-sym-crimson hover:underline disabled:opacity-40"
                          >
                            {isDeleting ? 'Removing...' : 'Remove'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {form.imageUrl && existingImages.length === 0 && (
              <div className="mb-4">
                <img src={form.imageUrl} alt="Product Preview" className="w-40 border border-white/20 bg-sym-ink" />
              </div>
            )}

            <div className="flex gap-3 mt-6 pt-4 border-t border-white/15">
              <button
                type="submit"
                disabled={saving || Boolean(deletingImageKey)}
                className="btn-primary flex-1"
              >
                {saving
                  ? uploadProgress
                    ? 'Uploading Images...'
                    : 'Saving...'
                  : editing
                    ? 'Save Changes'
                    : 'Create Product'}
              </button>
              <button
                type="button"
                disabled={saving || Boolean(deletingImageKey)}
                onClick={() => setShowForm(false)}
                className="btn-outline flex-1"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

const Field = ({ label, children }) => (
  <div className="mb-4">
    <label className="sym-label">{label}</label>
    {children}
  </div>
);

export default Products;
