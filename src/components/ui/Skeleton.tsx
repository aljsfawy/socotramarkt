import React from 'react';
import { cn } from '../../lib/utils';

export const SkeletonBox: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn('skeleton-shimmer rounded-xl', className)} />
);

export const ListingCardSkeleton: React.FC = () => (
  <div className="overflow-hidden rounded-2xl border border-[#DCE4DF] bg-white">
    <SkeletonBox className="aspect-[4/3] w-full rounded-none" />
    <div className="space-y-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <SkeletonBox className="h-6 w-28" />
        <SkeletonBox className="h-5 w-16 rounded-full" />
      </div>
      <SkeletonBox className="h-5 w-4/5" />
      <div className="flex items-center justify-between pt-2">
        <SkeletonBox className="h-4 w-24" />
        <SkeletonBox className="h-4 w-20" />
      </div>
    </div>
  </div>
);

export const ListingGridSkeleton: React.FC<{ count?: number }> = ({ count = 8 }) => (
  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
    {Array.from({ length: count }).map((_, i) => (
      <ListingCardSkeleton key={i} />
    ))}
  </div>
);
