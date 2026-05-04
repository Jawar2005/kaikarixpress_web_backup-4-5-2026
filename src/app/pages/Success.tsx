import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Copy, Home, Package, Share2 } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { useStore } from '../store';
import { formatCurrency } from '../utils/commerce';

export function Success() {
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get('orderId');
  const orderNumber = searchParams.get('orderNumber') ?? '';
  const { getOrderById } = useStore();
  const order = orderId ? getOrderById(orderId) : undefined;
  const [showConfetti, setShowConfetti] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setShowConfetti(false), 3000);
    return () => clearTimeout(timer);
  }, []);

  const handleCopyOrder = () => {
    navigator.clipboard.writeText(orderNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    if (navigator.share) {
      await navigator.share({
        title: 'Karixpress Order',
        text: `I just ordered fresh veggies from Karixpress! Order #${orderNumber}`,
        url: window.location.origin,
      });
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-gradient-to-b from-[#f0fdf4] via-white to-[#f8fdf9] px-4 py-12">
      {/* Confetti effect */}
      {showConfetti && (
        <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
          {Array.from({ length: 30 }).map((_, i) => (
            <motion.div
              key={i}
              initial={{ y: -20, x: Math.random() * window.innerWidth, opacity: 1 }}
              animate={{ y: window.innerHeight + 50, opacity: 0 }}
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

      <motion.div
        initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md"
      >
        <div className="rounded-3xl border border-green-100 bg-white p-6 shadow-xl shadow-green-100/40 sm:p-8">
          <div className="text-center">
            <motion.div
              initial={{ scale: 0 }} animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 200, damping: 12 }}
              className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-green-100"
            >
              <CheckCircle2 size={40} className="text-[#22c55e]" />
            </motion.div>

            <h1 className="text-2xl font-black text-gray-900 sm:text-3xl">Order confirmed! 🎉</h1>
            <p className="mt-2 text-sm text-gray-600">
              Your fresh veggies are being packed and will reach you soon.
            </p>
          </div>

          {/* Order number */}
          <div className="mt-6 rounded-xl bg-[#f0fdf4] border border-green-100 px-4 py-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-green-700">Order number</p>
            <div className="mt-1 flex items-center gap-2">
              <p className="text-lg font-black text-gray-900">{orderNumber}</p>
              <button onClick={handleCopyOrder} className="rounded-lg p-1 text-gray-400 hover:text-gray-600">
                {copied ? <CheckCircle2 size={14} className="text-green-500" /> : <Copy size={14} />}
              </button>
            </div>
          </div>

          {/* Order items summary */}
          {order && (
            <div className="mt-4 max-h-[160px] overflow-y-auto rounded-xl border border-gray-100 p-3">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-center gap-2 py-1.5">
                  <img src={item.image} alt={item.name} className="h-8 w-8 rounded-lg object-cover" />
                  <p className="flex-1 truncate text-xs font-semibold text-gray-700">{item.name}</p>
                  <p className="text-xs font-bold text-gray-900">{item.quantity}×</p>
                </div>
              ))}
              <div className="mt-2 border-t border-gray-100 pt-2 text-right text-sm font-black text-gray-900">
                Total: {formatCurrency(order.totalPrice)}
              </div>
            </div>
          )}

          <div className="mt-6 grid gap-3">
            {orderId && (
              <Link
                to={`/order/${orderId}`}
                className="flex items-center justify-center gap-2 rounded-xl bg-gray-900 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-gray-800"
              >
                <Package size={16} /> Track my order
              </Link>
            )}
            <Link
              to="/"
              className="flex items-center justify-center gap-2 rounded-xl bg-[#22c55e] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-green-200 transition-colors hover:bg-[#16a34a]"
            >
              <Home size={16} /> Continue shopping
            </Link>
          </div>

          {/* Share */}
          <button
            onClick={handleShare}
            className="mt-4 flex w-full items-center justify-center gap-2 text-xs font-semibold text-gray-500 hover:text-gray-700"
          >
            <Share2 size={14} /> Share this order
          </button>
        </div>
      </motion.div>
    </div>
  );
}
