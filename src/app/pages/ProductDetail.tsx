import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { motion } from 'motion/react';
import { ArrowLeft, ChevronRight, Clock, Heart, Loader2, Minus, Plus, ShieldCheck, ShoppingCart, Star } from 'lucide-react';
import { PRODUCTS, DELIVERY_ETA } from '../data';
import { useStore } from '../store';
import { apiService } from '../services/api';
import { ImageWithFallback } from '../components/figma/ImageWithFallback';
import { ProductCard } from '../components/ProductCard';
import { formatCurrency } from '../utils/commerce';

/**
 * ProductDetail page.
 *
 * ✅ Fetches product from backend via GET /api/products/:id
 * ✅ Shows dynamic description from backend
 * ✅ Falls back to local product data if backend is unavailable
 */
export function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    cart, addToCart, updateQuantity, products, addRecentlyViewed,
    wishlist, addToWishlist, removeFromWishlist,
  } = useStore();

  // Loading & error states for product fetch
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [backendProduct, setBackendProduct] = useState<import('../store').Product | null>(null);

  // Fetch product details from backend
  useEffect(() => {
    if (!id) return;

    const fetchProduct = async () => {
      setIsLoading(true);
      setFetchError('');

      try {
        // Fetch from backend: GET /api/products/:id
        const fetched = await apiService.fetchProductById(id);
        if (fetched) {
          setBackendProduct(fetched);
        }
      } catch (err) {
        console.error('Failed to fetch product details:', err);
        setFetchError('Could not load product details from server.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchProduct();
  }, [id]);

  // Track recently viewed
  useEffect(() => {
    if (id) addRecentlyViewed(id);
  }, [id, addRecentlyViewed]);

  // Use backend product if available, else fall back to local data
  const productsArray = products.length > 0 ? products : PRODUCTS;
  const localProduct = productsArray.find((item) => item.id === id);
  const product = backendProduct ?? localProduct;

  const cartItem = product ? cart.find((item) => item.id === product.id) : undefined;
  const quantity = cartItem?.quantity || 0;
  const isWishlisted = product ? wishlist.includes(product.id) : false;

  const similarProducts = useMemo(() => {
    if (!product) return [];
    return productsArray
      .filter((p) => p.category === product.category && p.id !== product.id)
      .slice(0, 6);
  }, [product, productsArray]);

  // ── Loading state ──────────────────────────────────────────
  if (isLoading && !localProduct) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white p-4">
        <div className="flex flex-col items-center gap-3">
          <Loader2 size={32} className="animate-spin text-green-500" />
          <p className="text-sm text-gray-500">Loading product details...</p>
        </div>
      </div>
    );
  }

  // ── Product not found ──────────────────────────────────────
  if (!product) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white p-4">
        <div className="text-center">
          <h2 className="text-2xl font-extrabold text-gray-900">Product not found</h2>
          <p className="mt-2 text-gray-600">This product may have sold out.</p>
          <button onClick={() => navigate(-1)} className="mt-6 rounded-xl bg-[#22c55e] px-6 py-3 font-semibold text-white">Go back</button>
        </div>
      </div>
    );
  }

  const discountPercentage = product.originalPrice
    ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
    : 0;

  // Dynamic description: use backend description if available, else generate a fallback
  const productDescription = product.description
    || `Fresh ${product.name.toLowerCase()} sourced from trusted farms and packed for quick delivery. Perfect for daily cooking, healthy salads, and wholesome meals.`;

  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-7xl px-0 sm:px-6 sm:py-6 lg:px-8">
        <div className="flex flex-col overflow-hidden bg-white md:rounded-2xl md:border md:border-gray-100 md:flex-row">
          {/* Image */}
          <div className="relative flex aspect-square w-full items-center justify-center border-b border-gray-100 bg-[#f5f5f5] p-6 md:w-1/2 md:border-b-0 md:border-r md:p-8">
            {discountPercentage > 0 && (
              <div className="absolute left-3 top-3 z-10 rounded-full bg-[#22c55e] px-3 py-1 text-xs font-bold text-white">{discountPercentage}% OFF</div>
            )}

            {/* Back button - mobile */}
            <button
              onClick={() => navigate(-1)}
              className="absolute left-3 top-3 z-10 rounded-full bg-white/80 p-2 backdrop-blur-sm md:hidden"
              style={discountPercentage > 0 ? { top: '48px' } : {}}
            >
              <ArrowLeft size={18} className="text-gray-900" />
            </button>

            {/* Wishlist button */}
            <button
              onClick={() => isWishlisted ? removeFromWishlist(product.id) : addToWishlist(product.id)}
              className={`absolute right-3 top-3 z-10 rounded-full p-2.5 transition-colors ${isWishlisted ? 'bg-rose-50 text-rose-500' : 'bg-white/80 text-gray-400 backdrop-blur-sm hover:text-rose-500'}`}
            >
              <Heart size={20} fill={isWishlisted ? 'currentColor' : 'none'} />
            </button>

            <motion.div initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
              <ImageWithFallback src={product.image} alt={product.name} className="h-full max-h-[440px] w-full rounded-2xl object-cover" />
            </motion.div>
          </div>

          {/* Info */}
          <div className="flex w-full flex-col p-4 sm:p-6 md:w-1/2 md:p-8 lg:p-10">
            {/* Breadcrumbs - desktop */}
            <div className="mb-4 hidden items-center gap-1.5 text-xs text-gray-500 md:flex">
              <Link to="/" className="hover:text-green-600">Home</Link>
              <ChevronRight size={12} />
              <Link to={`/?category=${encodeURIComponent(product.category)}`} className="hover:text-green-600">{product.category}</Link>
              <ChevronRight size={12} />
              <span className="text-gray-900">{product.name}</span>
            </div>

            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-green-700">{product.category}</p>
            <h1 className="mt-1.5 text-2xl font-extrabold text-gray-900 sm:text-3xl">{product.name}</h1>
            <p className="mt-1 text-sm text-gray-500">{product.unit}</p>

            {product.rating && (
              <div className="mt-3 flex items-center gap-2">
                <div className="flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-xs font-bold text-green-700">
                  <Star size={11} className="fill-green-600" /> {product.rating.toFixed(1)}
                </div>
                {product.reviewCount && (
                  <span className="text-xs text-gray-500">{product.reviewCount.toLocaleString()} reviews</span>
                )}
              </div>
            )}

            <div className="mt-5 flex items-end gap-2">
              <span className="text-3xl font-extrabold text-gray-900">{formatCurrency(product.price)}</span>
              {product.originalPrice && (
                <span className="mb-0.5 text-base text-gray-400 line-through">{formatCurrency(product.originalPrice)}</span>
              )}
            </div>

            <p className="mt-1.5 text-xs text-amber-700 font-semibold">💡 Add to cart and ask for best price in the cart!</p>

            {/* Fetch error notice */}
            {fetchError && (
              <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
                ⚠️ {fetchError}
              </div>
            )}

            <div className="my-5 h-px bg-gray-100" />

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-gray-100 bg-gray-50 p-3">
                <Clock size={18} className="text-green-600" />
                <p className="mt-2 text-xs font-bold uppercase text-green-700">Delivery</p>
                <p className="text-sm font-bold text-gray-900">{DELIVERY_ETA}</p>
              </div>
              <div className="rounded-xl border border-gray-100 bg-gray-50 p-3">
                <ShieldCheck size={18} className="text-orange-500" />
                <p className="mt-2 text-xs font-bold uppercase text-orange-700">Quality</p>
                <p className="text-sm font-bold text-gray-900">Fresh & hand-picked</p>
              </div>
            </div>

            <div className="mt-6">
              {quantity === 0 ? (
                <button
                  onClick={() => addToCart(product)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#22c55e] px-5 py-3.5 text-base font-bold text-white transition-colors hover:bg-[#16a34a] active:scale-[0.98]"
                >
                  <ShoppingCart size={18} /> Add to cart
                </button>
              ) : (
                <div className="flex w-full items-center justify-between rounded-xl border border-gray-200 bg-gray-50 p-2">
                  <button onClick={() => updateQuantity(product.id, quantity - 1)} className="flex h-11 w-11 items-center justify-center rounded-lg bg-white text-green-600">
                    <Minus size={18} />
                  </button>
                  <span className="text-xl font-extrabold text-gray-900">{quantity}</span>
                  <button onClick={() => updateQuantity(product.id, quantity + 1)} className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#22c55e] text-white">
                    <Plus size={18} />
                  </button>
                </div>
              )}
            </div>

            {/* ── Dynamic Product Description ── */}
            <div className="mt-6">
              <h3 className="text-base font-extrabold text-gray-900">About this product</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-gray-600">
                {productDescription}
              </p>
            </div>
          </div>
        </div>

        {/* Similar Products */}
        {similarProducts.length > 0 && (
          <section className="mt-8 px-3 sm:px-0">
            <h2 className="mb-3 text-lg font-extrabold text-gray-900">Similar Products</h2>
            <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar sm:grid sm:grid-cols-3 sm:overflow-visible lg:grid-cols-6">
              {similarProducts.map((p) => (
                <div key={p.id} className="w-[148px] shrink-0 sm:w-auto">
                  <ProductCard product={p} compact />
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
