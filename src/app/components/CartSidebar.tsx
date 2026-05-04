import { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { PriceRequestModal } from './PriceRequestModal';
import { useStore, type CartItem } from '../store';
import { calculateCartSavings, calculateCartSubtotal, formatCurrency, getCartItemCount } from '../utils/commerce';

const FREE_DELIVERY_THRESHOLD = 199;

/* ── "Ask for best price" link per cart item ── */
function AskPriceLink({ item, onOpenModal }: { item: CartItem; onOpenModal: () => void }) {
  const { user, clearBestPrice } = useStore();

  if (!user) return null;

  // Best price is active — show "Best price: ₹XX" pill with Clear button
  if (item.bestPriceApplied) {
    return (
      <div className="mt-1.5 flex items-center gap-2">
        <div className="inline-flex items-center gap-1 rounded-full border border-green-200 bg-green-50 px-2.5 py-0.5">
          <Check size={12} className="text-green-600" />
          <span className="text-xs font-semibold text-green-700">Best price: {formatCurrency(item.price)}</span>
        </div>
        <button
          onClick={() => clearBestPrice(item.id)}
          className="text-xs font-semibold text-red-500 hover:text-red-600 transition-colors"
        >
          Clear
        </button>
      </div>
    );
  }

  // Default — show "Ask for best price" link
  return (
    <button
      onClick={onOpenModal}
      className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#22c55e] hover:underline"
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
        <line x1="7" y1="7" x2="7.01" y2="7" />
      </svg>
      Ask for best price
    </button>
  );
}

export function CartSidebar() {
  const navigate = useNavigate();
  const {
    cart,
    isCartOpen,
    closeCart,
    updateQuantity,
    removeFromCart,
  } = useStore();

  const subtotal = calculateCartSubtotal(cart);
  const savings = calculateCartSavings(cart);
  const itemCount = getCartItemCount(cart);
  const deliveryFee = subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : 25;
  const handlingFee = cart.length > 0 ? 5 : 0;
  const total = subtotal + deliveryFee + handlingFee;
  const amountToFreeDelivery = Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal);

  // Modal state
  const [modalItem, setModalItem] = useState<CartItem | null>(null);

  // ── QUANTITY DECREASE ALERT ────────────────────────────────
  // When a best price is removed because user decreased quantity,
  // show a toast alert to explain why.
  const bestPriceRemoved = useStore((s) => s._bestPriceRemovedForProduct);
  useEffect(() => {
    if (bestPriceRemoved) {
      toast.warning('Best price removed', {
        description: 'Best price was based on higher quantity and has been removed.',
        duration: 4000,
      });
      // Clear the flag
      useStore.setState({ _bestPriceRemovedForProduct: null });
    }
  }, [bestPriceRemoved]);

  return (
    <>
      <AnimatePresence>
        {isCartOpen && (
          <>
            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.45 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-[#0f172a]"
              onClick={closeCart}
              aria-label="Close cart"
            />

            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 24, stiffness: 210 }}
              className="fixed inset-y-0 right-0 z-50 flex w-full flex-col bg-white sm:max-w-md"
            >
              {/* Header */}
              <div className="border-b border-gray-100 px-4 py-4 sm:px-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-extrabold text-gray-900">Cart</h2>
                    <p className="text-sm text-gray-500">
                      {itemCount} item{itemCount === 1 ? '' : 's'}
                    </p>
                  </div>
                  <button
                    onClick={closeCart}
                    className="rounded-full p-2 text-gray-400 transition-colors hover:bg-gray-50 hover:text-gray-600"
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>

              {/* Delivery info bar */}
              {cart.length > 0 && (
                <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3 sm:px-5">
                  <div className="flex items-center gap-2">
                    <ShoppingBag size={18} className="text-gray-600" />
                    <div>
                      <p className="text-sm font-bold text-gray-900">Delivering in 8 mins</p>
                      <p className="text-xs text-gray-500">{itemCount} item{itemCount === 1 ? '' : 's'}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Cart items */}
              <div className="flex-1 overflow-y-auto bg-white px-4 py-3 sm:px-5">
                {cart.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                    <ShoppingBag size={48} className="text-gray-200" />
                    <p className="mt-4 text-lg font-extrabold text-gray-900">Your cart is empty</p>
                    <p className="mt-1.5 text-sm text-gray-500">
                      Browse our fresh collection and add items you love.
                    </p>
                    <button
                      onClick={closeCart}
                      className="mt-5 rounded-lg bg-[#22c55e] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-green-600"
                    >
                      Start shopping
                    </button>
                  </div>
                ) : (
                  <>
                    <ul className="divide-y divide-gray-100">
                      {cart.map((item) => (
                        <li key={item.id} className="py-3">
                          <div className="flex gap-3">
                            {/* Product image — clickable to navigate to product detail */}
                            <div
                              className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#f5f5f5] cursor-pointer"
                              onClick={() => { closeCart(); navigate(`/product/${item.id}`); }}
                            >
                              <ImageWithFallback
                                src={item.image}
                                alt={item.name}
                                className="h-full w-full object-cover"
                              />
                            </div>

                            <div className="flex flex-1 flex-col min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <div
                                  className="min-w-0 cursor-pointer"
                                  onClick={() => { closeCart(); navigate(`/product/${item.id}`); }}
                                >
                                  <h3 className="text-sm font-bold text-gray-900">{item.name}</h3>
                                  <p className="text-xs text-gray-400">{item.unit}</p>
                                  <div className="mt-0.5 flex items-center gap-1.5">
                                    {item.originalPrice && item.originalPrice > item.price && (
                                      <span className="text-xs text-gray-400 line-through">
                                        {formatCurrency(item.originalPrice)}
                                      </span>
                                    )}
                                    <span className="text-sm font-extrabold text-gray-900">{formatCurrency(item.price)}</span>
                                  </div>
                                </div>

                                {/* Quantity controls — Zepto style */}
                                <div className="flex items-center rounded-lg bg-[#22c55e] text-white">
                                  {item.quantity === 1 ? (
                                    <button
                                      onClick={() => removeFromCart(item.id)}
                                      className="flex h-8 w-8 items-center justify-center rounded-l-lg bg-[#22c55e] hover:bg-[#16a34a]"
                                      aria-label={`Remove ${item.name}`}
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  ) : (
                                    <button
                                      onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                      className="flex h-8 w-8 items-center justify-center rounded-l-lg bg-[#22c55e] hover:bg-[#16a34a]"
                                      aria-label={`Decrease ${item.name} quantity`}
                                    >
                                      <Minus size={14} />
                                    </button>
                                  )}
                                  <span className="flex h-8 w-8 items-center justify-center bg-[#16a34a] text-sm font-bold">{item.quantity}</span>
                                  <button
                                    onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                    className="flex h-8 w-8 items-center justify-center rounded-r-lg bg-[#22c55e] hover:bg-[#16a34a]"
                                  >
                                    <Plus size={14} />
                                  </button>
                                </div>
                              </div>

                              {/* Ask for best price link */}
                              <AskPriceLink item={item} onOpenModal={() => setModalItem(item)} />
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>

                    {/* Add more items */}
                    <div className="mt-2 border-t border-gray-100 pt-3 text-center">
                      <span className="text-sm text-gray-500">Forgot something? </span>
                      <button onClick={closeCart} className="text-sm font-bold text-[#22c55e] hover:underline">
                        Add More Items
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Bill Summary + Footer */}
              {cart.length > 0 && (
                <div className="border-t border-gray-100 bg-white px-4 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] pt-4 sm:px-5">
                  {/* Bill Summary */}
                  <div className="mb-4">
                    <h3 className="flex items-center gap-2 text-sm font-extrabold text-gray-900">
                      <span>📋</span> Bill Summary
                    </h3>
                    <div className="mt-2 space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-600">Item Total</span>
                        <div className="flex items-center gap-1.5">
                          {savings > 0 && (
                            <span className="text-xs text-gray-400 line-through">
                              {formatCurrency(subtotal + savings)}
                            </span>
                          )}
                          <span className="font-bold text-gray-900">{formatCurrency(subtotal)}</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <div>
                          <span className="text-gray-600">Delivery Fee</span>
                          {deliveryFee > 0 && (
                            <p className="text-[10px] text-[#22c55e] font-semibold">
                              Free above ₹{FREE_DELIVERY_THRESHOLD} (Unlock by adding {formatCurrency(amountToFreeDelivery)} more)
                            </p>
                          )}
                        </div>
                        <span className={`font-bold ${deliveryFee === 0 ? 'text-[#22c55e]' : 'text-gray-900'}`}>
                          {deliveryFee === 0 ? 'FREE' : formatCurrency(deliveryFee)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-600">Handling Fee</span>
                        <span className="font-bold text-gray-900">{formatCurrency(handlingFee)}</span>
                      </div>
                      <div className="flex items-center justify-between border-t border-gray-100 pt-2 text-base">
                        <span className="font-extrabold text-gray-900">To Pay</span>
                        <div className="flex items-center gap-1.5">
                          {savings > 0 && (
                            <span className="text-sm text-gray-400 line-through">
                              {formatCurrency(total + savings)}
                            </span>
                          )}
                          <span className="text-lg font-extrabold text-gray-900">{formatCurrency(total)}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <Link
                    to="/checkout"
                    onClick={closeCart}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#22c55e] px-5 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#16a34a] active:scale-[0.98]"
                  >
                    Proceed to checkout
                    <ArrowRight size={16} />
                  </Link>
                </div>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Price Request Modal */}
      {modalItem && (
        <PriceRequestModal
          item={modalItem}
          isOpen={!!modalItem}
          onClose={() => setModalItem(null)}
        />
      )}
    </>
  );
}
