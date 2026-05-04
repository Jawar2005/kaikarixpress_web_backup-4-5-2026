import { type MouseEvent } from 'react';
import { Minus, Plus, Zap } from 'lucide-react';
import { Link } from 'react-router';
import { Product, useStore } from '../store';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { formatCurrency } from '../utils/commerce';
import { DELIVERY_ETA } from '../data';

interface ProductCardProps {
  product: Product;
  compact?: boolean;
}

export function ProductCard({ product }: ProductCardProps) {
  const { cart, addToCart, updateQuantity } = useStore();
  const cartItem = cart.find((item) => item.id === product.id);
  const quantity = cartItem?.quantity || 0;
  const discountAmount = product.originalPrice ? Math.max(0, product.originalPrice - product.price) : 0;

  const increaseQuantity = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (quantity === 0) {
      addToCart(product);
      return;
    }
    updateQuantity(product.id, quantity + 1);
  };

  const decreaseQuantity = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    updateQuantity(product.id, Math.max(0, quantity - 1));
  };

  return (
    <article className="group relative flex flex-col bg-white">
      {/* Image — edge-to-edge, square */}
      <div className="relative">
        <Link to={`/product/${product.id}`} className="block overflow-hidden rounded-xl">
          <div className="aspect-square w-full bg-[#f5f5f5] rounded-xl overflow-hidden">
            <ImageWithFallback
              src={product.image}
              alt={product.name}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              loading="lazy"
            />
          </div>
        </Link>

        {/* ADD button — centered at bottom of image */}
        {quantity === 0 ? (
          <button
            onClick={increaseQuantity}
            className="absolute bottom-2 right-2 rounded-lg border-2 border-[#22c55e] bg-white px-4 py-1 text-[13px] font-extrabold tracking-wider text-[#22c55e] transition-all hover:bg-[#22c55e] hover:text-white active:scale-95"
            aria-label={`Add ${product.name} to cart`}
          >
            ADD
          </button>
        ) : (
          <div className="absolute bottom-2 right-2 flex items-center rounded-lg bg-[#22c55e] text-white">
            <button
              onClick={decreaseQuantity}
              className="flex h-7 w-8 items-center justify-center rounded-l-lg hover:bg-[#16a34a] active:scale-90"
              aria-label={`Decrease ${product.name}`}
            >
              <Minus size={14} />
            </button>
            <span className="flex h-7 w-8 items-center justify-center bg-[#16a34a] text-sm font-bold">{quantity}</span>
            <button
              onClick={increaseQuantity}
              className="flex h-7 w-8 items-center justify-center rounded-r-lg hover:bg-[#16a34a] active:scale-90"
              aria-label={`Increase ${product.name}`}
            >
              <Plus size={14} />
            </button>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col px-2.5 pb-2.5 pt-2">
        {/* Price row — green badge style */}
        <div className="flex items-center gap-1.5">
          <span className="rounded-md bg-[#22c55e] px-1.5 py-0.5 text-[13px] font-extrabold text-white">
            {formatCurrency(product.price)}
          </span>
          {product.originalPrice && (
            <span className="text-xs text-gray-400 line-through">
              {formatCurrency(product.originalPrice)}
            </span>
          )}
        </div>

        {/* Discount tag */}
        {discountAmount > 0 && (
          <p className="mt-0.5 text-[11px] font-bold text-[#22c55e]">
            ₹{discountAmount} OFF
          </p>
        )}

        {/* Name */}
        <Link to={`/product/${product.id}`} className="mt-1 block">
          <h3 className="line-clamp-2 text-[13px] font-semibold leading-snug text-gray-800">{product.name}</h3>
        </Link>
        <p className="mt-0.5 text-[11px] text-gray-400">{product.unit}</p>

        {/* Delivery ETA */}
        <div className="mt-auto flex items-center gap-0.5 pt-1.5 text-[10px] text-gray-400">
          <Zap size={10} className="text-amber-500" />
          <span>{DELIVERY_ETA}</span>
        </div>
      </div>
    </article>
  );
}
