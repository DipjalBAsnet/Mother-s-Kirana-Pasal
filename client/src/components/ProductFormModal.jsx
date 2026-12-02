import { useEffect, useState } from 'react';
import { getErrorMessage } from '../api/client';
import { KIRANA_CATEGORIES } from '../utils/format';

export default function ProductFormModal({
  isOpen,
  onClose,
  onSave,
  editingProduct,
  initialBarcode = '',
}) {
  const isEditing = Boolean(editingProduct);

  const [form, setForm] = useState({
    name: '',
    barcode: '',
    category: 'Rice & Grains',
    buyingPrice: '',
    sellingPrice: '',
    currentStock: '0',
    lowStockThreshold: '5',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (editingProduct) {
      setForm({
        name: editingProduct.name,
        barcode: editingProduct.barcode,
        category: editingProduct.category || 'General',
        buyingPrice: String(editingProduct.buyingPrice),
        sellingPrice: String(editingProduct.sellingPrice),
        currentStock: String(editingProduct.currentStock),
        lowStockThreshold: String(editingProduct.lowStockThreshold),
      });
    } else {
      setForm({
        name: '',
        barcode: initialBarcode,
        category: 'Rice & Grains',
        buyingPrice: '',
        sellingPrice: '',
        currentStock: '0',
        lowStockThreshold: '5',
      });
    }
  }, [isOpen, editingProduct, initialBarcode]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  // USB barcode scanners press Enter after typing digits.
  // Prevent Enter inside the barcode field from submitting an incomplete form.
  const handleBarcodeKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        name: form.name.trim(),
        barcode: form.barcode.trim(),
        category: form.category.trim() || 'General',
        buyingPrice: Number(form.buyingPrice),
        sellingPrice: Number(form.sellingPrice),
        lowStockThreshold: Number(form.lowStockThreshold),
      };

      // Only send opening stock when creating a new product;
      // existing product stock must be changed via StockMovement records.
      if (!isEditing) {
        payload.currentStock = Number(form.currentStock);
      }

      await onSave(payload, editingProduct?._id);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/60 backdrop-blur-xs px-4 py-6 overflow-y-auto">
      <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-amber-200 overflow-hidden">
        <div className="bg-gradient-to-r from-emerald-700 to-teal-700 px-6 py-4 flex items-center justify-between text-white">
          <div>
            <h2 className="text-lg font-bold">
              {isEditing ? 'Edit Kirana Item' : 'Add New Kirana Item'}
            </h2>
            <p className="text-xs text-emerald-100">
              Enter product details and prices in Nepali Rupees (Rs.)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white text-2xl leading-none cursor-pointer"
          >
            &times;
          </button>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Product Name
                </label>
                <input
                  name="name"
                  type="text"
                  required
                  value={form.name}
                  onChange={handleChange}
                  placeholder="e.g. Wai Wai Chicken 75g / Jeera Masino Rice 5kg"
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Barcode
                </label>
                <input
                  name="barcode"
                  type="text"
                  required
                  value={form.barcode}
                  onChange={handleChange}
                  onKeyDown={handleBarcodeKeyDown}
                  placeholder="Scan or type barcode"
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg font-mono text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Category
                </label>
                <select
                  name="category"
                  value={form.category}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {KIRANA_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Buying Price (Rs.)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-sm font-semibold text-slate-500">
                    Rs.
                  </span>
                  <input
                    name="buyingPrice"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={form.buyingPrice}
                    onChange={handleChange}
                    placeholder="18.00"
                    className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Selling Price (Rs.)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-sm font-semibold text-slate-500">
                    Rs.
                  </span>
                  <input
                    name="sellingPrice"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={form.sellingPrice}
                    onChange={handleChange}
                    placeholder="20.00"
                    className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  {isEditing ? 'Current Stock (Read-only)' : 'Opening Stock'}
                </label>
                <input
                  name="currentStock"
                  type="number"
                  min="0"
                  disabled={isEditing}
                  value={form.currentStock}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Low Stock Alert At
                </label>
                <input
                  name="lowStockThreshold"
                  type="number"
                  min="0"
                  value={form.lowStockThreshold}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg shadow-sm cursor-pointer"
              >
                {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Add to Shop'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
