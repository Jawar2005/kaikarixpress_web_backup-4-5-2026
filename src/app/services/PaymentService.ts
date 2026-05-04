/**
 * PaymentService.ts
 * ─────────────────────────────────────────────────────────────
 * Cashfree Payment Gateway – API service layer.
 *
 * Responsibilities:
 *  • Create payment orders via backend (never exposes Cashfree keys)
 *  • Verify payment status via backend
 *  • Open Cashfree checkout using official JS SDK (no manual URLs)
 *  • Guard against duplicate order creation (idempotency via localStorage)
 *  • Handle timeouts and network errors gracefully
 * ─────────────────────────────────────────────────────────────
 */

import { load } from '@cashfreepayments/cashfree-js';
import type { CartItem, Address } from '../store';

// ── Backend base URL ─────────────────────────────────────────
// Points to your FastAPI backend running locally.
// When deploying, replace with your production backend URL.
// Includes /api prefix to match backend router configuration.
const PAYMENT_API_BASE = 'http://localhost:8000/api';

// ── Cashfree SDK mode ────────────────────────────────────────
// Must match backend's CASHFREE_BASE_URL:
//   • Backend uses https://sandbox.cashfree.com/pg  → set 'sandbox'
//   • Backend uses https://api.cashfree.com/pg      → set 'production'
// Your .env has production keys (cfsk_ma_prod_*) so this MUST be 'production'
const CASHFREE_MODE: 'sandbox' | 'production' = 'production';

// ── Constants ────────────────────────────────────────────────
const REQUEST_TIMEOUT_MS = 15_000;
const PENDING_ORDER_KEY = 'kxp_pending_order';
const CHECKOUT_CONTEXT_KEY = 'kxp_checkout_context';

// ── Types ────────────────────────────────────────────────────

/** Payload sent to backend. Must match CreatePaymentOrderRequest Pydantic schema. */
export interface CreateOrderPayload {
  customer_id: string;
  customer_phone: string;
  order_amount: number;
  customer_name?: string;
  customer_email?: string;
  order_note?: string;
  app_order_id?: number;
}

/** Response from POST /payments/create-order */
export interface CreateOrderResponse {
  success: boolean;
  message?: string;
  order_id: string;
  kx_order_id?: string;
  cf_order_id?: string;
  payment_session_id?: string;
  order_amount?: number;
  amount?: number;
  status?: string;
}

/** Response from GET /payments/verify/:kx_order_id */
export interface VerifyPaymentResponse {
  success: boolean;
  message?: string;
  order_id: string;
  kx_order_id?: string;
  cf_order_id?: string;
  order_status: 'SUCCESS' | 'FAILED' | 'PENDING' | 'NOT_FOUND' | 'PAID' | string;
  payment_status?: string;
  payment_amount?: number;
  payment_method?: string;
  cf_payment_id?: string;
  app_order_id?: number;
  app_order_status?: string;
  payment_details?: {
    payment_id?: string;
    payment_amount?: number;
    payment_method?: string;
  };
}

/** Standardized result wrapper */
export interface PaymentResult<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  status?: number;
}

/** Result from SDK checkout */
export interface CheckoutResult {
  success: boolean;
  orderId: string;
  error?: string;
}

// ── Helpers ──────────────────────────────────────────────────

/** Race a promise against a timeout */
const withTimeout = <T>(promise: Promise<T>, ms = REQUEST_TIMEOUT_MS): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Request timed out. Please try again.')), ms);
  });

  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
};

/** Normalize any thrown value into a readable string */
const toErrorMessage = (err: unknown): string => {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  return 'Something went wrong. Please try again.';
};

// ── Pending-order idempotency helpers ────────────────────────

/** Store a pending order_id so we can resume verification after redirect */
export const setPendingOrder = (orderId: string, meta?: Record<string, unknown>): void => {
  try {
    localStorage.setItem(
      PENDING_ORDER_KEY,
      JSON.stringify({ orderId, createdAt: Date.now(), ...meta }),
    );
  } catch {
    // localStorage may be unavailable — fail silently
  }
};

/** Retrieve the pending order (if any) */
export const getPendingOrder = (): { orderId: string; createdAt: number } | null => {
  try {
    const raw = localStorage.getItem(PENDING_ORDER_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

/** Clear the pending order after successful verification */
export const clearPendingOrder = (): void => {
  try {
    localStorage.removeItem(PENDING_ORDER_KEY);
  } catch {
    // noop
  }
};

// ── Checkout context persistence ─────────────────────────────
// Stores the FULL checkout state (cart, address, payment method, total)
// so PaymentStatus can create an Order after redirect.

export interface CheckoutContext {
  cartItems: CartItem[];
  deliveryAddress: Address;
  paymentMethod: string;
  totalPrice: number;
  orderNotes?: string;
  couponCode?: string;
  discountAmount?: number;
  appOrderId?: number; // Backend order ID — ensures order exists in DB
}

/** Save the full checkout context before opening Cashfree */
export const saveCheckoutContext = (ctx: CheckoutContext): void => {
  try {
    localStorage.setItem(CHECKOUT_CONTEXT_KEY, JSON.stringify(ctx));
  } catch {
    // localStorage may be unavailable — fail silently
  }
};

/** Load the saved checkout context (if any) */
export const loadCheckoutContext = (): CheckoutContext | null => {
  try {
    const raw = localStorage.getItem(CHECKOUT_CONTEXT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CheckoutContext;
  } catch {
    return null;
  }
};

/** Clear the checkout context after order is created */
export const clearCheckoutContext = (): void => {
  try {
    localStorage.removeItem(CHECKOUT_CONTEXT_KEY);
  } catch {
    // noop
  }
};

/** Check if an order is already being processed (prevents duplicates) */
export const hasActiveOrder = (): boolean => {
  const pending = getPendingOrder();
  if (!pending) return false;
  const STALE_THRESHOLD_MS = 30 * 60 * 1000;
  return Date.now() - pending.createdAt < STALE_THRESHOLD_MS;
};

// ── Core API methods ─────────────────────────────────────────

/**
 * Create a payment order via the backend.
 * The backend calls Cashfree's Create Order API and returns session details.
 */
export const createPaymentOrder = async (
  payload: CreateOrderPayload,
): Promise<PaymentResult<CreateOrderResponse>> => {
  try {
    console.log('[Payment] Creating order:', payload);

    const response = await withTimeout(
      fetch(`${PAYMENT_API_BASE}/payments/create-order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          order_amount: payload.order_amount,
          customer_id: payload.customer_id,
          customer_phone: payload.customer_phone,
          customer_name: payload.customer_name || 'Customer',
          customer_email: payload.customer_email || 'customer@kaikarixpress.com',
          order_note: payload.order_note || '',
          app_order_id: payload.app_order_id || null,
        }),
      }),
    );

    let data: CreateOrderResponse;
    try {
      const rawData = (await response.json()) as Record<string, unknown>;
      // Normalize backend response into CreateOrderResponse shape
      data = {
        success: response.ok,
        order_id: String(rawData.kx_order_id || rawData.order_id || ''),
        kx_order_id: String(rawData.kx_order_id || ''),
        cf_order_id: String(rawData.cf_order_id || ''),
        payment_session_id: String(rawData.payment_session_id || ''),
        amount: Number(rawData.amount || rawData.order_amount || 0),
        status: String(rawData.status || ''),
        message: String(rawData.message || rawData.detail || ''),
      };
    } catch {
      return {
        ok: false,
        status: response.status,
        error: `Server returned invalid JSON (HTTP ${response.status}). Is the backend running?`,
      };
    }

    console.log('[Payment] Create order response:', response.status, data);

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        data,
        error: data.message ?? `Order creation failed (HTTP ${response.status})`,
      };
    }

    return { ok: true, status: response.status, data };
  } catch (err) {
    console.error('[Payment] Create order error:', err);
    return { ok: false, error: toErrorMessage(err) };
  }
};

/**
 * Verify payment status via the backend.
 * The backend calls Cashfree's order status API and returns the result.
 */
export const verifyPayment = async (
  orderId: string,
): Promise<PaymentResult<VerifyPaymentResponse>> => {
  try {
    console.log('[Payment] Verifying order:', orderId);

    const response = await withTimeout(
      fetch(`${PAYMENT_API_BASE}/payments/verify/${encodeURIComponent(orderId)}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      }),
    );

    let data: VerifyPaymentResponse;
    try {
      const rawData = (await response.json()) as Record<string, unknown>;
      data = {
        success: response.ok,
        order_id: String(rawData.kx_order_id || rawData.order_id || orderId),
        kx_order_id: String(rawData.kx_order_id || ''),
        cf_order_id: String(rawData.cf_order_id || ''),
        order_status: String(rawData.order_status || rawData.payment_status || 'PENDING'),
        payment_status: String(rawData.payment_status || ''),
        payment_amount: Number(rawData.payment_amount || 0),
        payment_method: String(rawData.payment_method || ''),
        cf_payment_id: String(rawData.cf_payment_id || ''),
        app_order_id: rawData.app_order_id ? Number(rawData.app_order_id) : undefined,
        app_order_status: rawData.app_order_status ? String(rawData.app_order_status) : undefined,
        message: String(rawData.message || rawData.detail || ''),
        payment_details: {
          payment_id: String(rawData.cf_payment_id || ''),
          payment_amount: Number(rawData.payment_amount || 0),
          payment_method: String(rawData.payment_method || ''),
        },
      };
    } catch {
      return {
        ok: false,
        status: response.status,
        error: `Server returned invalid JSON (HTTP ${response.status}). Is the backend running?`,
      };
    }

    console.log('[Payment] Verify response:', response.status, data);

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        data,
        error: data.message ?? `Verification failed (HTTP ${response.status})`,
      };
    }

    return { ok: true, status: response.status, data };
  } catch (err) {
    console.error('[Payment] Verify error:', err);
    return { ok: false, error: toErrorMessage(err) };
  }
};

// ── Cashfree JS SDK Checkout ─────────────────────────────────

// Cache the SDK instance so we only load once
let cashfreeInstance: Awaited<ReturnType<typeof load>> | null = null;

/**
 * Initialize the Cashfree JS SDK (lazy singleton).
 * Mode MUST match backend's Cashfree environment.
 */
const getCashfreeSDK = async () => {
  if (!cashfreeInstance) {
    console.log(`[Cashfree] Loading SDK in ${CASHFREE_MODE} mode...`);
    cashfreeInstance = await load({ mode: CASHFREE_MODE });
    console.log('[Cashfree] SDK loaded successfully');
  }
  return cashfreeInstance;
};

/**
 * Open Cashfree's checkout using the official JS SDK.
 *
 * This replaces manual URL construction (which caused 404 errors).
 * The SDK handles the entire payment UI flow.
 *
 * @param paymentSessionId - Fresh session ID from backend
 * @param orderId - The order ID to track after payment
 */
export const openCashfreeCheckout = async (
  paymentSessionId: string,
  orderId: string,
): Promise<CheckoutResult> => {
  if (!paymentSessionId) {
    return {
      success: false,
      orderId,
      error: 'No payment session ID received from server.',
    };
  }

  try {
    const cashfree = await getCashfreeSDK();

    console.log('[Cashfree] Opening checkout for order:', orderId);

    const result = await cashfree.checkout({
      paymentSessionId,
      redirectTarget: '_self',
    });

    // The SDK returns { error, redirect, paymentDetails }
    if (result.error) {
      console.error('[Cashfree] Checkout error:', result.error);
      return {
        success: false,
        orderId,
        error: result.error.message ?? 'Payment was cancelled or failed.',
      };
    }

    if (result.redirect) {
      // User is being redirected to return_url — verification happens on PaymentStatus page
      return { success: true, orderId };
    }

    // Payment completed without redirect
    return { success: true, orderId };
  } catch (err) {
    console.error('[Cashfree] SDK error:', err);
    return {
      success: false,
      orderId,
      error: err instanceof Error ? err.message : 'Cashfree checkout failed to load.',
    };
  }
};
