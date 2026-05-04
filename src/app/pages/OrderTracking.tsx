import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router';
import { motion } from 'motion/react';
import { ArrowLeft, CheckCircle2, Clock, Headphones, MapPin, Package, Phone, RefreshCw, Loader2 } from 'lucide-react';
import { useStore } from '../store';
import { apiService } from '../services/api';
import { formatCurrency } from '../utils/commerce';
import { ORDER_STEPS, normalizeTrackingStatus, ORDER_STATUS_META } from '../utils/orderStatus';

const POLL_INTERVAL_MS = 5_000; // Poll every 5 seconds

interface TrackingEntry {
  id: number;
  order_id: number;
  status: string;
  note: string | null;
  updated_at: string;
}

interface OrderDetail {
  id: number;
  user_id: number;
  address_id: number | null;
  status: string;
  total_amount: number;
  created_at: string;
  items: Array<{
    id: number;
    order_id: number;
    product_id: string | null;
    quantity: number;
    price_at_purchase: number;
    total_price: number;
    product_name: string | null;
  }>;
  tracking: TrackingEntry[];
}

export function OrderTracking() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { getOrderById } = useStore();

  // Try to get local order for fallback
  const localOrder = id ? getOrderById(id) : undefined;

  const [orderDetail, setOrderDetail] = useState<OrderDetail | null>(null);
  const [trackingHistory, setTrackingHistory] = useState<TrackingEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [countdown, setCountdown] = useState('');

  // Determine the backend order ID (it may be numeric or the local id)
  const orderId = id ? parseInt(id, 10) : NaN;
  const isBackendOrder = !isNaN(orderId);

  // Fetch order details + tracking from backend
  const fetchOrderData = useCallback(async (showRefresh = false) => {
    if (!isBackendOrder) return;

    if (showRefresh) setIsRefreshing(true);

    try {
      const [detailRes, trackingRes] = await Promise.all([
        apiService.getOrderDetail(orderId),
        apiService.getOrderTracking(orderId),
      ]);

      if (detailRes.ok && detailRes.data) {
        setOrderDetail(detailRes.data as OrderDetail);
      }

      if (trackingRes.ok && trackingRes.data) {
        setTrackingHistory(trackingRes.data as TrackingEntry[]);
      }

      setError('');
    } catch (err) {
      console.error('Failed to fetch order data:', err);
      setError('Failed to load order details');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [orderId, isBackendOrder]);

  // Initial fetch
  useEffect(() => {
    if (isBackendOrder) {
      fetchOrderData();
    } else {
      setIsLoading(false);
    }
  }, [fetchOrderData, isBackendOrder]);

  // Polling for live updates
  useEffect(() => {
    if (!isBackendOrder) return;

    const currentStatus = orderDetail?.status?.toLowerCase();
    // Don't poll if delivered or cancelled
    if (currentStatus === 'delivered' || currentStatus === 'completed' || currentStatus === 'cancelled') return;

    const timer = setInterval(() => fetchOrderData(), POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [fetchOrderData, isBackendOrder, orderDetail?.status]);

  // Countdown timer for delivery
  useEffect(() => {
    if (!orderDetail && !localOrder) return;
    const createdAt = orderDetail ? new Date(orderDetail.created_at) : localOrder ? new Date(localOrder.createdAt) : null;
    if (!createdAt) return;

    // Estimate 20 min delivery from order creation
    const estDelivery = new Date(createdAt.getTime() + 20 * 60 * 1000);

    const timer = setInterval(() => {
      const diff = Math.max(0, estDelivery.getTime() - Date.now());
      const minutes = Math.floor(diff / 60000);
      const seconds = Math.floor((diff % 60000) / 1000);
      setCountdown(diff <= 0 ? 'Arriving now!' : `${minutes}m ${seconds}s`);
    }, 1000);
    return () => clearInterval(timer);
  }, [orderDetail, localOrder]);

  // Loading state
  if (isLoading) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center p-4">
        <Loader2 size={32} className="animate-spin text-green-500" />
        <p className="mt-4 text-sm text-gray-500">Loading order details...</p>
      </div>
    );
  }

  // Determine what to render
  const currentStatus = orderDetail
    ? normalizeTrackingStatus(orderDetail.status)
    : localOrder
      ? localOrder.status
      : null;

  if (!orderDetail && !localOrder) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center p-4">
        <Package size={56} className="text-gray-200" />
        <h2 className="mt-4 text-2xl font-black text-gray-900">Order not found</h2>
        <p className="mt-2 text-sm text-gray-500">
          {error || 'This order could not be found.'}
        </p>
        <Link to="/orders" className="mt-6 rounded-xl bg-[#22c55e] px-6 py-3 font-semibold text-white">View orders</Link>
      </div>
    );
  }

  const currentStepIndex = ORDER_STEPS.findIndex((s) => s.key === currentStatus);
  const statusMeta = currentStatus ? ORDER_STATUS_META[currentStatus] : null;

  const orderItems = orderDetail?.items ?? localOrder?.items?.map((item) => ({
    id: 0,
    order_id: 0,
    product_id: item.id,
    quantity: item.quantity,
    price_at_purchase: item.price,
    total_price: item.price * item.quantity,
    product_name: item.name,
  })) ?? [];

  const totalAmount = orderDetail?.total_amount ?? localOrder?.totalPrice ?? 0;
  const orderIdDisplay = orderDetail?.id ?? localOrder?.orderNumber ?? id;

  return (
    <div className="min-h-screen bg-white pb-20 sm:pb-8">
      <div className="mx-auto max-w-3xl px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
        {/* Back + Refresh */}
        <div className="mb-4 flex items-center justify-between">
          <button onClick={() => navigate(-1)} className="flex items-center gap-1.5 text-sm font-semibold text-green-700 hover:text-green-800">
            <ArrowLeft size={16} /> Back
          </button>
          {isBackendOrder && (
            <button
              onClick={() => fetchOrderData(true)}
              disabled={isRefreshing}
              className="flex items-center gap-1.5 rounded-lg border border-green-200 px-3 py-1.5 text-xs font-semibold text-green-700 hover:bg-green-50 disabled:opacity-50"
            >
              <RefreshCw size={12} className={isRefreshing ? 'animate-spin' : ''} />
              {isRefreshing ? 'Refreshing...' : 'Refresh'}
            </button>
          )}
        </div>

        {/* Countdown card */}
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
          className="mb-6 overflow-hidden rounded-2xl bg-gradient-to-br from-[#22c55e] to-[#15803d] p-5 text-white shadow-lg shadow-green-200 sm:p-7"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/70">Order #{orderIdDisplay}</p>
              <h1 className="mt-1 text-2xl font-black sm:text-3xl">
                {currentStatus === 'delivered' ? '🎉 Delivered!' : (countdown || 'Calculating...')}
              </h1>
              <p className="mt-0.5 text-xs text-white/80">
                {currentStatus === 'delivered' ? 'Your order has been delivered successfully' : 'Estimated delivery countdown'}
              </p>
              {statusMeta && (
                <span className="mt-2 inline-block rounded-full bg-white/20 px-3 py-1 text-xs font-bold">
                  {statusMeta.label}
                </span>
              )}
            </div>
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/15">
              {currentStatus === 'delivered' ? (
                <CheckCircle2 size={28} />
              ) : (
                <Clock size={28} />
              )}
            </div>
          </div>
        </motion.div>

        {/* Status steps — Live tracking timeline */}
        <div className="rounded-2xl border border-green-100 bg-white p-4 shadow-sm sm:p-6">
          <h2 className="text-base font-black text-gray-900">Order progress</h2>
          {isBackendOrder && (
            <p className="mt-1 text-[10px] text-gray-400 uppercase tracking-wider">Live tracking · Updates every 5s</p>
          )}
          <div className="mt-5 space-y-0">
            {ORDER_STEPS.map((step, index) => {
              const isCompleted = index <= currentStepIndex;
              const isCurrent = index === currentStepIndex;
              const isLast = index === ORDER_STEPS.length - 1;

              // Find matching tracking entry for timestamp
              const matchingTrackingEntry = trackingHistory.find(
                (t) => normalizeTrackingStatus(t.status) === step.key
              );

              return (
                <div key={step.key} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <motion.div
                      initial={isCurrent ? { scale: 0.8 } : {}}
                      animate={isCurrent ? { scale: [0.8, 1.1, 1] } : {}}
                      transition={{ duration: 0.5 }}
                      className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                        isCompleted
                          ? 'bg-green-500 text-white shadow-md shadow-green-200'
                          : 'border-2 border-gray-200 bg-white text-gray-400'
                      } ${isCurrent ? 'ring-3 ring-green-200 ring-offset-1' : ''}`}
                    >
                      {isCompleted ? (
                        <span className="text-sm">{step.icon}</span>
                      ) : (
                        <div className="h-2 w-2 rounded-full bg-gray-300" />
                      )}
                    </motion.div>
                    {!isLast && (
                      <div className={`h-10 w-0.5 ${isCompleted ? 'bg-green-300' : 'bg-gray-200'}`} />
                    )}
                  </div>
                  <div className="pb-8">
                    <p className={`text-sm font-bold ${isCompleted ? 'text-gray-900' : 'text-gray-400'}`}>
                      {step.label}
                    </p>
                    <p className="text-xs text-gray-500">{step.description}</p>
                    {matchingTrackingEntry && (
                      <div className="mt-1">
                        <p className="text-[10px] font-semibold text-green-600">
                          {new Date(matchingTrackingEntry.updated_at).toLocaleString('en-IN', {
                            day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
                          })}
                        </p>
                        {matchingTrackingEntry.note && (
                          <p className="mt-0.5 text-[10px] text-gray-500 italic">{matchingTrackingEntry.note}</p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Tracking History Timeline */}
        {trackingHistory.length > 0 && (
          <div className="mt-4 rounded-2xl border border-green-100 bg-white p-4 shadow-sm sm:p-6">
            <h3 className="text-sm font-black text-gray-900">📋 Tracking History</h3>
            <div className="mt-3 space-y-3">
              {trackingHistory.map((entry) => (
                <div key={entry.id} className="flex items-start gap-3 rounded-lg bg-gray-50 p-3">
                  <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-600">
                    <CheckCircle2 size={12} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-900 capitalize">
                      {entry.status.replace(/_/g, ' ')}
                    </p>
                    {entry.note && (
                      <p className="mt-0.5 text-xs text-gray-500">{entry.note}</p>
                    )}
                    <p className="mt-1 text-[10px] text-gray-400">
                      {new Date(entry.updated_at).toLocaleString('en-IN', {
                        day: 'numeric', month: 'short', year: 'numeric',
                        hour: '2-digit', minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Delivery address */}
        {localOrder?.deliveryAddress && (
          <div className="mt-4 rounded-2xl border border-green-100 bg-white p-4 shadow-sm sm:p-6">
            <h3 className="flex items-center gap-2 text-sm font-black text-gray-900"><MapPin size={14} /> Delivery address</h3>
            <p className="mt-2 text-sm text-gray-600">
              {localOrder.deliveryAddress.name} · {localOrder.deliveryAddress.phone}<br />
              {localOrder.deliveryAddress.street}<br />
              {localOrder.deliveryAddress.city}, {localOrder.deliveryAddress.state} {localOrder.deliveryAddress.pincode}
            </p>
          </div>
        )}

        {/* Order items */}
        <div className="mt-4 rounded-2xl border border-green-100 bg-white p-4 shadow-sm sm:p-6">
          <h3 className="text-sm font-black text-gray-900">
            {orderItems.length} item{orderItems.length === 1 ? '' : 's'}
          </h3>
          <div className="mt-3 divide-y divide-gray-100">
            {orderItems.map((item, idx) => (
              <div key={idx} className="flex items-center gap-3 py-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-50 text-lg">
                  📦
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-gray-900">
                    {item.product_name || `Product ${item.product_id}`}
                  </p>
                  <p className="text-xs text-gray-500">{item.quantity} × {formatCurrency(item.price_at_purchase)}</p>
                </div>
                <p className="text-sm font-bold text-gray-900">{formatCurrency(item.total_price)}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-3 text-base font-black text-gray-900">
            <span>Total</span>
            <span>{formatCurrency(totalAmount)}</span>
          </div>
        </div>

        {/* Help */}
        <div className="mt-4 rounded-2xl border border-green-100 bg-white p-4 shadow-sm sm:p-6">
          <h3 className="flex items-center gap-2 text-sm font-black text-gray-900"><Headphones size={14} /> Need help?</h3>
          <p className="mt-1 text-xs text-gray-500">Our team is here to assist with your order.</p>
          <div className="mt-3 flex gap-3">
            <a href="tel:+918883254695" className="inline-flex items-center gap-1.5 rounded-xl border border-green-200 px-3 py-2 text-xs font-semibold text-green-700 hover:bg-green-50">
              <Phone size={12} /> Call us
            </a>
            <button className="inline-flex items-center gap-1.5 rounded-xl bg-gray-900 px-3 py-2 text-xs font-semibold text-white hover:bg-gray-800">
              <Headphones size={12} /> Chat support
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
