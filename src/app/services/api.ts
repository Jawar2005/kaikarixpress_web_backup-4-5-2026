import type { Address, CartItem, Product, UserProfile } from '../store';
import { PRODUCTS } from '../data';
import { auth } from './firebase';

// ── Backend base URL ─────────────────────────────────────────
// Points to your FastAPI backend running locally.
// When deploying, replace with your production backend URL.
const API_BASE_URL = 'http://localhost:8000/api';
const REQUEST_TIMEOUT_MS = 10_000;

// ── Product cache ────────────────────────────────────────────
// Cache products in localStorage to avoid repeated API calls.
// Auto-refresh after CACHE_TTL_MS expires.
const PRODUCT_CACHE_KEY = 'kxp_products_cache';
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

interface ProductCache {
  data: Product[];
  timestamp: number;
}

const getCachedProducts = (): Product[] | null => {
  try {
    const raw = localStorage.getItem(PRODUCT_CACHE_KEY);
    if (!raw) return null;
    const cache: ProductCache = JSON.parse(raw);
    // Return cached data if not expired
    if (Date.now() - cache.timestamp < CACHE_TTL_MS && cache.data.length > 0) {
      return cache.data;
    }
    return null; // expired
  } catch {
    return null;
  }
};

const setCachedProducts = (products: Product[]): void => {
  try {
    const cache: ProductCache = { data: products, timestamp: Date.now() };
    localStorage.setItem(PRODUCT_CACHE_KEY, JSON.stringify(cache));
  } catch { /* noop */ }
};

// ── User ID management ──────────────────────────────────────
const USER_ID_KEY = 'kxp_user_id';

/**
 * Get the current Firebase ID token.
 * Returns null if user is not authenticated.
 * Firebase auto-refreshes expired tokens.
 */
export const getFirebaseToken = async (): Promise<string | null> => {
  try {
    const user = auth.currentUser;
    if (!user) return null;
    return await user.getIdToken(/* forceRefresh */ false);
  } catch {
    return null;
  }
};

/**
 * Get the cached Firebase token synchronously (for headers).
 * For async-first usage, prefer getFirebaseToken().
 */
export const getAuthToken = (): string | null => {
  try {
    return localStorage.getItem('kxp_firebase_token');
  } catch {
    return null;
  }
};

export const setAuthToken = (token: string): void => {
  try { localStorage.setItem('kxp_firebase_token', token); } catch { /* noop */ }
};

export const clearAuthToken = (): void => {
  try {
    localStorage.removeItem('kxp_firebase_token');
    localStorage.removeItem(USER_ID_KEY);
    localStorage.removeItem(PRODUCT_CACHE_KEY);
  } catch { /* noop */ }
};

export const setBackendUserId = (id: number): void => {
  try { localStorage.setItem(USER_ID_KEY, String(id)); } catch { /* noop */ }
};

export const getBackendUserId = (): number | null => {
  try {
    const val = localStorage.getItem(USER_ID_KEY);
    return val ? parseInt(val, 10) : null;
  } catch { return null; }
};

// ── Types ────────────────────────────────────────────────────

export interface LocationSyncPayload {
  label: string;
  latitude: number;
  longitude: number;
  accuracy?: number;
  capturedAt: string;
  userId?: string | null;
}

export interface AccountSyncPayload {
  id: string;
  name: string;
  email: string;
  phone: string;
  joinedAt?: string;
  location?: LocationSyncPayload | null;
  addresses?: Address[];
  updatedAt: string;
}

export interface OrderSyncPayload {
  id: string;
  orderNumber: string;
  totalPrice: number;
  paymentMethod: string;
  status: string;
  createdAt: string;
  estimatedDelivery: string;
  account: Pick<UserProfile, 'id' | 'name' | 'email' | 'phone'> | null;
  deliveryAddress: Address;
  deliveryLocation?: LocationSyncPayload | null;
  items: Array<{
    productId: string;
    name: string;
    unit: string;
    quantity: number;
    price: number;
    originalPrice?: number;
    category: string;
  }>;
}


interface ApiResponse<T = unknown> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

// ── Backend response types ──────────────────────────────────

interface BackendProduct {
  id: string;
  name: string;
  price: number;
  original_price?: number | null;
  image_url?: string | null;
  category: string;
  is_available: boolean;
  unit: string;
  rating: number;
  review_count: number;
  created_at: string;
  description?: string | null; // Dynamic product description from backend
}

interface BackendOrderItem {
  id: number;
  order_id: number;
  product_id: string | null;
  quantity: number;
  price_at_purchase: number;
  total_price: number;
  product_name?: string | null;
}

interface BackendTrackingRecord {
  id: number;
  order_id: number;
  status: string;
  note?: string | null;
  updated_at: string;
}

interface BackendOrder {
  id: number;
  user_id: number;
  address_id?: number | null;
  status: string;
  total_amount: number;
  created_at: string;
  item_count?: number;
  payment_status?: string;
  payment_method?: string;
  order_note?: string;
}

interface BackendOrderDetail extends BackendOrder {
  items: BackendOrderItem[];
  tracking: BackendTrackingRecord[];
}

interface BackendAddress {
  id: number;
  user_id: number;
  full_address: string;
  city: string;
  state: string;
  pincode: string;
  landmark?: string | null;
  is_default: boolean;
  created_at: string;
}

interface BackendUser {
  id: number;
  name: string;
  phone_number: string;
  email?: string | null;
  created_at: string;
}

// Backend response from POST /api/user/profile
interface BackendProfileResponse extends BackendUser {
  is_new_user: boolean;
}


// ── Helpers ─────────────────────────────────────────────────

const normalizeBackendProduct = (bp: BackendProduct, index: number): Product => ({
  id: String(bp.id),
  name: bp.name?.trim() || `Fresh Pick ${index + 1}`,
  price: Number(bp.price) || 0,
  originalPrice: bp.original_price ? Number(bp.original_price) : undefined,
  image: bp.image_url || PRODUCTS[index % PRODUCTS.length]?.image || '',
  category: bp.category || 'Seasonal',
  isOrganic: false,
  unit: bp.unit || '1 pack',
  rating: bp.rating ? Number(bp.rating) : 4.5,
  reviewCount: bp.review_count ? Number(bp.review_count) : 100,
  isBestseller: false,
  description: bp.description || undefined, // Use backend description
});

const withTimeout = async <T>(promise: Promise<T>, timeoutMs = REQUEST_TIMEOUT_MS): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Request timed out')), timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
};

const getErrorMessage = (error: unknown) => (error instanceof Error ? error.message : 'Unknown error');

/**
 * Build standard headers.
 * Note: Our backend does NOT verify Firebase tokens — it uses phone-based auth.
 * We still send the token for future-proofing but it's optional.
 */
const buildHeaders = (): Record<string, string> => {
  return { 'Content-Type': 'application/json' };
};

// ── HTTP helpers ────────────────────────────────────────────
// All paths are relative to API_BASE_URL (which already includes /api)

const getJson = async <T>(path: string): Promise<ApiResponse<T>> => {
  try {
    const headers = buildHeaders();

    const response = await withTimeout(
      fetch(`${API_BASE_URL}${path}`, { method: 'GET', headers }),
    );

    let data: T | undefined;
    try { data = (await response.json()) as T; } catch { data = undefined; }

    if (!response.ok) {
      return { ok: false, status: response.status, data, error: `Request failed with status ${response.status}` };
    }
    return { ok: true, status: response.status, data };
  } catch (error) {
    return { ok: false, status: 0, error: getErrorMessage(error) };
  }
};

const postJson = async <T>(path: string, payload: unknown): Promise<ApiResponse<T>> => {
  try {
    const headers = buildHeaders();

    const response = await withTimeout(
      fetch(`${API_BASE_URL}${path}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      }),
    );

    let data: T | undefined;
    try { data = (await response.json()) as T; } catch { data = undefined; }

    if (!response.ok) {
      return { ok: false, status: response.status, data, error: `Request failed with status ${response.status}` };
    }
    return { ok: true, status: response.status, data };
  } catch (error) {
    return { ok: false, status: 0, error: getErrorMessage(error) };
  }
};

const putJson = async <T>(path: string, payload: unknown): Promise<ApiResponse<T>> => {
  try {
    const headers = buildHeaders();

    const response = await withTimeout(
      fetch(`${API_BASE_URL}${path}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(payload),
      }),
    );

    let data: T | undefined;
    try { data = (await response.json()) as T; } catch { data = undefined; }

    if (!response.ok) {
      return { ok: false, status: response.status, data, error: `Request failed with status ${response.status}` };
    }
    return { ok: true, status: response.status, data };
  } catch (error) {
    return { ok: false, status: 0, error: getErrorMessage(error) };
  }
};

const deleteJson = async <T>(path: string): Promise<ApiResponse<T>> => {
  try {
    const headers = buildHeaders();

    const response = await withTimeout(
      fetch(`${API_BASE_URL}${path}`, { method: 'DELETE', headers }),
    );

    let data: T | undefined;
    try { data = (await response.json()) as T; } catch { data = undefined; }

    if (!response.ok) {
      return { ok: false, status: response.status, data, error: `Request failed with status ${response.status}` };
    }
    return { ok: true, status: response.status, data };
  } catch (error) {
    return { ok: false, status: 0, error: getErrorMessage(error) };
  }
};

// ── Payload builders (kept for backward compat) ─────────────

export const buildLocationPayload = (
  label: string,
  latitude: number,
  longitude: number,
  accuracy?: number,
  userId?: string | null,
): LocationSyncPayload => ({
  label,
  latitude,
  longitude,
  accuracy,
  capturedAt: new Date().toISOString(),
  userId: userId ?? null,
});

export const buildOrderPayload = (
  order: {
    id: string;
    orderNumber: string;
    totalPrice: number;
    paymentMethod: string;
    status: string;
    createdAt: Date | string;
    estimatedDelivery: Date | string;
    deliveryAddress: Address;
  },
  items: CartItem[],
  account: UserProfile | null,
  deliveryLocation?: LocationSyncPayload | null,
): OrderSyncPayload => ({
  id: order.id,
  orderNumber: order.orderNumber,
  totalPrice: order.totalPrice,
  paymentMethod: order.paymentMethod,
  status: order.status,
  createdAt: new Date(order.createdAt).toISOString(),
  estimatedDelivery: new Date(order.estimatedDelivery).toISOString(),
  account: account
    ? { id: account.id, name: account.name, email: account.email, phone: account.phone }
    : null,
  deliveryAddress: order.deliveryAddress,
  deliveryLocation: deliveryLocation ?? null,
  items: items.map((item) => ({
    productId: item.id,
    name: item.name,
    unit: item.unit,
    quantity: item.quantity,
    price: item.price,
    originalPrice: item.originalPrice,
    category: item.category,
  })),
});


// ── Backend status → Frontend status mapping ─────────────────

export const mapBackendStatus = (backendStatus: string): string => {
  const s = backendStatus.toLowerCase().replace(/_/g, '-');
  const mapping: Record<string, string> = {
    'pending': 'pending',
    'confirmed': 'confirmed',
    'processing': 'packing',
    'packing': 'packing',
    'dispatch': 'dispatch',
    'dispatched': 'dispatch',
    'out-for-delivery': 'out-for-delivery',
    'out_for_delivery': 'out-for-delivery',
    'delivered': 'delivered',
    'completed': 'delivered',
    'cancelled': 'cancelled',
  };
  return mapping[s] || s;
};



// ── API service ─────────────────────────────────────────────
// All paths are relative — API_BASE_URL already includes /api

export const apiService = {
  // ── Products (PUBLIC — no auth needed) ──────────────────
  // ── Fetch single product by ID ──────────────────────────
  // Used by ProductDetail page to get full product data including description.
  async fetchProductById(productId: string): Promise<Product | null> {
    try {
      const response = await getJson<BackendProduct>(`/products/${productId}`);
      if (response.ok && response.data) {
        return normalizeBackendProduct(response.data, 0);
      }
      return null;
    } catch (error) {
      console.error('Error fetching product by ID:', error);
      return null;
    }
  },

  // Fetches from backend with localStorage caching.
  async fetchProducts(forceRefresh = false): Promise<Product[]> {
    // Check cache first (unless force refresh)
    if (!forceRefresh) {
      const cached = getCachedProducts();
      if (cached) {
        console.log('[API] Returning cached products:', cached.length);
        return cached;
      }
    }

    try {
      const response = await withTimeout(
        fetch(`${API_BASE_URL}/products`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
        }),
      );

      if (!response.ok) {
        throw new Error(`Failed to fetch products: ${response.statusText}`);
      }

      const data = await response.json();
      let products: unknown = data;

      // Handle wrapped responses like {products: [...]} or {data: [...]}
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        const payload = data as Record<string, unknown>;
        products = payload.products || payload.data || payload.items || [];
      }

      if (!Array.isArray(products)) {
        return PRODUCTS;
      }

      const normalizedProducts = products.map((product: BackendProduct, index: number) =>
        normalizeBackendProduct(product, index),
      );

      if (normalizedProducts.length > 0) {
        // Cache the fetched products
        setCachedProducts(normalizedProducts);
        console.log('[API] Fetched and cached', normalizedProducts.length, 'products');
        return normalizedProducts;
      }

      return PRODUCTS;
    } catch (error) {
      console.error('Error fetching products:', error);
      // Try cache even if expired
      const staleCache = getCachedProducts();
      if (staleCache) return staleCache;
      return PRODUCTS;
    }
  },

  // ── Auth: Create or get user by phone ─────────────────────
  // Called after Firebase OTP verification succeeds.
  // Backend finds or creates user by phone number (no JWT needed).
  async syncUserByPhone(phone: string, name?: string, email?: string): Promise<ApiResponse<BackendProfileResponse>> {
    return postJson('/user/profile', {
      phone,
      name: name || '',
      email: email || '',
    });
  },

  // ── Users ────────────────────────────────────────────────
  async getUser(userId: number): Promise<ApiResponse<BackendUser>> {
    return getJson(`/users/${userId}`);
  },

  async updateUser(userId: number, updates: { name?: string; email?: string }): Promise<ApiResponse<BackendUser>> {
    return putJson(`/users/${userId}`, updates);
  },

  // ── Addresses ─────────────────────────────────────────────
  async getAddresses(userId: number): Promise<ApiResponse<BackendAddress[]>> {
    return getJson(`/addresses/${userId}`);
  },

  async createAddress(address: {
    user_id: number;
    full_address: string;
    city: string;
    state: string;
    pincode: string;
    landmark?: string;
    is_default?: boolean;
  }): Promise<ApiResponse<BackendAddress>> {
    return postJson('/addresses', address);
  },

  async updateAddress(addressId: number, updates: Partial<{
    full_address: string;
    city: string;
    state: string;
    pincode: string;
    landmark: string;
    is_default: boolean;
  }>): Promise<ApiResponse<BackendAddress>> {
    return putJson(`/addresses/${addressId}`, updates);
  },

  async deleteAddress(addressId: number): Promise<ApiResponse<unknown>> {
    return deleteJson(`/addresses/${addressId}`);
  },

  // ── Orders ────────────────────────────────────────────────
  async createOrder(payload: {
    user_id: number;
    address_id: number;
    items: Array<{ product_id: string; quantity: number }>;
    payment_method?: string;
    order_note?: string;
  }): Promise<ApiResponse<{
    message: string;
    order_id: number;
    total_amount: number;
    status: string;
  }>> {
    return postJson('/orders', payload);
  },

  // ── Unified Order + Payment (creates order THEN Cashfree session) ──
  // POST /api/orders/create
  // This ensures the order exists in DB BEFORE payment is initiated.
  // On payment success, webhook/verify updates order status to confirmed.
  async createOrderWithPayment(payload: {
    user_id: number;
    address_id: number;
    items: Array<{ product_id: string; quantity: number }>;
    order_note?: string;
  }): Promise<ApiResponse<{
    message: string;
    order_id: number;
    total_amount: number;
    status: string;
    payment_status: string;
    order_status: string;
    cashfree_order_id: string;
    kx_order_id: string;
    cf_order_id: string;
    payment_session_id: string;
  }>> {
    return postJson('/orders/create', payload);
  },

  async getUserOrders(userId: number, sort = 'desc', page = 1, limit = 20): Promise<ApiResponse<{
    orders: BackendOrder[];
    pagination: { page: number; limit: number; total: number; total_pages: number };
  }>> {
    return getJson(`/orders/${userId}?sort=${sort}&page=${page}&limit=${limit}`);
  },

  async getOrderDetail(orderId: number): Promise<ApiResponse<BackendOrderDetail>> {
    return getJson(`/orders/detail/${orderId}`);
  },

  // ── Order Tracking ─────────────────────────────────────────
  async getOrderTracking(orderId: number): Promise<ApiResponse<BackendTrackingRecord[]>> {
    return getJson(`/order-tracking/${orderId}`);
  },

  // ── Best Price Feature (DB Lookup) ──────────────────────────
  // GET /api/best-price?product_id=X&quantity=Y
  // Returns the best price from admin-managed best_price table.
  // Frontend handles negotiation logic (compare user price vs best price).
  async getBestPrice(productId: number, quantity: number): Promise<ApiResponse<{
    product_id: number;
    product_name: string;
    quantity: number;
    best_price: number;
    original_price: number;
    discount: number;
    source: string;
  }>> {
    return getJson(`/best-price?product_id=${productId}&quantity=${quantity}`);
  },

  // ── Cancel Payment (user abandoned checkout) ───────────────
  // POST /api/payments/cancel
  // Called when user closes payment page, clicks back, or payment times out.
  // Backend cancels the pending order and restores stock.
  async cancelPayment(payload: {
    order_id?: number;
    kx_order_id?: string;
  }): Promise<ApiResponse<{
    success: boolean;
    message: string;
    payment_status: string;
    order_status: string;
    order_id: number;
  }>> {
    return postJson('/payments/cancel', payload);
  },

  // ── Return Request ──────────────────────────────────────────
  // Submit a return request for a delivered order.
  // Uses POST /api/orders/return
  async requestReturn(payload: {
    order_id: number;
    reason: string;
  }): Promise<ApiResponse<{
    message: string;
    return_status: string;
  }>> {
    return postJson('/orders/return', payload);
  },

  // ── Legacy sync methods (fire-and-forget compatibility) ────
  syncAccount(payload: AccountSyncPayload) {
    return postJson('/accounts', payload);
  },

  syncLocation(payload: LocationSyncPayload) {
    return postJson('/locations', payload);
  },

  submitOrder(payload: OrderSyncPayload) {
    return postJson('/orders', payload);
  },

};
