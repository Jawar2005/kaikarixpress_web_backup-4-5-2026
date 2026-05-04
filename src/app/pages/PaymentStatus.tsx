/**
 * PaymentStatus.tsx
 * ─────────────────────────────────────────────────────────────
 * Post-payment verification page.
 *
 * Route: /payment-status?order_id=xxx
 *
 * Flow:
 *  1. Extract order_id from URL query params (or localStorage fallback)
 *  2. Call GET /api/payment/verify/:order_id
 *  3. Display result:
 *     • SUCCESS  → "Order Placed Successfully" + confetti
 *     • FAILED   → "Payment Failed / Order Cancelled" + retry button
 *     • PENDING  → "Processing Payment…" + auto-retry (3s × 5 max)
 *  4. Toast notifications via sonner
 * ─────────────────────────────────────────────────────────────
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Home,
  Loader2,
  Package,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import {
  clearCheckoutContext,
  clearPendingOrder,
  getPendingOrder,
  loadCheckoutContext,
  verifyPayment,
  type VerifyPaymentResponse,
} from '../services/PaymentService';
import { useStore, type Order } from '../store';

// ── Constants ────────────────────────────────────────────────
const MAX_RETRIES = 5;
const RETRY_INTERVAL_MS = 3_000;

type PaymentState = 'loading' | 'success' | 'failed' | 'pending' | 'error';

export function PaymentStatus() {
  const [searchParams] = useSearchParams();
  const { clearCart, createOrder } = useStore();

  // Resolve order_id: URL param first, localStorage fallback
  const orderId =
    searchParams.get('order_id') ?? getPendingOrder()?.orderId ?? '';

  const [state, setState] = useState<PaymentState>('loading');
  const [paymentData, setPaymentData] = useState<VerifyPaymentResponse | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);
  const orderCreatedRef = useRef(false); // prevent duplicate order creation

  // ── Cleanup on unmount ─────────────────────────────────────
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    };
  }, []);

  // ── Verify payment ────────────────────────────────────────
  const doVerify = useCallback(
    async (currentRetry: number) => {
      if (!orderId) {
        setState('error');
        setErrorMessage('No order ID found. Please check your order history.');
        return;
      }

      if (!isMountedRef.current) return;

      // Only show loading on first attempt; subsequent retries keep "pending" UI
      if (currentRetry === 0) setState('loading');

      const result = await verifyPayment(orderId);

      if (!isMountedRef.current) return;

      // ── Network / API error ──────────────────────────────
      if (!result.ok) {
        if (currentRetry < MAX_RETRIES) {
          setState('pending');
          setRetryCount(currentRetry + 1);
          retryTimerRef.current = setTimeout(
            () => doVerify(currentRetry + 1),
            RETRY_INTERVAL_MS,
          );
          return;
        }
        setState('error');
        setErrorMessage(result.error ?? 'Could not verify payment. Please try again.');
        toast.error('Payment verification failed', {
          description: result.error,
        });
        return;
      }

      const data = result.data!;
      setPaymentData(data);
      const status = data.order_status?.toUpperCase();

      // ── SUCCESS ──────────────────────────────────────────
      if (status === 'SUCCESS' || status === 'PAID') {
        setState('success');

        // ★ Create the Order in Zustand store for local UI display.
        // The order already exists in the backend DB (created before payment).
        // We just need a local copy for the orders page.
        if (!orderCreatedRef.current) {
          orderCreatedRef.current = true;
          const ctx = loadCheckoutContext();
          if (ctx && ctx.cartItems.length > 0) {
            // Use app_order_id from verify response, or from saved context
            const backendOrderId = data.app_order_id ?? ctx.appOrderId;
            const localOrderId = backendOrderId ? String(backendOrderId) : orderId;
            const orderNumber = backendOrderId
              ? `KXP-${String(backendOrderId).padStart(6, '0')}`
              : `KXP-${Math.floor(Math.random() * 1000000).toString().padStart(6, '0')}`;

            const newOrder: Order = {
              id: localOrderId,
              orderNumber,
              items: ctx.cartItems,
              totalPrice: ctx.totalPrice,
              deliveryAddress: ctx.deliveryAddress,
              status: 'confirmed',
              paymentMethod: ctx.paymentMethod,
              createdAt: new Date(),
              estimatedDelivery: new Date(Date.now() + 20 * 60 * 1000),
              trackingUpdates: [{
                timestamp: new Date(),
                status: 'confirmed',
                message: 'Payment received. Your order has been confirmed and picking has started.',
              }],
            };
            createOrder(newOrder);
            console.log('[PaymentStatus] Order created in store:', newOrder.id, newOrder.orderNumber);
          } else {
            console.warn('[PaymentStatus] No checkout context found — order not created in local store.');
          }
        }

        clearPendingOrder();
        clearCheckoutContext();
        clearCart();
        toast.success('Payment successful! 🎉', {
          description: `Order ${orderId} has been placed.`,
        });
        return;
      }

      // ── FAILED ───────────────────────────────────────────
      if (status === 'FAILED' || status === 'CANCELLED' || status === 'EXPIRED') {
        setState('failed');
        clearPendingOrder();
        // ★ Do NOT clear cart or checkout context on failure
        // so the user can go back to checkout and retry
        toast.error('Payment failed', {
          description: data.message ?? 'Your payment could not be processed.',
        });
        return;
      }

      // ── PENDING — auto-retry ─────────────────────────────
      setState('pending');
      setRetryCount(currentRetry + 1);

      if (currentRetry < MAX_RETRIES) {
        retryTimerRef.current = setTimeout(
          () => doVerify(currentRetry + 1),
          RETRY_INTERVAL_MS,
        );
      } else {
        // Exhausted retries — show manual check button
        toast.warning('Payment is still processing', {
          description: 'You can check again manually or contact support.',
        });
      }
    },
    [orderId, clearCart, createOrder],
  );

  // ── Trigger on mount ──────────────────────────────────────
  useEffect(() => {
    doVerify(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  // ── Manual retry handler ──────────────────────────────────
  const handleManualRetry = () => {
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    setRetryCount(0);
    doVerify(0);
  };

  // ── No order_id at all ────────────────────────────────────
  if (!orderId) {
    return (
      <div className="flex min-h-[80vh] flex-col items-center justify-center px-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md rounded-3xl border border-amber-100 bg-white p-8 text-center shadow-xl"
        >
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-50">
            <AlertTriangle size={32} className="text-amber-500" />
          </div>
          <h1 className="text-xl font-black text-gray-900">No order found</h1>
          <p className="mt-2 text-sm text-gray-500">
            We couldn't find a pending payment. Please check your order history.
          </p>
          <Link
            to="/orders"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gray-900 px-6 py-3 text-sm font-bold text-white"
          >
            <Package size={16} /> View orders
          </Link>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        {/* ─────────────────── LOADING ─────────────────── */}
        {state === 'loading' && (
          <div className="rounded-3xl border border-gray-100 bg-white p-8 text-center shadow-xl">
            <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center">
              <Loader2 size={48} className="animate-spin text-green-500" />
            </div>
            <h1 className="text-xl font-black text-gray-900">Verifying payment…</h1>
            <p className="mt-2 text-sm text-gray-500">
              Please wait while we confirm your payment.
            </p>
            <div className="mt-4 flex items-center justify-center gap-2 text-xs text-gray-400">
              <ShieldCheck size={14} /> Secure verification in progress
            </div>
          </div>
        )}

        {/* ─────────────────── SUCCESS ─────────────────── */}
        {state === 'success' && (
          <SuccessView orderId={orderId} paymentData={paymentData} />
        )}

        {/* ─────────────────── FAILED ─────────────────── */}
        {state === 'failed' && (
          <div className="rounded-3xl border border-red-100 bg-white p-8 text-center shadow-xl shadow-red-50">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 200, damping: 12 }}
              className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-red-50"
            >
              <XCircle size={40} className="text-red-500" />
            </motion.div>
            <h1 className="text-2xl font-black text-gray-900">Payment failed</h1>
            <p className="mt-2 text-sm text-gray-500">
              {paymentData?.message ?? 'Your payment could not be processed. No amount has been deducted.'}
            </p>

            <div className="mt-4 rounded-xl bg-red-50 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-red-600">
                Order ID
              </p>
              <p className="mt-0.5 font-mono text-sm font-bold text-gray-900">{orderId}</p>
            </div>

            <div className="mt-6 grid gap-3">
              <Link
                to="/checkout"
                className="flex items-center justify-center gap-2 rounded-xl bg-gray-900 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-gray-800"
              >
                <RefreshCw size={16} /> Retry payment
              </Link>
              <button
                onClick={handleManualRetry}
                className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-5 py-3 text-sm font-bold text-gray-700 transition-colors hover:bg-gray-50"
              >
                <RefreshCw size={16} /> Re-check status
              </button>
              <Link
                to="/"
                className="flex items-center justify-center gap-2 text-sm font-semibold text-gray-500 hover:text-gray-700"
              >
                <Home size={14} /> Continue shopping
              </Link>
            </div>
          </div>
        )}

        {/* ─────────────────── PENDING ─────────────────── */}
        {state === 'pending' && (
          <div className="rounded-3xl border border-amber-100 bg-white p-8 text-center shadow-xl shadow-amber-50">
            <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-amber-50">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
              >
                <Clock size={40} className="text-amber-500" />
              </motion.div>
            </div>
            <h1 className="text-xl font-black text-gray-900">Processing payment…</h1>
            <p className="mt-2 text-sm text-gray-500">
              Your payment is being processed. This usually takes a few seconds.
            </p>

            {/* Progress indicator */}
            <div className="mt-4 flex items-center justify-center gap-1.5">
              {Array.from({ length: MAX_RETRIES }).map((_, i) => (
                <div
                  key={i}
                  className={`h-1.5 w-6 rounded-full transition-colors duration-300 ${
                    i < retryCount ? 'bg-amber-400' : 'bg-gray-200'
                  }`}
                />
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-gray-400">
              Attempt {Math.min(retryCount + 1, MAX_RETRIES)} of {MAX_RETRIES}
            </p>

            {retryCount >= MAX_RETRIES && (
              <div className="mt-6 space-y-3">
                <p className="text-xs text-amber-600">
                  Payment is taking longer than expected.
                </p>
                <button
                  onClick={handleManualRetry}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-amber-600"
                >
                  <RefreshCw size={16} /> Check payment status
                </button>
                <Link
                  to="/orders"
                  className="flex items-center justify-center gap-2 text-sm font-semibold text-gray-500 hover:text-gray-700"
                >
                  <Package size={14} /> Check order history
                </Link>
              </div>
            )}
          </div>
        )}

        {/* ─────────────────── ERROR ─────────────────── */}
        {state === 'error' && (
          <div className="rounded-3xl border border-gray-200 bg-white p-8 text-center shadow-xl">
            <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-gray-100">
              <AlertTriangle size={40} className="text-gray-400" />
            </div>
            <h1 className="text-xl font-black text-gray-900">Something went wrong</h1>
            <p className="mt-2 text-sm text-gray-500">{errorMessage}</p>

            <div className="mt-6 grid gap-3">
              <button
                onClick={handleManualRetry}
                className="flex items-center justify-center gap-2 rounded-xl bg-gray-900 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-gray-800"
              >
                <RefreshCw size={16} /> Try again
              </button>
              <Link
                to="/orders"
                className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-5 py-3 text-sm font-bold text-gray-700 transition-colors hover:bg-gray-50"
              >
                <Package size={16} /> Check order history
              </Link>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}

// ── Success sub-component ────────────────────────────────────

function SuccessView({
  orderId,
  paymentData,
}: {
  orderId: string;
  paymentData: VerifyPaymentResponse | null;
}) {
  const [showConfetti, setShowConfetti] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setShowConfetti(false), 3000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <>
      {/* Confetti */}
      {showConfetti && (
        <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
          {Array.from({ length: 30 }).map((_, i) => (
            <motion.div
              key={i}
              initial={{
                y: -20,
                x: Math.random() * (typeof window !== 'undefined' ? window.innerWidth : 400),
                opacity: 1,
              }}
              animate={{
                y: (typeof window !== 'undefined' ? window.innerHeight : 800) + 50,
                opacity: 0,
              }}
              transition={{
                duration: 2 + Math.random() * 2,
                delay: Math.random() * 0.5,
              }}
              className="absolute h-3 w-3 rounded-full"
              style={{
                backgroundColor: ['#22c55e', '#16a34a', '#4ade80', '#86efac', '#fbbf24', '#facc15'][i % 6],
                left: `${Math.random() * 100}%`,
              }}
            />
          ))}
        </div>
      )}

      <div className="rounded-3xl border border-green-100 bg-white p-8 text-center shadow-xl shadow-green-100/40">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 12 }}
          className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-green-100"
        >
          <CheckCircle2 size={40} className="text-[#22c55e]" />
        </motion.div>

        <h1 className="text-2xl font-black text-gray-900">Order placed successfully! 🎉</h1>
        <p className="mt-2 text-sm text-gray-600">
          Your fresh veggies are being packed and will reach you soon.
        </p>

        {/* Order details card */}
        <div className="mt-6 rounded-xl border border-green-100 bg-[#f0fdf4] px-4 py-3 text-left">
          <p className="text-[10px] font-bold uppercase tracking-widest text-green-700">
            Order ID
          </p>
          <p className="mt-0.5 font-mono text-sm font-bold text-gray-900">{orderId}</p>

          {paymentData?.payment_details?.payment_id && (
            <>
              <p className="mt-3 text-[10px] font-bold uppercase tracking-widest text-green-700">
                Payment ID
              </p>
              <p className="mt-0.5 font-mono text-xs text-gray-700">
                {paymentData.payment_details.payment_id}
              </p>
            </>
          )}

          {paymentData?.payment_details?.payment_method && (
            <>
              <p className="mt-3 text-[10px] font-bold uppercase tracking-widest text-green-700">
                Paid via
              </p>
              <p className="mt-0.5 text-xs font-semibold capitalize text-gray-700">
                {paymentData.payment_details.payment_method}
              </p>
            </>
          )}
        </div>

        <div className="mt-6 grid gap-3">
          <Link
            to="/orders"
            className="flex items-center justify-center gap-2 rounded-xl bg-gray-900 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-gray-800"
          >
            <Package size={16} /> View my orders
          </Link>
          <Link
            to="/"
            className="flex items-center justify-center gap-2 rounded-xl bg-[#22c55e] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-green-200 transition-colors hover:bg-[#16a34a]"
          >
            <Home size={16} /> Continue shopping
          </Link>
        </div>
      </div>
    </>
  );
}
