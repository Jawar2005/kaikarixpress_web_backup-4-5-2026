import { useState } from 'react';
import { BadgePercent, CheckCircle2, Loader2 } from 'lucide-react';
import { apiService } from '../services/api';
import type { CartItem } from '../store';
import { useStore } from '../store';
import { formatCurrency } from '../utils/commerce';

interface PriceRequestCardProps {
  item: CartItem;
}

/**
 * PriceRequestCard — inline "Get Best Price" widget shown in cart.
 *
 * Simple one-click flow using GET only:
 *   1. User clicks "Get Best Price"
 *   2. GET /api/best-price?product_id=X&quantity=Y
 *   3. If discount available → auto-apply to cart
 *   4. If no discount → show message
 *
 * No POST. No INSERT. No original_price.
 */
export function PriceRequestCard({ item }: PriceRequestCardProps) {
  const { user, applyBestPrice } = useStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<{
    status: 'accepted' | 'no_offer' | null;
    bestPrice: number;
    applied: boolean;
  }>({ status: null, bestPrice: 0, applied: false });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Check if best price is already applied on this item
  const hasBestPrice = item.bestPriceApplied;

  const handleRequestPrice = async () => {
    if (!user || isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      // GET only — no POST
      const res = await apiService.getBestPrice(
        parseInt(item.id, 10),
        item.quantity,
      );

      if (res.ok && res.data) {
        const { best_price, discount, source } = res.data;
        const currentPrice = item.currentPrice ?? item.price;

        if (source !== 'product_price' && discount > 0 && best_price < currentPrice) {
          // There IS a discount → apply it
          applyBestPrice(item.id, best_price);
          setResult({ status: 'accepted', bestPrice: best_price, applied: true });
        } else {
          // No discount available
          setResult({ status: 'no_offer', bestPrice: best_price, applied: false });
        }
      } else {
        setErrorMessage(res.error || 'Could not get best price.');
      }
    } catch {
      setErrorMessage('Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!user) return null;

  // ── Already has best price applied ─────────────────────────
  if (hasBestPrice) {
    return (
      <div className="rounded-2xl border border-green-200 bg-green-50 px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-green-900">
          <CheckCircle2 size={16} />
          Best price applied!
        </div>
        <p className="mt-1 text-sm text-green-800">
          Saving {formatCurrency((item.currentPrice ?? item.price) - item.price)} on this item.
        </p>
      </div>
    );
  }

  // ── Just got a result ──────────────────────────────────────
  if (result.applied) {
    return (
      <div className="rounded-2xl border border-green-200 bg-green-50 px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-green-900">
          <CheckCircle2 size={16} />
          Best price applied!
        </div>
        <p className="mt-1 text-sm text-green-800">
          Price updated to {formatCurrency(result.bestPrice)}.
        </p>
      </div>
    );
  }

  if (result.status === 'no_offer' && !result.applied) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
          <BadgePercent size={16} />
          This is already the best price
        </div>
        <p className="mt-1 text-sm text-amber-800">
          No additional discount available for {item.quantity} unit{item.quantity > 1 ? 's' : ''}.
        </p>
      </div>
    );
  }

  // ── Default: show button ───────────────────────────────────
  return (
    <div className="rounded-2xl border border-green-200 bg-[linear-gradient(135deg,#f0fdf4_0%,#fffdfd_100%)] px-4 py-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-green-800">
        <BadgePercent size={16} />
        Get the best price
      </div>
      <p className="mt-1 text-sm text-green-700">
        Check if a better deal is available for this item.
      </p>
      <button
        onClick={handleRequestPrice}
        disabled={isSubmitting}
        className="mt-3 rounded-xl bg-[#22c55e] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#16a34a] disabled:cursor-not-allowed disabled:bg-green-200"
      >
        {isSubmitting ? (
          <span className="flex items-center gap-1.5">
            <Loader2 size={14} className="animate-spin" /> Checking...
          </span>
        ) : 'Get Best Price'}
      </button>
      {errorMessage && <p className="mt-3 text-xs font-medium text-rose-600">{errorMessage}</p>}
    </div>
  );
}
