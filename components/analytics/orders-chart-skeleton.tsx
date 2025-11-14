'use client';

import { Skeleton } from '@/components/ui/skeleton';

export function OrdersChartSkeleton() {
  return (
    <div className="border border-[#1a1a1a] bg-black" aria-label="Diagramme werden geladen">
      <div className="p-6 border-b border-[#1a1a1a]">
        <Skeleton className="h-5 w-48 mb-2" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="p-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* График заказов по датам */}
          <div className="space-y-4">
            <Skeleton className="h-5 w-40" />
            <div className="h-[260px]">
              <Skeleton className="h-full w-full" />
            </div>
          </div>
          
          {/* График выручки по датам */}
          <div className="space-y-4">
            <Skeleton className="h-5 w-40" />
            <div className="h-[260px]">
              <Skeleton className="h-full w-full" />
            </div>
          </div>
          
          {/* График по статусам */}
          <div className="space-y-4">
            <Skeleton className="h-5 w-40" />
            <div className="h-[280px]">
              <Skeleton className="h-full w-full" />
            </div>
          </div>
          
          {/* Топ товаров */}
          <div className="space-y-4">
            <Skeleton className="h-5 w-40" />
            <div className="h-[280px]">
              <Skeleton className="h-full w-full" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

