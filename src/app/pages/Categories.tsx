import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { LayoutGrid } from 'lucide-react';
import { CATEGORIES, CATEGORY_ICONS, CATEGORY_DESCRIPTIONS, PRODUCTS } from '../data';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../store';

export function Categories() {
  const { products } = useStore();
  const productsArray = products.length > 0 ? products : PRODUCTS;
  const [activeCategory, setActiveCategory] = useState('All');
  const categories = CATEGORIES;

  const filteredProducts = useMemo(() => {
    if (activeCategory === 'All') return productsArray;
    if (activeCategory === 'Organic') return productsArray.filter((p) => p.isOrganic);
    return productsArray.filter((p) => p.category === activeCategory);
  }, [activeCategory, productsArray]);

  return (
    <div className="min-h-screen bg-white pb-20 sm:pb-8">
      <div className="mx-auto max-w-7xl px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-4 sm:mb-6">
          <div className="flex items-center gap-2">
            <LayoutGrid size={24} className="text-[#22c55e]" />
            <h1 className="text-2xl font-black text-gray-900 sm:text-3xl">Categories</h1>
          </div>
          <p className="mt-1 text-sm text-gray-600">Browse by category to find exactly what you need.</p>
        </motion.div>

        <div className="flex flex-col gap-4 lg:flex-row lg:gap-6">
          {/* Sidebar - desktop / Top tabs - mobile */}
          <div className="lg:w-56 lg:shrink-0">
            {/* Mobile: horizontal scroll */}
            <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar lg:hidden">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold transition-all ${
                    activeCategory === cat
                      ? 'bg-[#22c55e] text-white shadow-sm'
                      : 'bg-white text-gray-700 shadow-sm hover:bg-[#f0fdf4]'
                  }`}
                >
                  {cat !== 'All' && CATEGORY_ICONS[cat] ? `${CATEGORY_ICONS[cat]} ` : ''}{cat}
                </button>
              ))}
            </div>

            {/* Desktop: vertical sidebar */}
            <nav className="sticky top-20 hidden lg:block">
              <div className="overflow-hidden rounded-2xl border border-green-100 bg-white shadow-sm">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setActiveCategory(cat)}
                    className={`flex w-full items-center gap-3 border-l-3 px-4 py-3 text-left text-sm font-semibold transition-all ${
                      activeCategory === cat
                        ? 'border-l-[#22c55e] bg-[#f0fdf4] text-[#16a34a]'
                        : 'border-l-transparent text-gray-700 hover:bg-[#f8fdf9]'
                    }`}
                  >
                    {cat !== 'All' && CATEGORY_ICONS[cat] && (
                      <span className="text-base">{CATEGORY_ICONS[cat]}</span>
                    )}
                    <div>
                      <p>{cat}</p>
                      {cat !== 'All' && CATEGORY_DESCRIPTIONS[cat] && (
                        <p className="mt-0.5 text-[11px] font-normal text-gray-400">{CATEGORY_DESCRIPTIONS[cat]}</p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </nav>
          </div>

          {/* Products grid */}
          <div className="flex-1">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold text-gray-600">
                {filteredProducts.length} product{filteredProducts.length === 1 ? '' : 's'}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {filteredProducts.map((product) => (
                <ProductCard key={product.id} product={product} compact />
              ))}
            </div>
            {filteredProducts.length === 0 && (
              <div className="rounded-2xl bg-white py-16 text-center">
                <p className="text-lg font-bold text-gray-900">No products in this category</p>
                <button
                  onClick={() => setActiveCategory('All')}
                  className="mt-4 rounded-xl bg-[#22c55e] px-5 py-2.5 text-sm font-semibold text-white"
                >
                  View all products
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
