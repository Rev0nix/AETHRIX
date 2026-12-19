import { useState } from "react";
import { adminService } from "../services/adminService";

export default function AutoImport() {
  const [query, setQuery] = useState("");
  const [productUrl, setProductUrl] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [importingUrl, setImportingUrl] = useState("");

  const searchProducts = async (e) => {
    e?.preventDefault();
    if (!query.trim()) {
      alert("Please enter a search term");
      return;
    }

    try {
      setLoading(true);
      const list = await adminService.searchAmazonProducts(query.trim());
      setResults(list || []);
    } catch (err) {
      alert(err.message || "Search failed");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const importProduct = async (url) => {
    if (!url?.trim()) {
      alert("Please paste a valid Amazon product URL");
      return;
    }

    try {
      setImportingUrl(url);
      const res = await adminService.importAmazonProduct(url.trim());
      alert(res.message || "Product Imported Successfully!");
    } catch (err) {
      alert(err.message || "Import Failed");
    } finally {
      setImportingUrl("");
    }
  };

  return (
    <div className="p-8">
      <div className="mb-10">
        <h1 className="text-4xl font-bold">Universal Product Import</h1>
        <p className="text-white/60 mt-2">
          Import products directly into your AETHRIX catalog from Amazon.
        </p>
      </div>

      <div className="mb-10 rounded-2xl border border-white/10 bg-white/5 p-6">
        <h2 className="text-xl font-semibold mb-5">Import Using Product URL</h2>

        <div className="flex gap-4">
          <input
            value={productUrl}
            onChange={(e) => setProductUrl(e.target.value)}
            placeholder="Paste Amazon product URL (with /dp/ASIN)..."
            className="flex-1 rounded-lg border border-white/10 bg-black px-4 py-3"
          />

          <button
            type="button"
            disabled={Boolean(importingUrl)}
            onClick={() => importProduct(productUrl)}
            className="bg-blue-600 hover:bg-blue-700 px-6 rounded-lg disabled:opacity-50"
          >
            {importingUrl === productUrl ? "Importing..." : "Import"}
          </button>
        </div>

        <div className="flex flex-wrap gap-3 mt-5 text-sm text-white/60">
          <span>🟡 Amazon (Live)</span>
          <span className="opacity-40">🔵 Flipkart (Coming soon)</span>
          <span className="opacity-40">🟣 Myntra (Coming soon)</span>
          <span className="opacity-40">⚫ Ajio (Coming soon)</span>
        </div>
      </div>

      <form onSubmit={searchProducts} className="flex gap-3 mb-8">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Amazon India products..."
          className="bg-black border border-white/20 p-3 rounded w-96"
        />

        <button type="submit" disabled={loading} className="bg-blue-600 px-5 rounded disabled:opacity-50">
          {loading ? "Searching..." : "Search"}
        </button>
      </form>

      <div className="grid md:grid-cols-3 gap-6">
        {results.map((item) => {
          const itemUrl = `https://www.amazon.in/dp/${item.asin}`;
          return (
            <div
              key={item.asin}
              className="border border-white/10 rounded-xl p-4 bg-white/5"
            >
              <img
                src={item.image}
                alt={item.title || ""}
                className="h-56 w-full object-cover rounded"
              />

              <h2 className="mt-4 font-bold">{item.title}</h2>

              <p className="text-green-400 mt-2">
                {item.price?.value ? `₹${item.price.value}` : "Price unavailable"}
              </p>

              <button
                type="button"
                disabled={Boolean(importingUrl)}
                onClick={() => importProduct(itemUrl)}
                className="bg-green-600 hover:bg-green-700 px-4 py-2 rounded mt-4 disabled:opacity-50"
              >
                {importingUrl === itemUrl ? "Importing..." : "Import Product"}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
