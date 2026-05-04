export function ProductCardSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`bg-white ${compact ? 'p-0' : 'p-0'}`}>
      <div className={`animate-shimmer rounded-xl ${compact ? 'aspect-square' : 'aspect-square'} w-full`} />
      <div className="px-0.5 pb-1 pt-4">
        <div className="h-5 w-16 animate-shimmer rounded-md" />
        <div className="mt-2 h-4 w-full animate-shimmer rounded" />
        <div className="mt-1 h-3 w-12 animate-shimmer rounded" />
        <div className="mt-2 h-3 w-20 animate-shimmer rounded" />
      </div>
    </div>
  );
}

export function ProductShelfSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} compact />
      ))}
    </div>
  );
}
