import { useEffect, useRef, useState } from 'react';
import { Home, LayoutGrid, ShoppingCart, User } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { useStore } from '../store';
import { getCartItemCount } from '../utils/commerce';

const NAV_ITEMS = [
  { path: '/', icon: Home, label: 'Home' },
  { path: '/categories', icon: LayoutGrid, label: 'Categories' },
  { path: '/cart-open', icon: ShoppingCart, label: 'Cart', isCart: true },
  { path: '/profile', icon: User, label: 'Account' },
];

export function BottomNav() {
  const location = useLocation();
  const { cart, openCart } = useStore();
  const cartCount = getCartItemCount(cart);
  const [visible, setVisible] = useState(true);
  const lastScrollY = useRef(0);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      if (currentScrollY < 80) {
        setVisible(true);
      } else if (currentScrollY > lastScrollY.current + 10) {
        setVisible(false);
      } else if (currentScrollY < lastScrollY.current - 10) {
        setVisible(true);
      }
      lastScrollY.current = currentScrollY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <nav
      className={`fixed bottom-0 left-0 right-0 z-40 border-t border-gray-200 bg-white/95 backdrop-blur-lg transition-transform duration-300 sm:hidden ${
        visible ? 'translate-y-0' : 'translate-y-full'
      }`}
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="flex items-center justify-around px-2 py-1.5">
        {NAV_ITEMS.map((item) => {
          const isActive = item.isCart
            ? false
            : location.pathname === item.path ||
              (item.path === '/' && location.pathname === '/');
          const Icon = item.icon;

          if (item.isCart) {
            return (
              <button
                key={item.path}
                onClick={openCart}
                className="relative flex flex-col items-center gap-0.5 px-3 py-2 text-gray-500"
              >
                <div className="relative">
                  <Icon size={22} />
                  {cartCount > 0 && (
                    <span className="absolute -right-2 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#22c55e] px-1 text-[9px] font-bold text-white">
                      {cartCount}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-medium">{item.label}</span>
              </button>
            );
          }

          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex flex-col items-center gap-0.5 px-3 py-2 transition-colors ${
                isActive ? 'text-[#22c55e]' : 'text-gray-500'
              }`}
            >
              <Icon size={22} strokeWidth={isActive ? 2.5 : 2} />
              <span className={`text-[10px] ${isActive ? 'font-bold' : 'font-medium'}`}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
