import { useMemo } from 'react';
import { motion } from 'motion/react';
import { Heart, ShoppingBag } from 'lucide-react';
import { useNavigate } from 'react-router';
import { PRODUCTS } from '../data';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../store';

export function Wishlist() {
  const navigate = useNavigate();
  const { wishlist, products } = useStore();
  const productsArray = products.length > 0 ? products : PRODUCTS;

  const wishlistProducts = useMemo(
    () => wishlist.map((id) => productsArray.find((p) => p.id === id)).filter(Boolean) as typeof productsArray,
    [wishlist, productsArray],
  );

  return (
    <div className="min-h-screen bg-white pb-20 sm:pb-8">
      <div className="mx-auto max-w-6xl px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
          <div className="flex items-center gap-2">
            <Heart size={24} className="text-rose-500" />
            <h1 className="text-2xl font-black text-gray-900 sm:text-3xl">My Wishlist</h1>
          </div>
          <p className="mt-1 text-sm text-gray-600">
            {wishlistProducts.length} saved item{wishlistProducts.length === 1 ? '' : 's'}
          </p>
        </motion.div>

        {wishlistProducts.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-2xl border border-green-100 bg-white py-16 text-center shadow-sm"
          >
            <Heart size={56} className="mx-auto text-gray-200" />
            <h3 className="mt-4 text-xl font-black text-gray-900">Your wishlist is empty</h3>
            <p className="mt-2 text-sm text-gray-500">
              Tap the heart icon on any product to save it here.
            </p>
            <button
              onClick={() => navigate('/')}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#22c55e] px-5 py-3 text-sm font-semibold text-white shadow-sm"
            >
              <ShoppingBag size={16} />
              Start shopping
            </button>
          </motion.div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
            {wishlistProducts.map((product) => (
              <ProductCard key={product.id} product={product} compact />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
