import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Product {
  id: string;
  name: string;
  price: number;
  originalPrice?: number;
  image: string;
  category: string;
  isOrganic?: boolean;
  unit: string;
  rating?: number; // 0-5
  reviewCount?: number; // number of reviews
  isBestseller?: boolean; // bestseller badge
  description?: string; // Dynamic description from backend
}

export interface CartItem extends Product {
  quantity: number;
  bestPriceApplied?: boolean;  // true when best price is active
  currentPrice?: number;       // stores selling price before best price was applied (for revert)
}

export interface Address {
  id: string;
  name: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  pincode: string;
  isDefault?: boolean;
}

export interface Order {
  id: string;
  orderNumber: string;
  items: CartItem[];
  totalPrice: number;
  deliveryAddress: Address;
  status: 'pending' | 'confirmed' | 'packing' | 'dispatch' | 'out-for-delivery' | 'delivered' | 'cancelled' | 'preparing' | 'on-the-way';
  paymentMethod: string;
  createdAt: Date | string;
  estimatedDelivery: Date | string;
  trackingUpdates: TrackingUpdate[];
  return_status?: 'none' | 'return_requested' | 'approved' | 'rejected'; // Return request status
}

export interface TrackingUpdate {
  timestamp: Date | string;
  status: string;
  message: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  profileImage?: string;
  joinedAt?: string;
}

export interface LocationDetails {
  latitude: number;
  longitude: number;
  accuracy?: number;
  capturedAt: string;
}

export interface PriceRequest {
  id: string;
  cartItemId: string;
  productId: string;
  productName: string;
  quantity: number;
  originalPrice: number;
  requestedPrice: number;
  status: 'pending' | 'accepted' | 'rejected' | 'counter-offer';
  counterOfferPrice?: number;
  requestedAt: Date | string;
  respondedAt?: Date | string;
  expiresAt: Date | string;
  userId: string;
}

interface AppState {
  cart: CartItem[];
  isCartOpen: boolean;
  location: string;
  locationDetails: LocationDetails | null;
  user: UserProfile | null;
  products: Product[];
  isLoadingProducts: boolean;
  productsError: string | null;
  addresses: Address[];
  orders: Order[];
  selectedAddress: Address | null;
  wishlist: string[]; // Product IDs
  recentlyViewed: string[]; // Product IDs
  couponCode: string | null;
  discount: number;
  orderNotes: string;
  returnUrl: string | null;
  _bestPriceRemovedForProduct: string | null; // Tracks when best price is removed due to qty decrease
  addToCart: (product: Product) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  toggleCart: () => void;
  openCart: () => void;
  closeCart: () => void;
  setLocation: (loc: string) => void;
  setLocationDetails: (details: LocationDetails | null) => void;
  clearCart: () => void;
  setUser: (user: UserProfile | null) => void;
  updateUser: (updates: Partial<UserProfile>) => void;
  setProducts: (products: Product[]) => void;
  setIsLoadingProducts: (loading: boolean) => void;
  setProductsError: (error: string | null) => void;
  addAddress: (address: Address) => void;
  updateAddress: (id: string, address: Address) => void;
  deleteAddress: (id: string) => void;
  setSelectedAddress: (address: Address | null) => void;
  createOrder: (order: Order) => void;
  getOrders: () => Order[];
  getOrderById: (id: string) => Order | undefined;
  updateOrderStatus: (id: string, status: Order['status']) => void;
  // Best price — simple apply/clear, no DB writes
  applyBestPrice: (productId: string, finalPrice: number) => void;
  clearBestPrice: (productId: string) => void;
  addToWishlist: (productId: string) => void;
  removeFromWishlist: (productId: string) => void;
  isInWishlist: (productId: string) => boolean;
  addRecentlyViewed: (productId: string) => void;
  applyCoupon: (code: string, discountAmount: number) => void;
  removeCoupon: () => void;
  setOrderNotes: (notes: string) => void;
  setReturnUrl: (url: string | null) => void;
}

const normalizeAddresses = (addresses: Address[]) => {
  const defaultAddress = addresses.find((address) => address.isDefault) ?? addresses[0];

  return addresses.map((address) => ({
    ...address,
    isDefault: defaultAddress ? address.id === defaultAddress.id : false,
  }));
};

// Best price logic is handled entirely by the backend.
// No frontend simulation needed.

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
  cart: [],
  isCartOpen: false,
  location: 'Detecting location...',
  locationDetails: null,
  user: null,
  products: [],
  isLoadingProducts: false,
  productsError: null,
  addresses: [],
  orders: [],
  selectedAddress: null,
  wishlist: [],
  recentlyViewed: [],
  couponCode: null,
  discount: 0,
  orderNotes: '',
  returnUrl: null,
  _bestPriceRemovedForProduct: null,

  addToCart: (product) =>
    set((state) => {
      const existing = state.cart.find((item) => item.id === product.id);
      if (existing) {
        return {
          cart: state.cart.map((item) =>
            item.id === product.id
              ? { ...item, quantity: item.quantity + 1 }
              : item
          ),
        };
      }
      return { cart: [...state.cart, { ...product, quantity: 1 }] };
    }),

  removeFromCart: (productId) =>
    set((state) => ({
      cart: state.cart.filter((item) => item.id !== productId),
    })),

  updateQuantity: (productId, quantity) =>
    set((state) => {
      const currentItem = state.cart.find((item) => item.id === productId);

      // ── QUANTITY DECREASE RULE ─────────────────────────────
      // If user DECREASES quantity AND a best price was applied,
      // REMOVE the best price and reset to current_price.
      // Best price was based on the higher quantity — it's no longer valid.
      let shouldResetPrice = false;
      if (
        currentItem &&
        quantity < currentItem.quantity &&
        currentItem.bestPriceApplied
      ) {
        shouldResetPrice = true;
      }

      return {
        cart: state.cart
          .map((item) => {
            if (item.id !== productId) return item;
            if (shouldResetPrice) {
              // Reset to current_price — best price removed
              return {
                ...item,
                quantity: Math.max(0, quantity),
                price: item.currentPrice ?? item.price,
                bestPriceApplied: false,
                currentPrice: undefined,
              };
            }
            return { ...item, quantity: Math.max(0, quantity) };
          })
          .filter((item) => item.quantity > 0),
        // Flag for UI toast alert
        _bestPriceRemovedForProduct: shouldResetPrice ? productId : null,
      };
    }),

  toggleCart: () =>
    set((state) => {
      const next = !state.isCartOpen;
      if (next) {
        document.body.classList.add('cart-open');
      } else {
        document.body.classList.remove('cart-open');
      }
      return { isCartOpen: next };
    }),

  openCart: () => {
    document.body.classList.add('cart-open');
    set({ isCartOpen: true });
  },

  closeCart: () => {
    document.body.classList.remove('cart-open');
    set({ isCartOpen: false });
  },

  setLocation: (loc) =>
    set({
      location: loc,
    }),

  setLocationDetails: (details) =>
    set({
      locationDetails: details,
    }),

  clearCart: () => {
    document.body.classList.remove('cart-open');
    set({
      cart: [],
      isCartOpen: false,
      couponCode: null,
      discount: 0,
      orderNotes: '',
    });
  },

  setUser: (user) =>
    set({
      user,
    }),

  updateUser: (updates) =>
    set((state) => ({
      user: state.user ? { ...state.user, ...updates } : state.user,
    })),

  setProducts: (products) =>
    set({
      products,
    }),

  setIsLoadingProducts: (loading) =>
    set({
      isLoadingProducts: loading,
    }),

  setProductsError: (error) =>
    set({
      productsError: error,
    }),

  addAddress: (address) =>
    set((state) => {
      const shouldBeDefault = address.isDefault || state.addresses.length === 0;
      const nextAddresses = normalizeAddresses([
        ...state.addresses,
        { ...address, isDefault: shouldBeDefault },
      ]);
      const nextSelectedAddress =
        nextAddresses.find((item) => item.id === address.id) ??
        nextAddresses.find((item) => item.isDefault) ??
        null;

      return {
        addresses: nextAddresses,
        selectedAddress: nextSelectedAddress,
      };
    }),

  updateAddress: (id, address) =>
    set((state) => {
      const nextAddresses = normalizeAddresses(
        state.addresses.map((addr) => (addr.id === id ? address : addr)),
      );

      return {
        addresses: nextAddresses,
        selectedAddress:
          nextAddresses.find((addr) => addr.id === id) ??
          nextAddresses.find((addr) => addr.isDefault) ??
          null,
      };
    }),

  deleteAddress: (id) =>
    set((state) => {
      const nextAddresses = normalizeAddresses(
        state.addresses.filter((addr) => addr.id !== id),
      );

      return {
        addresses: nextAddresses,
        selectedAddress:
          state.selectedAddress?.id === id
            ? nextAddresses.find((addr) => addr.isDefault) ?? null
            : state.selectedAddress,
      };
    }),

  setSelectedAddress: (address) =>
    set({
      selectedAddress: address,
    }),

  createOrder: (order) =>
    set((state) => ({
      orders: [order, ...state.orders],
    })),

  getOrders: () => {
    return get().orders;
  },

  getOrderById: (id) => {
    return get().orders.find((order) => order.id === id);
  },

  updateOrderStatus: (id, status) =>
    set((state) => ({
      orders: state.orders.map((order) =>
        order.id === id ? { ...order, status } : order
      ),
    })),

  // ── Best Price: simple apply/clear ──────────────────────────
  // No DB writes. Just updates cart item price locally.
  applyBestPrice: (productId, finalPrice) =>
    set((state) => ({
      cart: state.cart.map((item) =>
        item.id === productId
          ? {
              ...item,
              currentPrice: item.currentPrice ?? item.price, // save current_price for revert
              price: finalPrice,
              bestPriceApplied: true,
            }
          : item,
      ),
    })),

  clearBestPrice: (productId) =>
    set((state) => ({
      cart: state.cart.map((item) =>
        item.id === productId && item.bestPriceApplied
          ? {
              ...item,
              price: item.currentPrice ?? item.price, // revert to current_price
              bestPriceApplied: false,
              currentPrice: undefined,
            }
          : item,
      ),
    })),

  addToWishlist: (productId) =>
    set((state) => ({
      wishlist: state.wishlist.includes(productId) ? state.wishlist : [...state.wishlist, productId],
    })),

  removeFromWishlist: (productId) =>
    set((state) => ({
      wishlist: state.wishlist.filter((id) => id !== productId),
    })),

  isInWishlist: (productId) => {
    return get().wishlist.includes(productId);
  },

  addRecentlyViewed: (productId) =>
    set((state) => {
      const filtered = state.recentlyViewed.filter((id) => id !== productId);
      return {
        recentlyViewed: [productId, ...filtered].slice(0, 12),
      };
    }),

  applyCoupon: (code, discountAmount) =>
    set({
      couponCode: code,
      discount: discountAmount,
    }),

  removeCoupon: () =>
    set({
      couponCode: null,
      discount: 0,
    }),

  setOrderNotes: (notes) =>
    set({
      orderNotes: notes,
    }),

  setReturnUrl: (url) =>
    set({
      returnUrl: url,
    }),
}),
    {
      name: 'karixpress-store',
      partialize: (state) => ({
        cart: state.cart,
        location: state.location,
        locationDetails: state.locationDetails,
        user: state.user,
        addresses: state.addresses,
        orders: state.orders,
        selectedAddress: state.selectedAddress,
        wishlist: state.wishlist,
        recentlyViewed: state.recentlyViewed,
      }),
    },
  ),
);
