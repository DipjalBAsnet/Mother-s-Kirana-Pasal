import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import api, { getErrorMessage } from '../api/client';
import ProductFormModal from '../components/ProductFormModal';
import { formatRs } from '../utils/format';

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [error, setError] = useState('');

  // Two-slide view: 'scan' (Slide 1) and 'stock' (Slide 2: Existing Stock)
  const [activeSlide, setActiveSlide] = useState('scan');

  // Barcode scanner lookup state
  const [scanInput, setScanInput] = useState('');
  const [scanResult, setScanResult] = useState(null);
  const [scanNotFoundBarcode, setScanNotFoundBarcode] = useState('');
  const [scanning, setScanning] = useState(false);
  const scanInputRef = useRef(null);

  // Add/Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [prefillBarcode, setPrefillBarcode] = useState('');

  const fetchProducts = useCallback(async (searchTerm = '') => {
    setLoading(true);
    setError('');
    try {
      const params = searchTerm.trim() ? { search: searchTerm.trim() } : {};
      const { data } = await api.get('/products', { params });
      setProducts(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts(search);
  }, [fetchProducts, search]);

  useEffect(() => {
    if (activeSlide === 'scan') {
      scanInputRef.current?.focus();
    }
  }, [activeSlide]);

  // Summary metrics for the Kirana shop header
  const stats = useMemo(() => {
    const totalItems = products.length;
    const totalUnits = products.reduce((sum, p) => sum + (p.currentStock || 0), 0);
    const lowStockCount = products.filter(
      (p) => p.currentStock <= p.lowStockThreshold
    ).length;
    const stockValue = products.reduce(
      (sum, p) => sum + (p.buyingPrice || 0) * (p.currentStock || 0),
      0
    );
    return { totalItems, totalUnits, lowStockCount, stockValue };
  }, [products]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.category || 'General')));
    return ['All', ...unique];
  }, [products]);

  const visibleProducts = useMemo(() => {
    if (selectedCategory === 'All') return products;
    return products.filter((p) => (p.category || 'General') === selectedCategory);
  }, [products, selectedCategory]);

  // Handles USB barcode scanner input (digits + Enter)
  const handleBarcodeLookup = async (e) => {
    e.preventDefault();
    const barcode = scanInput.trim();
    if (!barcode) return;

    setScanning(true);
    setScanResult(null);
    setScanNotFoundBarcode('');

    try {
      const { data } = await api.get(`/products/barcode/${encodeURIComponent(barcode)}`);
      setScanResult(data);
      setScanInput('');
    } catch (err) {
      if (err?.response?.status === 404) {
        setScanNotFoundBarcode(barcode);
      } else {
        setError(getErrorMessage(err));
      }
    } finally {
      setScanning(false);
      scanInputRef.current?.focus();
    }
  };

  const handleOpenAdd = (barcode = '') => {
    setEditingProduct(null);
    setPrefillBarcode(barcode);
    setModalOpen(true);
  };

  const handleOpenEdit = (product) => {
    setEditingProduct(product);
    setPrefillBarcode('');
    setModalOpen(true);
  };

  const handleSaveProduct = async (payload, productId) => {
    if (productId) {
      const { data } = await api.put(`/products/${productId}`, payload);
      setProducts((prev) => prev.map((p) => (p._id === productId ? data : p)));
      if (scanResult?._id === productId) setScanResult(data);
    } else {
      const { data } = await api.post('/products', payload);
      setProducts((prev) => [data, ...prev]);
      setScanNotFoundBarcode('');
      setScanResult(data);
      setScanInput('');
    }
  };

  const handleDelete = async (product) => {
    if (!window.confirm(`Delete "${product.name}" from your Kirana catalog?`)) return;
    try {
      await api.delete(`/products/${product._id}`);
      setProducts((prev) => prev.filter((p) => p._id !== product._id));
      if (scanResult?._id === product._id) setScanResult(null);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#FAF6F0]">
      <div className="max-w-6xl mx-auto px-4 py-7 space-y-6">
        {/* Top Kirana Banner + Quick Action */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-emerald-950">
              Kirana Store Inventory
            </h1>
            <p className="text-sm text-slate-600">
              Scan barcodes for instant price checks or switch to Existing Stock.
            </p>
          </div>
          <button
            onClick={() => handleOpenAdd('')}
            className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-emerald-950 text-sm font-bold rounded-xl shadow-sm transition-colors cursor-pointer"
          >
            + Add New Item
          </button>
        </div>

        {/* Summary Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-white rounded-xl border border-emerald-100 p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
              Total Products
            </p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {stats.totalItems}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-teal-100 p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
              Stock Units
            </p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {stats.totalUnits}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-amber-200 p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
              Stock Value (Cost)
            </p>
            <p className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">
              {formatRs(stats.stockValue)}
            </p>
          </div>
          <div
            onClick={() => setActiveSlide('stock')}
            className={`rounded-xl border p-4 shadow-xs cursor-pointer transition-colors ${
              stats.lowStockCount > 0
                ? 'bg-rose-50 border-rose-200 hover:bg-rose-100/70'
                : 'bg-white border-emerald-100 hover:bg-emerald-50/40'
            }`}
          >
            <p
              className={`text-xs font-semibold uppercase tracking-wide ${
                stats.lowStockCount > 0 ? 'text-rose-700' : 'text-emerald-700'
              }`}
            >
              Low Stock Alerts
            </p>
            <p
              className={`text-2xl font-extrabold mt-1 ${
                stats.lowStockCount > 0 ? 'text-rose-700' : 'text-slate-900'
              }`}
            >
              {stats.lowStockCount}
            </p>
          </div>
        </div>

        {/* Slide Switcher */}
        <div className="bg-white p-1.5 rounded-xl border border-emerald-200 inline-flex gap-1.5 shadow-xs">
          <button
            type="button"
            onClick={() => setActiveSlide('scan')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
              activeSlide === 'scan'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'text-slate-600 hover:bg-emerald-50'
            }`}
          >
            1. Barcode Scan &amp; Lookup
          </button>
          <button
            type="button"
            onClick={() => setActiveSlide('stock')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer ${
              activeSlide === 'stock'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'text-slate-600 hover:bg-emerald-50'
            }`}
          >
            <span>2. Existing Stock</span>
            <span
              className={`text-xs px-2 py-0.5 rounded-full ${
                activeSlide === 'stock'
                  ? 'bg-amber-400 text-emerald-950 font-bold'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {products.length}
            </span>
          </button>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {error}
          </div>
        )}

        {/* SLIDE 1: Barcode Scan & Lookup */}
        {activeSlide === 'scan' && (
          <div className="bg-white rounded-2xl border border-emerald-200 p-6 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-emerald-950">
                  Quick Barcode Scanner
                </h2>
                <p className="text-sm text-slate-500">
                  Scan any Kirana item with your USB scanner (or type digits + Enter).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSlide('stock')}
                className="text-sm font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer self-start sm:self-auto"
              >
                Go to Existing Stock &rarr;
              </button>
            </div>

            <form onSubmit={handleBarcodeLookup} className="flex flex-col sm:flex-row gap-3">
              <input
                ref={scanInputRef}
                type="text"
                autoFocus
                value={scanInput}
                onChange={(e) => setScanInput(e.target.value)}
                placeholder="Scan barcode or type digits + Enter..."
                className="flex-1 px-4 py-3 border-2 border-emerald-200 rounded-xl font-mono text-base bg-emerald-50/30 focus:bg-white focus:outline-none focus:border-emerald-600"
              />
              <button
                type="submit"
                disabled={scanning}
                className="px-6 py-3 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold rounded-xl shadow-sm cursor-pointer"
              >
                {scanning ? 'Checking...' : 'Lookup Item'}
              </button>
            </form>

            {scanResult && (
              <div className="p-5 rounded-xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-600 text-white">
                      {scanResult.category}
                    </span>
                    <span className="font-mono text-xs text-slate-500">
                      #{scanResult.barcode}
                    </span>
                  </div>
                  <p className="font-extrabold text-slate-900 text-xl">
                    {scanResult.name}
                  </p>
                  <div className="flex flex-wrap gap-4 text-sm pt-1">
                    <span className="text-slate-700">
                      Sell:{' '}
                      <strong className="text-emerald-800">
                        {formatRs(scanResult.sellingPrice)}
                      </strong>
                    </span>
                    <span className="text-slate-600">
                      Buy: <strong>{formatRs(scanResult.buyingPrice)}</strong>
                    </span>
                    <span className="text-slate-700">
                      In Stock:{' '}
                      <strong
                        className={
                          scanResult.currentStock <= scanResult.lowStockThreshold
                            ? 'text-rose-600'
                            : 'text-emerald-700'
                        }
                      >
                        {scanResult.currentStock} units
                      </strong>
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleOpenEdit(scanResult)}
                    className="px-4 py-2 text-sm font-semibold bg-white border border-emerald-300 text-emerald-900 rounded-lg hover:bg-emerald-50 cursor-pointer"
                  >
                    Edit Item
                  </button>
                  <button
                    onClick={() => setScanResult(null)}
                    className="px-3 py-2 text-sm text-slate-500 hover:text-slate-700 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}

            {scanNotFoundBarcode && (
              <div className="p-5 rounded-xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <p className="text-sm text-amber-950">
                  No Kirana item found for barcode{' '}
                  <span className="font-mono font-bold">{scanNotFoundBarcode}</span>.
                </p>
                <button
                  onClick={() => handleOpenAdd(scanNotFoundBarcode)}
                  className="px-4 py-2 text-sm font-bold bg-amber-500 hover:bg-amber-600 text-emerald-950 rounded-lg cursor-pointer"
                >
                  + Add Item with Barcode
                </button>
              </div>
            )}
          </div>
        )}

        {/* SLIDE 2: Existing Stock */}
        {activeSlide === 'stock' && (
          <div className="bg-[#F5EDE2] rounded-2xl border border-[#DFCBB5] shadow-sm overflow-hidden">
            <div className="p-4 border-b border-[#DFCBB5] space-y-3 bg-[#EDE0D0]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search existing stock by name, barcode, or category..."
                  className="w-full sm:max-w-md px-3.5 py-2 border border-[#D4BEA6] bg-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => setActiveSlide('scan')}
                  className="text-sm font-semibold text-emerald-800 hover:text-emerald-900 cursor-pointer self-start sm:self-auto"
                >
                  &larr; Back to Scanner
                </button>
              </div>

              {/* Category Filter Pills */}
              <div className="flex flex-wrap gap-1.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                      selectedCategory === cat
                        ? 'bg-emerald-700 text-white'
                        : 'bg-white border border-[#D4BEA6] text-stone-700 hover:bg-[#FAF6F0]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#E6D5C1] border-b border-[#DFCBB5] text-xs font-bold uppercase text-stone-800">
                    <th className="py-3.5 px-4">Product</th>
                    <th className="py-3.5 px-4">Barcode</th>
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4 text-right">Buy Price</th>
                    <th className="py-3.5 px-4 text-right">Sell Price</th>
                    <th className="py-3.5 px-4 text-right">Stock</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4D4C3] text-sm">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        Loading existing stock...
                      </td>
                    </tr>
                  ) : visibleProducts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        No products in stock yet. Click &ldquo;+ Add New Item&rdquo; to
                        add your first Kirana product.
                      </td>
                    </tr>
                  ) : (
                    visibleProducts.map((product) => {
                      const isOut = product.currentStock === 0;
                      const isLow = product.currentStock <= product.lowStockThreshold;
                      return (
                        <tr key={product._id} className="hover:bg-[#EDE1D2]">
                          <td className="py-3.5 px-4 font-semibold text-slate-900">
                            {product.name}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                            {product.barcode}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-900">
                              {product.category}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right text-slate-600">
                            {formatRs(product.buyingPrice)}
                          </td>
                          <td className="py-3.5 px-4 text-right font-semibold text-emerald-800">
                            {formatRs(product.sellingPrice)}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                isOut
                                  ? 'bg-rose-100 text-rose-700'
                                  : isLow
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {product.currentStock}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right space-x-3 whitespace-nowrap">
                            <button
                              onClick={() => handleOpenEdit(product)}
                              className="text-emerald-700 hover:underline font-semibold cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDelete(product)}
                              className="text-rose-600 hover:underline font-semibold cursor-pointer"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <ProductFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveProduct}
        editingProduct={editingProduct}
        initialBarcode={prefillBarcode}
      />
    </div>
  );
}
