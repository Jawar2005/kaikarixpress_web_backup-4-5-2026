import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertCircle, Loader2, Package, RotateCcw, ShoppingBag, Truck, Undo2, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { useStore } from '../store';
import { apiService, getBackendUserId } from '../services/api';
import { formatCurrency } from '../utils/commerce';
import { normalizeTrackingStatus, ORDER_STATUS_META } from '../utils/orderStatus';

interface BackendOrder {
  id: number;
  user_id: number;
  address_id: number | null;
  status: string;
  total_amount: number;
  created_at: string;
  item_count?: number;
  return_status?: string; // 'none' | 'return_requested' | 'approved' | 'rejected'
}

/**
 * Orders page.
 *
 * ✅ Fetches orders from backend
 * ✅ Shows return request button for delivered orders
 * ✅ Handles return request via POST /api/orders/return
 * ✅ Shows return status (return_requested, approved, rejected)
 */
export function Orders() {
  const navigate = useNavigate();
  const { orders: localOrders, addToCart } = useStore();
  const [backendOrders, setBackendOrders] = useState<BackendOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  // Return request modal state
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [returnOrderId, setReturnOrderId] = useState<number | null>(null);
  const [returnReason, setReturnReason] = useState('');
  const [isSubmittingReturn, setIsSubmittingReturn] = useState(false);

  // Track return statuses locally (for immediate UI updates)
  const [returnStatuses, setReturnStatuses] = useState<Record<string, string>>({});

  // Fetch orders from backend
  useEffect(() => {
    const fetchOrders = async () => {
      const userId = getBackendUserId();
      if (!userId) {
        setIsLoading(false);
        return;
      }

      try {
        const result = await apiService.getUserOrders(userId);
        if (result.ok && result.data?.orders) {
          setBackendOrders(result.data.orders as BackendOrder[]);

          // Initialize return statuses from backend data
          const statuses: Record<string, string> = {};
          (result.data.orders as BackendOrder[]).forEach((order) => {
            if (order.return_status && order.return_status !== 'none') {
              statuses[String(order.id)] = order.return_status;
            }
          });
          setReturnStatuses(statuses);
        }
      } catch (err) {
        console.error('Failed to fetch orders:', err);
        setError('Failed to load orders');
      } finally {
        setIsLoading(false);
      }
    };

    fetchOrders();
  }, []);

  // ── Re-order handler ──────────────────────────────────────
  const handleReOrder = (orderId: string) => {
    const order = localOrders.find((o) => o.id === orderId);
    if (!order) return;
    for (const item of order.items) {
      addToCart({ ...item, quantity: undefined as unknown as number } as unknown as import('../store').Product);
    }
    navigate('/');
  };

  // ── Open return request modal ─────────────────────────────
  const openReturnModal = (orderId: number) => {
    setReturnOrderId(orderId);
    setReturnReason('');
    setReturnModalOpen(true);
  };

  // ── Submit return request to backend ──────────────────────
  const handleSubmitReturn = async () => {
    if (!returnOrderId || !returnReason.trim()) {
      toast.error('Please provide a reason for the return.');
      return;
    }

    setIsSubmittingReturn(true);

    try {
      const result = await apiService.requestReturn({
        order_id: returnOrderId,
        reason: returnReason.trim(),
      });

      if (result.ok && result.data) {
        // Update local return status immediately
        setReturnStatuses((prev) => ({
          ...prev,
          [String(returnOrderId)]: result.data!.return_status || 'return_requested',
        }));
        toast.success('Return request submitted!', {
          description: "We'll process your return shortly.",
        });
        setReturnModalOpen(false);
      } else {
        toast.error('Failed to submit return request', {
          description: result.error || 'Please try again.',
        });
      }
    } catch (err) {
      console.error('Return request failed:', err);
      toast.error('Something went wrong', {
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setIsSubmittingReturn(false);
    }
  };

  // ── Combine local and backend orders ──────────────────────
  const allOrders = [
    ...backendOrders.map((bo) => ({
      id: String(bo.id),
      numericId: bo.id,
      status: normalizeTrackingStatus(bo.status),
      totalAmount: bo.total_amount,
      createdAt: bo.created_at,
      itemCount: bo.item_count ?? 0,
      isBackend: true,
      returnStatus: returnStatuses[String(bo.id)] || bo.return_status || 'none',
    })),
    ...localOrders
      .filter((lo) => !backendOrders.some((bo) => String(bo.id) === lo.id))
      .map((lo) => ({
        id: lo.id,
        numericId: parseInt(lo.id, 10) || 0,
        status: lo.status,
        totalAmount: lo.totalPrice,
        createdAt: typeof lo.createdAt === 'string' ? lo.createdAt : lo.createdAt.toISOString?.() ?? new Date().toISOString(),
        itemCount: lo.items.length,
        isBackend: false,
        returnStatus: lo.return_status || returnStatuses[lo.id] || 'none',
        localOrder: lo,
      })),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  // ── Return status badge helper ────────────────────────────
  const getReturnBadge = (status: string) => {
    switch (status) {
      case 'return_requested':
        return { label: 'Return Requested', className: 'bg-amber-100 text-amber-800' };
      case 'approved':
        return { label: 'Return Approved', className: 'bg-green-100 text-green-800' };
      case 'rejected':
        return { label: 'Return Rejected', className: 'bg-rose-100 text-rose-800' };
      default:
        return null;
    }
  };

  // ── Loading state ─────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center p-4">
        <Loader2 size={32} className="animate-spin text-green-500" />
        <p className="mt-4 text-sm text-gray-500">Loading your orders...</p>
      </div>
    );
  }

  // ── Empty state ───────────────────────────────────────────
  if (allOrders.length === 0) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center p-4">
        <Package size={56} className="text-gray-200" />
        <h2 className="mt-4 text-2xl font-black text-gray-900">No orders yet</h2>
        <p className="mt-2 text-sm text-gray-500">Your order history will appear here.</p>
        <Link to="/" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#22c55e] px-6 py-3 text-sm font-semibold text-white shadow-sm">
          <ShoppingBag size={16} /> Start shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white pb-20 sm:pb-8">
      <div className="mx-auto max-w-4xl px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center gap-2">
            <Package size={24} className="text-[#22c55e]" />
            <h1 className="text-2xl font-black text-gray-900 sm:text-3xl">My Orders</h1>
          </div>
          <p className="mt-1 text-sm text-gray-600">{allOrders.length} order{allOrders.length === 1 ? '' : 's'}</p>
        </motion.div>

        {error && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {error} — Showing cached orders.
          </div>
        )}

        <div className="mt-4 space-y-3 sm:mt-6">
          {allOrders.map((order) => {
            const orderDate = new Date(order.createdAt).toLocaleDateString('en-IN', {
              year: 'numeric', month: 'short', day: 'numeric',
            });

            const statusMeta = ORDER_STATUS_META[order.status as keyof typeof ORDER_STATUS_META]
              ?? { label: order.status, badgeClassName: 'bg-gray-100 text-gray-700' };

            const returnBadge = getReturnBadge(order.returnStatus);
            const isDelivered = order.status === 'delivered';
            const canRequestReturn = isDelivered && order.returnStatus === 'none';

            return (
              <motion.div key={order.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl border border-green-100 bg-white p-4 shadow-sm sm:p-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
                      Order #{order.id}
                    </p>
                    <p className="text-xs text-gray-500">{orderDate}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold capitalize ${statusMeta.badgeClassName}`}>
                      {statusMeta.label}
                    </span>
                    {/* Return status badge */}
                    {returnBadge && (
                      <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${returnBadge.className}`}>
                        {returnBadge.label}
                      </span>
                    )}
                  </div>
                </div>

                {/* Items count */}
                <div className="mt-3 flex items-center gap-2">
                  <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-green-50 text-xl">
                    📦
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-900">
                      {order.itemCount} item{order.itemCount === 1 ? '' : 's'}
                    </p>
                    <p className="text-xs text-gray-500">
                      {order.isBackend ? 'Order from database' : 'Local order'}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <p className="text-lg font-black text-gray-900">{formatCurrency(order.totalAmount)}</p>
                  <div className="flex items-center gap-2">
                    {/* Re-order button (local orders) */}
                    {!order.isBackend && (
                      <button
                        onClick={() => handleReOrder(order.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-green-200 px-3 py-1.5 text-xs font-semibold text-green-700 hover:bg-green-50"
                      >
                        <RotateCcw size={12} /> Reorder
                      </button>
                    )}

                    {/* Request Return button (only for delivered orders) */}
                    {canRequestReturn && (
                      <button
                        onClick={() => openReturnModal(order.numericId)}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-100 transition-colors"
                      >
                        <Undo2 size={12} /> Request Return
                      </button>
                    )}

                    {/* Track order button */}
                    <Link
                      to={`/order/${order.id}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-gray-800"
                    >
                      <Truck size={12} /> Track
                    </Link>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* ── Return Request Modal ── */}
      <AnimatePresence>
        {returnModalOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black"
              onClick={() => setReturnModalOpen(false)}
            />
            {/* Modal */}
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="fixed inset-x-0 bottom-0 z-50 rounded-t-3xl bg-white"
              style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
            >
              {/* Modal header */}
              <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-50">
                    <Undo2 size={20} className="text-amber-600" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-gray-900">Request Return</h3>
                    <p className="text-sm text-gray-500">Order #{returnOrderId}</p>
                  </div>
                </div>
                <button
                  onClick={() => setReturnModalOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Modal body */}
              <div className="px-5 py-5">
                <label className="block text-sm font-bold text-gray-900">
                  Reason for return <span className="text-rose-500">*</span>
                </label>
                <textarea
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  placeholder="E.g. Item damaged, wrong product received, quality issue..."
                  className="mt-2 w-full rounded-xl border border-gray-200 bg-[#fafafa] px-4 py-3 text-sm text-gray-700 outline-none placeholder:text-gray-400 focus:border-green-300 focus:bg-white"
                  rows={4}
                />

                {/* Predefined reason chips */}
                <div className="mt-3 flex flex-wrap gap-2">
                  {['Damaged item', 'Wrong product', 'Quality issue', 'Changed my mind'].map((reason) => (
                    <button
                      key={reason}
                      onClick={() => setReturnReason(reason)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        returnReason === reason
                          ? 'border-green-300 bg-green-50 text-green-700'
                          : 'border-gray-200 text-gray-600 hover:border-green-200'
                      }`}
                    >
                      {reason}
                    </button>
                  ))}
                </div>

                <div className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2">
                  <AlertCircle size={16} className="mt-0.5 shrink-0 text-amber-600" />
                  <p className="text-xs text-amber-700">
                    Return requests are reviewed within 24-48 hours. Please keep the item in its original packaging.
                  </p>
                </div>

                <button
                  onClick={handleSubmitReturn}
                  disabled={!returnReason.trim() || isSubmittingReturn}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 py-4 text-base font-bold text-white transition-colors hover:bg-amber-600 disabled:bg-gray-200 disabled:text-gray-400"
                >
                  {isSubmittingReturn ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <Undo2 size={18} />
                      Submit Return Request
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
