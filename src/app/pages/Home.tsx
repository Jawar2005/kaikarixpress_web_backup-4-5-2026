import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ChevronRight, Sparkles, Zap, Leaf } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { CATEGORIES, CATEGORY_DESCRIPTIONS, CATEGORY_ICONS, DELIVERY_ETA } from '../data';
import { ProductCard } from '../components/ProductCard';
import { ProductShelfSkeleton } from '../components/ProductCardSkeleton';
import { PromoBanner } from '../components/PromoBanner';
import { apiService } from '../services/api';
import { useStore } from '../store';

type SortOption = 'popular' | 'price-low' | 'price-high' | 'name' | 'rating';

const SORT_LABELS: Record<SortOption, string> = {
  popular: 'Most Popular',
  'price-low': 'Price: Low to High',
  'price-high': 'Price: High to Low',
  name: 'Name: A to Z',
  rating: 'Top Rated',
};

const SHELF_CONFIGS = [
  {
    id: 'bestsellers',
    title: "Today's Bestsellers",
    targetCategory: 'All',
    description: 'What everyone is ordering right now.',
    predicate: (_cat: string, _org?: boolean, isBestseller?: boolean) => Boolean(isBestseller),
  },
  {
    id: 'seasonal',
    title: "Season's Freshest Picks",
    targetCategory: 'Seasonal',
    description: 'Fresh arrivals straight from the farm.',
    predicate: (category: string) => category === 'Seasonal',
  },
  {
    id: 'exotics',
    title: 'Lowest Prices on Exotics',
    targetCategory: 'Exotic Veggies',
    description: 'Premium produce at unbeatable prices.',
    predicate: (category: string) => category === 'Exotic Veggies',
  },
  {
    id: 'fruits',
    title: 'Fresh Fruits',
    targetCategory: 'Fresh Fruits',
    description: 'Hand-picked ripe fruits delivered fresh.',
    predicate: (category: string) => category === 'Fresh Fruits',
  },
  {
    id: 'roots',
    title: 'Daily Kitchen Staples',
    targetCategory: 'Root Vegetables',
    description: 'Essentials for curries, snacks and everyday cooking.',
    predicate: (category: string) => category === 'Root Vegetables' || category === 'Leafy Greens',
  },
];

export function Home() {

  const [searchParams, setSearchParams] = useSearchParams();
  const [sortBy, setSortBy] = useState<SortOption>('popular');
  const { products, isLoadingProducts, productsError, setProducts, setIsLoadingProducts, setProductsError, recentlyViewed } =
    useStore();
  const hasFetchedRef = useRef(false);

  // ── Initial product load ───────────────────────────────────
  useEffect(() => {
    const loadProducts = async () => {
      setIsLoadingProducts(true);
      setProductsError(null);

      try {
        const fetchedProducts = await apiService.fetchProducts();
        setProducts(fetchedProducts);
      } catch (error) {
        setProductsError(error instanceof Error ? error.message : 'Unable to load products right now.');
      } finally {
        setIsLoadingProducts(false);
      }
    };

    if (!hasFetchedRef.current) {
      hasFetchedRef.current = true;
      void loadProducts();
    }
  }, [setProducts, setIsLoadingProducts, setProductsError]);

  // ── Silent background refresh every 20 seconds ─────────────
  // Fetches products from backend and updates the cache silently.
  // No loading spinner shown — runs completely in the background.
  useEffect(() => {
    const SILENT_REFRESH_MS = 20_000; // 20 seconds

    const silentRefresh = async () => {
      try {
        // forceRefresh=true bypasses localStorage cache and hits the backend
        const freshProducts = await apiService.fetchProducts(true);
        if (freshProducts.length > 0) {
          setProducts(freshProducts);
        }
      } catch {
        // Silent — don't show errors for background refreshes
      }
    };

    const interval = setInterval(silentRefresh, SILENT_REFRESH_MS);
    return () => clearInterval(interval);
  }, [setProducts]);

  const productsArray = Array.isArray(products) ? products : [];
  const activeCategory = searchParams.get('category') || 'All';

  const rankedProducts = useMemo(() => {
    return [...productsArray].sort((left, right) => {
      switch (sortBy) {
        case 'price-low':
          return left.price - right.price;
        case 'price-high':
          return right.price - left.price;
        case 'name':
          return left.name.localeCompare(right.name);
        case 'rating':
          return (right.rating ?? 0) - (left.rating ?? 0);
        default: {
          const leftScore =
            (left.rating ?? 0) * 100 + (left.reviewCount ?? 0) + Number(Boolean(left.originalPrice)) * 250;
          const rightScore =
            (right.rating ?? 0) * 100 + (right.reviewCount ?? 0) + Number(Boolean(right.originalPrice)) * 250;
          return rightScore - leftScore;
        }
      }
    });
  }, [productsArray, sortBy]);

  const filteredCategoryProducts = useMemo(() => {
    return rankedProducts.filter((product) => {
      if (activeCategory === 'All') return true;
      if (activeCategory === 'Organic') return Boolean(product.isOrganic);
      return product.category === activeCategory;
    });
  }, [activeCategory, rankedProducts]);

  const shelfProducts = useMemo(() => {
    return SHELF_CONFIGS.map((section) => ({
      ...section,
      products: rankedProducts
        .filter((p) => section.predicate(p.category, p.isOrganic, p.isBestseller))
        .slice(0, 10),
    })).filter((section) => section.products.length > 0);
  }, [rankedProducts]);

  const recentProducts = useMemo(() => {
    return recentlyViewed
      .map((id) => productsArray.find((p) => p.id === id))
      .filter(Boolean)
      .slice(0, 8) as typeof productsArray;
  }, [recentlyViewed, productsArray]);

  const browseCategories = useMemo(
    () => CATEGORIES.filter((c) => c !== 'All'),
    [],
  );

  const setCategory = (category: string) => {
    if (category === 'All') {
      setSearchParams({});
      return;
    }
    setSearchParams({ category });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const showShelfView = activeCategory === 'All';

  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-7xl px-3 pt-4 sm:px-6 sm:pt-6 lg:px-8">
        {/* Promo Banner */}
        {showShelfView && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <PromoBanner />
          </motion.div>
        )}

        {/* Delivery info strip */}
        {showShelfView && (
          <div className="mt-4 flex flex-wrap items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 border border-gray-100 sm:text-sm">
              <Zap size={14} className="text-[#22c55e]" />
              {DELIVERY_ETA} delivery
            </div>
            <div className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 border border-gray-100 sm:text-sm">
              <Sparkles size={14} className="text-amber-500" />
              {productsArray.length}+ fresh items
            </div>
            <div className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 border border-gray-100 sm:text-sm">
              <Leaf size={14} className="text-emerald-600" />
              Farm fresh daily
            </div>
          </div>
        )}

        {/* Category pills - mobile horizontal scroll */}
        <section className="mt-4 lg:hidden">
          <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
            <button
              onClick={() => setCategory('All')}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeCategory === 'All' ? 'bg-[#22c55e] text-white' : 'bg-white text-gray-700 border border-gray-100'
              }`}
            >
              All
            </button>
            {browseCategories.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  activeCategory === cat ? 'bg-[#22c55e] text-white' : 'bg-white text-gray-700 border border-gray-100'
                }`}
              >
                {CATEGORY_ICONS[cat]} {cat}
              </button>
            ))}
          </div>
        </section>

        {/* Sort bar for filtered view */}
        {!showShelfView && (
          <section className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2.5 border border-gray-100">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#15803d]">{activeCategory}</p>
              <p className="text-xs text-gray-500">{filteredCategoryProducts.length} products</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCategory('All')}
                className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-200"
              >
                ← All
              </button>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs font-semibold text-gray-700 outline-none"
              >
                {Object.entries(SORT_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
          </section>
        )}

        {productsError && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {productsError}
          </div>
        )}

        {isLoadingProducts ? (
          <div className="mt-6 space-y-8">
            {[1, 2].map((i) => (
              <div key={i}>
                <div className="mb-3 h-6 w-48 animate-shimmer rounded" />
                <ProductShelfSkeleton count={6} />
              </div>
            ))}
          </div>
        ) : showShelfView ? (
          <div className="space-y-8 pb-4 pt-4">
            {/* Product Shelves */}
            {shelfProducts.map((section, index) => (
              <motion.section
                key={section.id}
                initial={{ opacity: 0, y: 14}}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.04}}
              >
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-extrabold tracking-tight text-gray-900 sm:text-xl">{section.title}</h2>
                    <p className="mt-0.5 text-xs text-gray-500 sm:text-sm">{section.description}</p>
                  </div>
                  <button
                    onClick={() => setCategory(section.targetCategory)}
                    className="inline-flex shrink-0 items-center gap-0.5 text-xs font-bold text-[#16a34a] transition-colors hover:text-[#15803d] sm:text-sm"
                  >
                    See All
                    <ChevronRight size={14} />
                  </button>
                </div>

                {/* Horizontal scroll on mobile, grid on desktop */}
                <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar sm:grid sm:grid-cols-3 sm:overflow-visible sm:pb-0 lg:grid-cols-5 xl:grid-cols-6">
                  {section.products.map((product) => (
                    <div key={`${section.id}-${product.id}`} className="w-[148px] shrink-0 sm:w-auto">
                      <ProductCard product={product} compact />
                    </div>
                  ))}
                </div>
              </motion.section>
            ))}

            {/* Recently Viewed */}
            {recentProducts.length > 0 && (
              <section>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-lg font-extrabold tracking-tight text-gray-900 sm:text-xl">Recently Viewed</h2>
                </div>
                <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar sm:grid sm:grid-cols-3 sm:overflow-visible sm:pb-0 lg:grid-cols-5 xl:grid-cols-6">
                  {recentProducts.map((product) => (
                    <div key={`recent-${product.id}`} className="w-[148px] shrink-0 sm:w-auto">
                      <ProductCard product={product} compact />
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Shop by Category */}
            <section>
              <div className="mb-3">
                <h2 className="text-lg font-extrabold tracking-tight text-gray-900 sm:text-xl">Shop by Category</h2>
                <p className="mt-0.5 text-xs text-gray-500 sm:text-sm">Browse aisles and find what you need.</p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {browseCategories.map((category) => (
                  <button
                    key={category}
                    onClick={() => setCategory(category)}
                    className="group flex items-center gap-3 rounded-xl border border-gray-100 bg-white p-3 text-left transition-all hover:border-gray-200 sm:p-4"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-gray-50 text-lg sm:h-12 sm:w-12 sm:text-xl">
                      {CATEGORY_ICONS[category] || '🥗'}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-gray-900 sm:text-base">{category}</h3>
                      <p className="text-[11px] text-gray-500 line-clamp-1 sm:text-xs">
                        {CATEGORY_DESCRIPTIONS[category] ?? 'Fresh products'}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </div>
        ) : filteredCategoryProducts.length > 0 ? (
          <section className="pb-6 pt-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
              {filteredCategoryProducts.map((product) => (
                <ProductCard key={product.id} product={product} compact />
              ))}
            </div>
          </section>
        ) : (
          <div className="mt-6 rounded-xl border border-gray-100 bg-white py-16 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-gray-50 text-[#22c55e]">
              <Sparkles size={22} />
            </div>
            <h3 className="text-lg font-bold text-gray-900">No products found</h3>
            <button
              onClick={() => setCategory('All')}
              className="mt-4 rounded-xl bg-[#22c55e] px-5 py-2.5 text-sm font-semibold text-white"
            >
              Browse all products
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
