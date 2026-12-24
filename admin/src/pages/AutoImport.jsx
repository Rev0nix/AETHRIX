import { useState } from 'react';
import Topbar from '../components/Topbar';
import { adminService } from '../services/adminService';

export default function AutoImport() {
  const [query, setQuery] = useState('');
  const [productUrl, setProductUrl] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [importingUrl, setImportingUrl] = useState('');

  const searchProducts = async (e) => {
    e?.preventDefault();
    if (!query.trim()) {
      alert('Please enter a search term');
      return;
    }

    try {
      setLoading(true);
      const list = await adminService.searchAmazonProducts(query.trim());
      setResults(list || []);
    } catch (err) {
      alert(err.message || 'Search failed');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const importProduct = async (url) => {
    if (!url?.trim()) {
      alert('Please paste a valid Amazon product URL');
      return;
    }

    try {
      setImportingUrl(url);
      const res = await adminService.importAmazonProduct(url.trim());
      alert(res.message || 'Product Imported Successfully!');
    } catch (err) {
      alert(err.message || 'Import Failed');
    } finally {
      setImportingUrl('');
    }
  };

  return (
    <div>
      <Topbar title="Auto Import" subtitle="Catalog Ingestion" />

      <div className="sym-panel-gloss sym-corner-marks p-6 mb-8">
        <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-[#7cc09e] font-bold mb-4">
          Import Using Product URL
        </h2>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            value={productUrl}
            aria-label="Amazon product URL"
            onChange={(e) => setProductUrl(e.target.value)}
            placeholder="Paste Amazon product URL (with /dp/ASIN)..."
            className="sym-input flex-1"
          />
          <button
            type="button"
            disabled={Boolean(importingUrl)}
            onClick={() => importProduct(productUrl)}
            className="btn-primary shrink-0"
          >
            {importingUrl === productUrl ? 'Importing...' : 'Import →'}
          </button>
        </div>

        <div className="flex flex-wrap gap-2 mt-5">
          <span className="sym-badge sym-badge-forest">Amazon (Live)</span>
          <span className="sym-badge sym-badge-neutral">Flipkart (Planned)</span>
          <span className="sym-badge sym-badge-neutral">Myntra (Planned)</span>
          <span className="sym-badge sym-badge-neutral">Ajio (Planned)</span>
        </div>
      </div>

      <form onSubmit={searchProducts} className="flex flex-col sm:flex-row gap-3 mb-8 max-w-xl">
        <input
          value={query}
          aria-label="Search Amazon India products"
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Amazon India products..."
          className="sym-input flex-1"
        />
        <button type="submit" disabled={loading} className="btn-outline shrink-0">
          {loading ? 'Searching...' : 'Search'}
        </button>
      </form>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {results.map((item) => {
          const itemUrl = `https://www.amazon.in/dp/${item.asin}`;
          return (
            <div key={item.asin} className="sym-panel p-4 flex flex-col">
              <div className="h-52 bg-sym-ink border border-white/15 overflow-hidden flex items-center justify-center">
                <img src={item.image} alt={item.title || ''} className="h-full w-full object-contain p-2" />
              </div>
              <h3 className="mt-4 font-semibold text-sm text-sym-ink line-clamp-2">{item.title}</h3>
              <p className="font-mono text-[#7cc09e] font-bold mt-2">
                {item.price?.value ? `₹${item.price.value}` : 'Price unavailable'}
              </p>
              <button
                type="button"
                disabled={Boolean(importingUrl)}
                onClick={() => importProduct(itemUrl)}
                className="btn-primary mt-auto w-full py-2.5"
                style={{ marginTop: '1rem' }}
              >
                {importingUrl === itemUrl ? 'Importing...' : 'Import Product'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
