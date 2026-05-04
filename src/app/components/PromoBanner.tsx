import { useCallback, useEffect, useState } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router';
import { PROMO_BANNERS } from '../data';

export function PromoBanner() {
  const navigate = useNavigate();
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true, align: 'start' });
  const [activeIndex, setActiveIndex] = useState(0);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setActiveIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    emblaApi.on('select', onSelect);
    onSelect();

    // Auto-play
    const interval = setInterval(() => {
      if (emblaApi.canScrollNext()) {
        emblaApi.scrollNext();
      } else {
        emblaApi.scrollTo(0);
      }
    }, 4000);

    return () => {
      clearInterval(interval);
      emblaApi.off('select', onSelect);
    };
  }, [emblaApi, onSelect]);

  const handleBannerClick = (category: string) => {
    navigate(`/?category=${encodeURIComponent(category)}`);
  };

  return (
    <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl">
      <div ref={emblaRef} className="overflow-hidden">
        <div className="flex">
          {PROMO_BANNERS.map((banner) => (
            <div
              key={banner.id}
              className="min-w-0 flex-[0_0_100%]"
            >
              <button
                onClick={() => handleBannerClick(banner.category)}
                className="relative flex h-[140px] w-full items-center overflow-hidden rounded-2xl px-5 py-4 text-left sm:h-[180px] sm:rounded-3xl sm:px-8 sm:py-6 md:h-[200px]"
                style={{ background: banner.bgGradient }}
              >
                <div className="relative z-10 max-w-[70%]">
                  <h3 className="text-lg font-black leading-tight text-white sm:text-2xl md:text-3xl">
                    {banner.title}
                  </h3>
                  <p className="mt-1 text-xs text-white/80 sm:mt-2 sm:text-sm">
                    {banner.subtitle}
                  </p>
                  <div className="mt-3 inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-sm sm:mt-4 sm:px-4 sm:py-2 sm:text-sm">
                    {banner.ctaText}
                    <ChevronRight size={14} />
                  </div>
                </div>

                {/* Decorative circles */}
                <div className="absolute -right-8 -top-8 h-40 w-40 rounded-full bg-white/10 sm:h-56 sm:w-56" />
                <div className="absolute -bottom-6 right-12 h-24 w-24 rounded-full bg-white/5 sm:h-32 sm:w-32" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Dots */}
      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
        {PROMO_BANNERS.map((banner, index) => (
          <button
            key={banner.id}
            onClick={() => emblaApi?.scrollTo(index)}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              index === activeIndex
                ? 'w-6 bg-white'
                : 'w-1.5 bg-white/50'
            }`}
            aria-label={`Go to slide ${index + 1}`}
          />
        ))}
      </div>
    </div>
  );
}
