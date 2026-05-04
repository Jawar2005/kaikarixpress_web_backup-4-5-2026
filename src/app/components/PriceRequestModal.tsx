import { useState, useRef, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Send, X, AlertCircle } from 'lucide-react';
import { useStore, type CartItem } from '../store';
import { apiService } from '../services/api';
import { formatCurrency } from '../utils/commerce';

interface PriceRequestModalProps {
  item: CartItem;
  isOpen: boolean;
  onClose: () => void;
}

type ModalView = 'form' | 'loading' | 'accepted' | 'counter' | 'no_offer' | 'error';

/**
 * PriceRequestModal — "Ask for Best Price" bottom sheet.
 *
 * Uses ONLY:
 *   GET /api/best-price?product_id=X&quantity=Y
 *
 * Frontend logic:
 *   1. User enters requested_price (must be < current_price)
 *   2. Call GET to fetch best_price from best_price table
 *   3. Compare on frontend:
 *      - requested_price >= best_price → ACCEPTED (apply requested_price)
 *      - requested_price <  best_price → COUNTER (show best_price, user can accept/reject)
 *      - no best_price found → NO OFFER (keep current_price)
 *
 * No POST. No INSERT. No original_price usage.
 * Only current_price from cart is used.
 */
export function PriceRequestModal({ item, isOpen, onClose }: PriceRequestModalProps) {
  const { user, applyBestPrice } = useStore();
  const inputRef = useRef<HTMLInputElement>(null);

  const [requestedPrice, setRequestedPrice] = useState('');
  const [view, setView] = useState<ModalView>('form');
  const [errorMessage, setErrorMessage] = useState('');
  const [finalPrice, setFinalPrice] = useState<number>(0);
  const [bestPrice, setBestPrice] = useState<number>(0);

  // current_price = the item's selling price (before any best price).
  // If best price is already applied, use currentPrice (the saved original).
  // Otherwise use item.price directly.
  const currentPrice = item.currentPrice ?? item.price;
  const enteredPrice = Number(requestedPrice) || 0;
  const isValidPrice = enteredPrice > 0 && enteredPrice < currentPrice;

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      const defaultPrice = Math.max(1, currentPrice - 1);
      setRequestedPrice(String(defaultPrice));
      setView('form');
      setErrorMessage('');
      setFinalPrice(0);
      setBestPrice(0);
      setTimeout(() => inputRef.current?.focus(), 300);
    }
  }, [isOpen, currentPrice]);

  // ── Submit: GET best price + compare on frontend ──────────
  const handleSubmit = async () => {
    if (!user || !isValidPrice) return;

    setView('loading');
    setErrorMessage('');

    try {
      // ONLY GET — no POST, no INSERT
      const result = await apiService.getBestPrice(
        parseInt(item.id, 10),
        item.quantity,
      );

      if (!result.ok || !result.data) {
        setErrorMessage(result.error || 'Failed to get best price.');
        setView('error');
        return;
      }

      const data = result.data;
      const serverBestPrice = data.best_price;

      // CASE 3: No best price found (source = product_price, discount = 0)
      if (data.source === 'product_price' || data.discount === 0) {
        setView('no_offer');
        return;
      }

      setBestPrice(serverBestPrice);

      // CASE 1: requested_price >= best_price → ACCEPTED
      if (enteredPrice >= serverBestPrice) {
        setFinalPrice(enteredPrice);
        applyBestPrice(item.id, enteredPrice);
        setView('accepted');
        return;
      }

      // CASE 2: requested_price < best_price → COUNTER
      setView('counter');
    } catch (err) {
      console.error('[BestPrice] Request failed:', err);
      setErrorMessage(err instanceof Error ? err.message : 'Something went wrong.');
      setView('error');
    }
  };

  // ── User ACCEPTS the counter offer ────────────────────────
  const handleAcceptCounter = () => {
    setFinalPrice(bestPrice);
    applyBestPrice(item.id, bestPrice);
    setView('accepted');
  };

  // ── User REJECTS the counter offer → keep current_price ───
  const handleRejectCounter = () => {
    onClose();
  };

  const handleClose = () => onClose();
  const handleDone = () => onClose();
  const handleRetry = () => { setView('form'); setErrorMessage(''); };

  const savings = currentPrice - enteredPrice;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 0.5 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-black"
            onClick={handleClose}
          />

          {/* Bottom sheet */}
          <motion.div
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="fixed inset-x-0 bottom-0 z-[60] max-h-[85vh] overflow-y-auto rounded-t-3xl bg-white"
            style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
          >
            {/* Header */}
            <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-gray-100 bg-white px-5 py-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-50">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                  <line x1="7" y1="7" x2="7.01" y2="7" />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-bold text-gray-900">Ask for Best Price</h3>
                <p className="text-sm text-gray-500 truncate">{item.name}</p>
              </div>
              <button onClick={handleClose} className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200">
                <X size={16} />
              </button>
            </div>

            <div className="px-5 py-5">

              {/* ── FORM VIEW ── */}
              {view === 'form' && (
                <div>
                  {/* Current price */}
                  <div className="flex items-center justify-between rounded-xl bg-gray-50 px-4 py-3">
                    <span className="text-sm font-medium text-gray-600">Current Price</span>
                    <span className="text-lg font-extrabold text-gray-900">{formatCurrency(currentPrice)}</span>
                  </div>

                  {/* Quantity info */}
                  <div className="mt-2 flex items-center justify-between rounded-xl bg-blue-50 px-4 py-2">
                    <span className="text-sm font-medium text-blue-700">Quantity in cart</span>
                    <span className="text-base font-bold text-blue-900">{item.quantity}</span>
                  </div>

                  {/* Price input */}
                  <div className="mt-5">
                    <label className="text-sm font-bold text-gray-900">Your Requested Price</label>
                    <div className={`mt-2 flex items-center justify-between rounded-xl border-2 px-4 py-3 transition-colors ${
                      isValidPrice ? 'border-green-400 bg-green-50/30' : 'border-gray-200 bg-white'
                    }`}>
                      <div className="flex items-baseline gap-1">
                        <span className="text-lg font-medium text-gray-400">₹</span>
                        <input
                          ref={inputRef}
                          type="number"
                          value={requestedPrice}
                          onChange={(e) => setRequestedPrice(e.target.value)}
                          className="w-24 border-none bg-transparent text-2xl font-extrabold text-gray-900 outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                          placeholder="0"
                          min={1}
                          max={currentPrice - 1}
                        />
                      </div>
                      {isValidPrice && savings > 0 && (
                        <span className="rounded-full bg-[#22c55e] px-3 py-1 text-xs font-bold text-white">
                          Save {formatCurrency(savings)}
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="mt-3 text-xs text-gray-500">
                    💡 The seller will check if your price can be accepted based on your quantity.
                  </p>

                  <button
                    onClick={handleSubmit}
                    disabled={!isValidPrice || !user}
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#22c55e] py-4 text-base font-bold text-white transition-colors hover:bg-[#16a34a] disabled:bg-gray-200 disabled:text-gray-400 active:scale-[0.98]"
                  >
                    <Send size={18} />
                    Request Best Price
                  </button>
                </div>
              )}

              {/* ── LOADING VIEW ── */}
              {view === 'loading' && (
                <div className="flex flex-col items-center py-8 text-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-green-50">
                    <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.5, ease: 'linear' }}>
                      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round">
                        <path d="M12 2a10 10 0 0 1 10 10" />
                      </svg>
                    </motion.div>
                  </div>
                  <h3 className="mt-5 text-xl font-extrabold text-gray-900">Checking with seller...</h3>
                  <p className="mt-2 text-sm text-gray-500">
                    We&apos;re checking if {formatCurrency(enteredPrice)} works for {item.name}
                  </p>
                </div>
              )}

              {/* ── ACCEPTED VIEW ── */}
              {view === 'accepted' && (
                <div className="flex flex-col items-center py-8 text-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-green-100">
                    <Check size={40} className="text-[#22c55e]" strokeWidth={3} />
                  </div>
                  <h3 className="mt-5 text-xl font-extrabold text-gray-900">Best Price Applied! 🎉</h3>

                  <div className="mt-4 w-full rounded-2xl bg-green-50 px-5 py-5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">Current Price</span>
                      <span className="text-base font-bold text-gray-400 line-through">{formatCurrency(currentPrice)}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-sm font-bold text-green-700">Your Price</span>
                      <span className="text-2xl font-extrabold text-green-700">{formatCurrency(finalPrice)}</span>
                    </div>
                    {finalPrice < currentPrice && (
                      <div className="mt-2 text-center">
                        <span className="rounded-full bg-green-500 px-3 py-1 text-xs font-bold text-white">
                          You save {formatCurrency(currentPrice - finalPrice)}!
                        </span>
                      </div>
                    )}
                  </div>

                  <button onClick={handleDone} className="mt-8 w-48 rounded-2xl border-2 border-gray-200 bg-white py-3 text-base font-bold text-gray-900 transition-colors hover:bg-gray-50">
                    Done
                  </button>
                </div>
              )}

              {/* ── COUNTER OFFER VIEW ── */}
              {view === 'counter' && (
                <div className="flex flex-col items-center py-6 text-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-amber-100">
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                      <line x1="7" y1="7" x2="7.01" y2="7" />
                    </svg>
                  </div>
                  <h3 className="mt-5 text-xl font-extrabold text-gray-900">Best price we can offer</h3>
                  <p className="mt-2 text-sm text-gray-500">
                    Your request of {formatCurrency(enteredPrice)} was too low.
                  </p>

                  <div className="mt-6 w-full rounded-2xl bg-amber-50 px-5 py-5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">Your Request</span>
                      <span className="text-base font-bold text-gray-400 line-through">{formatCurrency(enteredPrice)}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-sm font-bold text-amber-700">Best Price</span>
                      <span className="text-3xl font-extrabold text-gray-900">{formatCurrency(bestPrice)}</span>
                    </div>
                    {bestPrice < currentPrice && (
                      <div className="mt-1 text-center">
                        <span className="text-xs text-green-600 font-semibold">
                          Still saves {formatCurrency(currentPrice - bestPrice)}!
                        </span>
                      </div>
                    )}

                    <button
                      onClick={handleAcceptCounter}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#22c55e] px-8 py-3 text-sm font-bold text-white transition-colors hover:bg-[#16a34a]"
                    >
                      <Check size={16} />
                      Accept {formatCurrency(bestPrice)}
                    </button>
                  </div>

                  <button
                    onClick={handleRejectCounter}
                    className="mt-5 w-48 rounded-2xl border-2 border-gray-200 bg-white py-3 text-base font-bold text-gray-900 transition-colors hover:bg-gray-50"
                  >
                    No Thanks
                  </button>
                </div>
              )}

              {/* ── NO OFFER VIEW ── */}
              {view === 'no_offer' && (
                <div className="flex flex-col items-center py-8 text-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gray-100">
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                      <line x1="7" y1="7" x2="7.01" y2="7" />
                    </svg>
                  </div>
                  <h3 className="mt-5 text-xl font-extrabold text-gray-900">No Better Price Available</h3>
                  <p className="mt-2 text-sm text-gray-500">
                    The current price of {formatCurrency(currentPrice)} is already the best we can offer for {item.quantity} unit{item.quantity > 1 ? 's' : ''}.
                  </p>
                  <button onClick={handleClose} className="mt-6 w-48 rounded-2xl border-2 border-gray-200 bg-white py-3 text-base font-bold text-gray-900 transition-colors hover:bg-gray-50">
                    OK
                  </button>
                </div>
              )}

              {/* ── ERROR VIEW ── */}
              {view === 'error' && (
                <div className="flex flex-col items-center py-6 text-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-red-50">
                    <AlertCircle size={40} className="text-red-500" strokeWidth={2} />
                  </div>
                  <h3 className="mt-5 text-xl font-extrabold text-gray-900">Something Went Wrong</h3>
                  <p className="mt-2 text-sm text-gray-500">{errorMessage}</p>
                  <div className="mt-6 flex gap-3">
                    <button onClick={handleRetry} className="rounded-2xl bg-[#22c55e] px-6 py-3 text-sm font-bold text-white">Try Again</button>
                    <button onClick={handleClose} className="rounded-2xl border-2 border-gray-200 bg-white px-6 py-3 text-sm font-bold text-gray-900">Close</button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
