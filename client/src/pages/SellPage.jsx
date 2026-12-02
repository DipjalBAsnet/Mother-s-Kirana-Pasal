import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import api, { getErrorMessage } from '../api/client';
import { formatRs } from '../utils/format';

export default function SellPage() {
  const [barcodeInput, setBarcodeInput] = useState('');
  const [cart, setCart] = useState([]);
  const [lookingUp, setLookingUp] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [error, setError] = useState('');
  const [lastSale, setLastSale] = useState(null);

  const barcodeRef = useRef(null);
  // Synchronous guard so rapid F2 / Ctrl+Enter presses cannot fire duplicate checkouts
  const checkingOutRef = useRef(false);

  const focusScanner = useCallback(() => {
    setTimeout(() => {
      barcodeRef.current?.focus();
    }, 0);
  }, []);

  useEffect(() => {
    focusScanner();
  }, [focusScanner]);

  const grandTotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  }, [cart]);

  const totalUnits = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.quantity, 0);
  }, [cart]);

  const handleScanSubmit = async (e) => {
    e.preventDefault();
    const barcode = barcodeInput.trim();
    if (!barcode || lookingUp) return;

    setLookingUp(true);
    setError('');
    setLastSale(null);

    try {
      const { data: product } = await api.get(
        `/products/barcode/${encodeURIComponent(barcode)}`
      );

      if (product.currentStock <= 0) {
        setError(`"${product.name}" is out of stock (0 available).`);
        setBarcodeInput('');
        return;
      }

      setCart((prev) => {
        const existing = prev.find((item) => item.productId === product._id);
        if (existing) {
          if (existing.quantity + 1 > product.currentStock) {
            setError(
              `Cannot sell more than ${product.currentStock} units of "${product.name}".`
            );
            return prev;
          }
          return prev.map((item) =>
            item.productId === product._id
              ? { ...item, quantity: item.quantity + 1, currentStock: product.currentStock }
              : item
          );
        }

        return [
          ...prev,
          {
            productId: product._id,
            name: product.name,
            barcode: product.barcode,
            price: product.sellingPrice,
            currentStock: product.currentStock,
            quantity: 1,
          },
        ];
      });

      setBarcodeInput('');
    } catch (err) {
      if (err?.response?.status === 404) {
        setError(`Barcode "${barcode}" not found in your shop.`);
      } else {
        setError(getErrorMessage(err));
      }
      setBarcodeInput('');
    } finally {
      setLookingUp(false);
      focusScanner();
    }
  };

  const handleQuantityChange = (productId, rawValue) => {
    setError('');
    if (rawValue === '') return;

    const parsed = parseInt(rawValue, 10);
    if (Number.isNaN(parsed) || parsed < 1) {
      setError('Quantity must be at least 1.');
      return;
    }

    setCart((prev) =>
      prev.map((item) => {
        if (item.productId !== productId) return item;
        if (parsed > item.currentStock) {
          setError(
            `Only ${item.currentStock} units of "${item.name}" are in stock.`
          );
          return { ...item, quantity: item.currentStock };
        }
        return { ...item, quantity: parsed };
      })
    );
  };

  const handleQuantityKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      focusScanner();
    }
  };

  const handleRemoveItem = (productId) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
    setError('');
    focusScanner();
  };

  const handleClearCart = () => {
    setCart([]);
    setError('');
    focusScanner();
  };

  const handleCheckout = useCallback(async () => {
    if (checkingOutRef.current || cart.length === 0) return;

    checkingOutRef.current = true;
    setCheckingOut(true);
    setError('');

    try {
      const payload = {
        items: cart.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
      };

      const { data: sale } = await api.post('/sales', payload);
      setLastSale(sale);
      setCart([]);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      checkingOutRef.current = false;
      setCheckingOut(false);
      focusScanner();
    }
  }, [cart, focusScanner]);

  // Keyboard shortcuts: F2 or Ctrl+Enter to checkout, Esc to refocus scanner
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'F2' || (e.ctrlKey && e.key === 'Enter')) {
        e.preventDefault();
        handleCheckout();
      } else if (e.key === 'Escape') {
        setError('');
        focusScanner();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCheckout, focusScanner]);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#FAF6F0]">
      <div className="max-w-6xl mx-auto px-4 py-7 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-emerald-950">
              Kirana Billing Counter (POS)
            </h1>
            <p className="text-sm text-slate-600">
              Scan items continuously. Press{' '}
              <kbd className="px-1.5 py-0.5 text-xs font-mono bg-white border border-stone-300 rounded">
                F2
              </kbd>{' '}
              or{' '}
              <kbd className="px-1.5 py-0.5 text-xs font-mono bg-white border border-stone-300 rounded">
                Ctrl+Enter
              </kbd>{' '}
              to checkout,{' '}
              <kbd className="px-1.5 py-0.5 text-xs font-mono bg-white border border-stone-300 rounded">
                Esc
              </kbd>{' '}
              to focus scanner.
            </p>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={handleClearCart}
              disabled={checkingOut}
              className="px-3.5 py-2 text-sm font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl cursor-pointer self-start sm:self-auto"
            >
              Clear Cart
            </button>
          )}
        </div>

        {/* Always-focused Barcode Input */}
        <div className="bg-white rounded-2xl border-2 border-emerald-300 p-5 shadow-sm">
          <form onSubmit={handleScanSubmit} className="flex flex-col sm:flex-row gap-3">
            <input
              ref={barcodeRef}
              type="text"
              autoFocus
              value={barcodeInput}
              onChange={(e) => setBarcodeInput(e.target.value)}
              placeholder="Scan barcode to add to bill (or type digits + Enter)..."
              className="flex-1 px-4 py-3 border-2 border-emerald-200 rounded-xl font-mono text-base bg-emerald-50/30 focus:bg-white focus:outline-none focus:border-emerald-600"
            />
            <button
              type="submit"
              disabled={lookingUp}
              className="px-6 py-3 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold rounded-xl shadow-sm cursor-pointer"
            >
              {lookingUp ? 'Adding...' : 'Add Item'}
            </button>
          </form>
        </div>

        {/* Alerts */}
        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm font-medium text-rose-800 flex items-center justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => {
                setError('');
                focusScanner();
              }}
              className="text-xs font-semibold text-rose-700 hover:underline cursor-pointer ml-4"
            >
              Dismiss (Esc)
            </button>
          </div>
        )}

        {lastSale && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <p className="font-bold text-sm">
                Sale Completed! Ready for next customer.
              </p>
              <p className="text-xs text-emerald-800 mt-0.5">
                Receipt #{lastSale._id.slice(-6).toUpperCase()} &middot;{' '}
                {lastSale.items.reduce((s, i) => s + i.quantity, 0)} units &middot; Total:{' '}
                <strong>{formatRs(lastSale.totalAmount)}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setLastSale(null);
                focusScanner();
              }}
              className="text-xs font-semibold text-emerald-800 hover:underline cursor-pointer self-start sm:self-auto"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Cart & Checkout Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Cart Table */}
          <div className="lg:col-span-2 bg-[#F5EDE2] rounded-2xl border border-[#DFCBB5] shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 bg-[#EDE0D0] border-b border-[#DFCBB5] flex items-center justify-between">
              <h2 className="font-bold text-stone-900">Current Bill Items</h2>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-white text-stone-800 border border-[#D4BEA6]">
                {cart.length} {cart.length === 1 ? 'line' : 'lines'} &middot; {totalUnits}{' '}
                {totalUnits === 1 ? 'unit' : 'units'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#E6D5C1] border-b border-[#DFCBB5] text-xs font-bold uppercase text-stone-800">
                    <th className="py-3 px-4">Item</th>
                    <th className="py-3 px-4 text-right">Price</th>
                    <th className="py-3 px-4 text-center">Qty</th>
                    <th className="py-3 px-4 text-right">Line Total</th>
                    <th className="py-3 px-4 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4D4C3] text-sm">
                  {cart.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-stone-600">
                        Cart is empty. Scan a product barcode to start billing.
                      </td>
                    </tr>
                  ) : (
                    cart.map((item) => (
                      <tr key={item.productId} className="hover:bg-[#EDE1D2]">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-stone-900">{item.name}</p>
                          <p className="text-xs text-stone-500 font-mono">
                            #{item.barcode} &middot; Stock: {item.currentStock}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-right text-stone-700 whitespace-nowrap">
                          {formatRs(item.price)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <input
                            type="number"
                            min={1}
                            max={item.currentStock}
                            value={item.quantity}
                            onChange={(e) =>
                              handleQuantityChange(item.productId, e.target.value)
                            }
                            onKeyDown={handleQuantityKeyDown}
                            aria-label={`Quantity for ${item.name}`}
                            className="w-20 text-center px-2 py-1.5 border border-[#D4BEA6] bg-white rounded-lg font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-emerald-900 whitespace-nowrap">
                          {formatRs(item.price * item.quantity)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.productId)}
                            className="text-rose-600 hover:underline font-semibold text-xs cursor-pointer"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Checkout Panel */}
          <div className="bg-white rounded-2xl border border-emerald-200 p-6 shadow-sm space-y-5">
            <h2 className="text-lg font-bold text-emerald-950 border-b border-slate-100 pb-3">
              Bill Summary
            </h2>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Items</span>
                <span className="font-medium text-slate-900">{cart.length}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Total Units</span>
                <span className="font-medium text-slate-900">{totalUnits}</span>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-4 flex items-baseline justify-between">
              <span className="text-base font-bold text-slate-900">Grand Total</span>
              <span className="text-2xl font-extrabold text-emerald-800">
                {formatRs(grandTotal)}
              </span>
            </div>

            <button
              type="button"
              onClick={handleCheckout}
              disabled={checkingOut || cart.length === 0}
              className="w-full py-3.5 px-4 bg-amber-500 hover:bg-amber-600 disabled:bg-slate-200 disabled:text-slate-400 text-emerald-950 font-extrabold rounded-xl shadow-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {checkingOut
                ? 'Completing Sale...'
                : 'Complete Sale (F2 / Ctrl+Enter)'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
