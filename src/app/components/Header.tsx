import { useDeferredValue, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Clock3,
  Heart,
  LogOut,
  MapPin,
  Menu,
  Navigation,
  Search,
  ShoppingCart,
  User,
  X,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router';
import logoImg from '@/assets/kkx.png';
import { CATEGORIES, PRODUCTS } from '../data';
import { buildLocationPayload, apiService } from '../services/api';
import { useStore } from '../store';
import { formatCurrency, getCartItemCount } from '../utils/commerce';
import { ImageWithFallback } from './figma/ImageWithFallback';

const HOME_CATEGORIES = CATEGORIES;

export function Header() {
  const {
    cart,
    openCart,
    location,
    locationDetails,
    setLocation,
    setLocationDetails,
    products,
    user,
    setUser,
  } = useStore();
  const cartItemCount = getCartItemCount(cart);
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const route = useLocation();
  const activeCategory = useMemo(() => {
    const params = new URLSearchParams(route.search);
    return params.get('category') || 'All';
  }, [route.search]);

  const productsArray = products.length > 0 ? products : PRODUCTS;

  const searchResults = useMemo(() => {
    const normalizedSearch = deferredSearchQuery.trim().toLowerCase();

    if (!normalizedSearch) {
      return [];
    }

    return productsArray
      .filter(
        (product) =>
          product.name.toLowerCase().includes(normalizedSearch) ||
          product.category.toLowerCase().includes(normalizedSearch),
      )
      .slice(0, 8);
  }, [deferredSearchQuery, productsArray]);

  // Close dropdowns on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }

      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setShowProfileMenu(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setShowMobileMenu(false);
    setShowMobileSearch(false);
  }, [route.pathname]);

  useEffect(() => {
    if (showMobileSearch && mobileSearchRef.current) {
      mobileSearchRef.current.focus();
    }
  }, [showMobileSearch]);

  const handleDetectLocation = () => {
    setIsLocating(true);

    if (!navigator.geolocation) {
      setLocation('Location unavailable');
      setLocationDetails(null);
      setIsLocating(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        const locationLabel = `Pinned ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
        const details = {
          latitude,
          longitude,
          accuracy,
          capturedAt: new Date().toISOString(),
        };

        setLocation(locationLabel);
        setLocationDetails(details);
        setIsLocating(false);

        const result = await apiService.syncLocation(
          buildLocationPayload(locationLabel, latitude, longitude, accuracy, user?.id),
        );

        if (!result.ok) {
          console.warn('Location sync failed:', result.error);
        }
      },
      () => {
        setLocation('Location access denied');
        setLocationDetails(null);
        setIsLocating(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      },
    );
  };

  const handleProductSelect = (id: string) => {
    setShowSuggestions(false);
    setSearchQuery('');
    setShowMobileMenu(false);
    setShowMobileSearch(false);
    navigate(`/product/${id}`);
  };

  const handleSearchChange = (event: ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(event.target.value);
    setShowSuggestions(true);
  };

  const handleLogout = () => {
    setUser(null);
    setShowProfileMenu(false);
    setShowMobileMenu(false);
    navigate('/');
  };

  const categoryHref = (category: string) =>
    category === 'All' ? '/' : `/?category=${encodeURIComponent(category)}`;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-gray-100 bg-white/95 backdrop-blur-lg">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
          {/* Main header row */}
          <div className="flex h-14 items-center justify-between gap-2 sm:h-16 lg:h-[68px] lg:gap-4">
            {/* Left: Logo + delivery info */}
            <div className="flex items-center gap-2 lg:min-w-[260px]">
              <button
                onClick={() => setShowMobileMenu((c) => !c)}
                className="rounded-lg p-1.5 text-gray-700 transition-colors hover:bg-gray-100 lg:hidden"
                aria-label="Toggle menu"
              >
                {showMobileMenu ? <X size={20} /> : <Menu size={20} />}
              </button>

              <Link to="/" className="flex items-center gap-2">
                <ImageWithFallback src={logoImg} alt="Karixpress" className="h-8 w-auto object-contain sm:h-9" />
                <div className="hidden sm:block">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#15803d]">Karixpress</p>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-900">
                    <Clock3 size={12} className="text-[#22c55e]" />
                    <span>10 minutes</span>
                  </div>
                </div>
              </Link>

              {/* Desktop location */}
              <button
                onClick={handleDetectLocation}
                className="ml-2 hidden min-w-[180px] items-center gap-2 rounded-lg border border-gray-100 bg-[#fafafa] px-2.5 py-1.5 text-left transition-colors hover:bg-gray-50 lg:flex"
              >
                <div className="rounded-full bg-white p-1.5 text-[#22c55e]">
                  {isLocating ? <Navigation size={13} className="animate-spin" /> : <MapPin size={13} />}
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#15803d]">Delivering to</p>
                  <p className="truncate text-xs font-semibold text-gray-900">
                    {isLocating ? 'Detecting...' : location}
                  </p>
                </div>
              </button>
            </div>

            {/* Center: Desktop Search */}
            <div className="relative hidden flex-1 md:block" ref={searchRef}>
              <div className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-gray-400">
                <Search size={16} />
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={handleSearchChange}
                onFocus={() => setShowSuggestions(true)}
                placeholder='Search for "fresh spinach"'
                className="w-full rounded-lg border border-gray-200 bg-[#fafafa] py-2.5 pl-10 pr-4 text-sm font-medium text-gray-900 outline-none transition-all focus:border-[#22c55e] focus:bg-white focus:ring-2 focus:ring-green-100"
              />

              {showSuggestions && deferredSearchQuery && (
                <div className="absolute left-0 right-0 top-full mt-1.5 overflow-hidden rounded-xl border border-gray-100 bg-white shadow-xl">
                  {searchResults.length > 0 ? (
                    <ul className="max-h-[360px] overflow-y-auto py-1">
                      {searchResults.map((product) => (
                        <li
                          key={product.id}
                          onClick={() => handleProductSelect(product.id)}
                          className="flex cursor-pointer items-center gap-3 px-3 py-2.5 transition-colors hover:bg-gray-50"
                        >
                          <img src={product.image} alt={product.name} className="h-10 w-10 rounded-lg object-cover" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-gray-900">{product.name}</p>
                            <p className="text-xs text-gray-500">
                              {product.category} · {formatCurrency(product.price)}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="px-4 py-4 text-sm text-gray-500">No results for "{deferredSearchQuery}"</div>
                  )}
                </div>
              )}
            </div>

            {/* Right: Actions */}
            <div className="flex items-center gap-1 sm:gap-2 lg:min-w-[220px] lg:justify-end">
              {/* Mobile location */}
              <button
                onClick={handleDetectLocation}
                className="inline-flex items-center gap-1 rounded-lg border border-gray-100 px-2 py-1.5 text-xs font-semibold text-gray-700 lg:hidden"
              >
                {isLocating ? <Navigation size={13} className="animate-spin" /> : <MapPin size={13} />}
                <span className="hidden xs:inline max-w-[80px] truncate">{locationDetails ? 'Pinned' : 'Locate'}</span>
              </button>

              {/* Mobile search toggle */}
              <button
                onClick={() => setShowMobileSearch(true)}
                className="rounded-lg p-2 text-gray-700 transition-colors hover:bg-gray-100 md:hidden"
                aria-label="Search"
              >
                <Search size={20} />
              </button>

              {/* Wishlist */}
              <Link
                to="/wishlist"
                className="hidden items-center rounded-lg p-2 text-gray-700 transition-colors hover:bg-gray-50 sm:flex"
              >
                <Heart size={20} />
              </Link>

              {/* Profile dropdown - desktop */}
              <div className="relative hidden sm:block" ref={profileRef}>
                <button
                  onClick={() => setShowProfileMenu((c) => !c)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                >
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-gray-100 bg-white text-gray-700">
                    <User size={16} />
                  </span>
                  <span className="hidden lg:inline">{user ? user.name.split(' ')[0] : 'Login'}</span>
                </button>

                {showProfileMenu && (
                  <div className="absolute right-0 top-full mt-1.5 w-52 overflow-hidden rounded-xl border border-gray-100 bg-white shadow-xl">
                    {user ? (
                      <>
                        <div className="border-b border-gray-100 bg-gray-50 px-4 py-3">
                          <p className="text-sm font-bold text-gray-900">{user.name}</p>
                          <p className="mt-0.5 text-xs text-gray-500">{user.email}</p>
                        </div>
                        <button
                          onClick={() => { navigate('/profile'); setShowProfileMenu(false); }}
                          className="flex w-full items-center gap-3 px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
                        >
                          <User size={15} /> My profile
                        </button>
                        <button
                          onClick={() => { navigate('/orders'); setShowProfileMenu(false); }}
                          className="flex w-full items-center gap-3 px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
                        >
                          <ShoppingCart size={15} /> My orders
                        </button>
                        <button
                          onClick={() => { navigate('/wishlist'); setShowProfileMenu(false); }}
                          className="flex w-full items-center gap-3 px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
                        >
                          <Heart size={15} /> Wishlist
                        </button>
                        <button
                          onClick={handleLogout}
                          className="flex w-full items-center gap-3 border-t border-gray-100 px-4 py-2.5 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50"
                        >
                          <LogOut size={15} /> Logout
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => { navigate('/login'); setShowProfileMenu(false); }}
                        className="w-full px-4 py-3 text-left text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
                      >
                        Sign in to your account
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Cart */}
              <button
                onClick={openCart}
                className="relative inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-gray-100 bg-white text-gray-700">
                  <ShoppingCart size={16} />
                </span>
                <span className="hidden sm:inline">Cart</span>
                {cartItemCount > 0 && (
                  <span className="absolute right-0 top-0 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#22c55e] px-1 text-[9px] font-bold text-white">
                    {cartItemCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Category ribbon - desktop */}
          {route.pathname === '/' && (
            <div className="hidden items-center gap-1 overflow-x-auto border-t border-gray-50 py-2 lg:flex no-scrollbar">
              {HOME_CATEGORIES.map((category) => {
                const isActive = activeCategory === category;
                return (
                  <Link
                    key={category}
                    to={categoryHref(category)}
                    className={`relative whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                      isActive
                        ? 'bg-[#22c55e] text-white'
                        : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                    }`}
                  >
                    {category}
                  </Link>
                );
              })}
            </div>
          )}

          {/* Mobile menu */}
          {showMobileMenu && (
            <div className="border-t border-gray-100 py-2 lg:hidden">
              <div className="grid gap-1 max-h-[60vh] overflow-y-auto">
                {HOME_CATEGORIES.map((category) => (
                  <Link
                    key={category}
                    to={categoryHref(category)}
                    onClick={() => setShowMobileMenu(false)}
                    className={`rounded-lg px-3 py-2.5 text-sm font-semibold ${
                      activeCategory === category ? 'bg-green-50 text-[#16a34a]' : 'text-gray-700'
                    }`}
                  >
                    {category}
                  </Link>
                ))}
                <div className="mt-1 border-t border-gray-50 pt-1">
                  <Link
                    to="/wishlist"
                    onClick={() => setShowMobileMenu(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-gray-700"
                  >
                    <Heart size={16} /> Wishlist
                  </Link>
                  {user ? (
                    <>
                      <Link
                        to="/profile"
                        onClick={() => setShowMobileMenu(false)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-gray-700"
                      >
                        <User size={16} /> Profile
                      </Link>
                      <button
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-rose-600"
                      >
                        <LogOut size={16} /> Logout
                      </button>
                    </>
                  ) : (
                    <Link
                      to="/login"
                      onClick={() => setShowMobileMenu(false)}
                      className="block rounded-lg bg-[#22c55e] px-3 py-2.5 text-center text-sm font-semibold text-white"
                    >
                      Login
                    </Link>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Mobile full-screen search overlay */}
      {showMobileSearch && (
        <div className="fixed inset-0 z-50 bg-white md:hidden">
          <div className="flex items-center gap-2 border-b border-gray-100 px-3 py-3">
            <button
              onClick={() => { setShowMobileSearch(false); setSearchQuery(''); }}
              className="rounded-lg p-1.5 text-gray-700"
            >
              <X size={20} />
            </button>
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                ref={mobileSearchRef}
                type="text"
                value={searchQuery}
                onChange={handleSearchChange}
                placeholder="Search vegetables, fruits..."
                className="w-full rounded-lg border border-gray-200 bg-[#fafafa] py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#22c55e] focus:bg-white"
              />
            </div>
          </div>
          <div className="max-h-[calc(100vh-60px)] overflow-y-auto">
            {searchResults.length > 0 ? (
              <ul className="py-1">
                {searchResults.map((product) => (
                  <li
                    key={product.id}
                    onClick={() => handleProductSelect(product.id)}
                    className="flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors hover:bg-gray-50"
                  >
                    <img src={product.image} alt={product.name} className="h-12 w-12 rounded-xl object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-gray-900">{product.name}</p>
                      <p className="text-xs text-gray-500">{product.category} · {formatCurrency(product.price)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : deferredSearchQuery ? (
              <div className="px-4 py-8 text-center text-sm text-gray-500">
                No results for "{deferredSearchQuery}"
              </div>
            ) : (
              <div className="px-4 py-8 text-center text-sm text-gray-400">
                Type to search for fresh veggies and fruits
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
