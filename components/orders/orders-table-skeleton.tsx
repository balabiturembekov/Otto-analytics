'use client';

import { Skeleton } from '@/components/ui/skeleton';

export function OrdersTableSkeleton() {
  const headerKeys = ['header-1', 'header-2', 'header-3', 'header-4', 'header-5'];
  const rowKeys = ['row-1', 'row-2', 'row-3', 'row-4', 'row-5', 'row-6', 'row-7', 'row-8'];
  const cellKeys = ['cell-1', 'cell-2', 'cell-3', 'cell-4', 'cell-5'];
  const pageKeys = ['page-1', 'page-2', 'page-3', 'page-4', 'page-5'];

  return (
    <div className="space-y-4" aria-label="Bestelltabelle wird geladen">
      {/* Фильтры skeleton */}
      <div className="border border-[#1a1a1a] bg-black p-4 rounded-sm" aria-label="Filter werden geladen">
        <div className="flex flex-col sm:flex-row gap-4">
          <Skeleton className="h-9 flex-1" />
          <Skeleton className="h-9 w-32" />
          <Skeleton className="h-9 w-24" />
        </div>
      </div>

      {/* Таблица skeleton */}
      <div className="border border-[#1a1a1a] bg-black">
        <div className="p-6 border-b border-[#1a1a1a]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <Skeleton className="h-5 w-32 mb-2" />
              <Skeleton className="h-4 w-48" />
            </div>
            <div className="flex items-center gap-3">
              <Skeleton className="h-8 w-24" />
              <Skeleton className="h-8 w-20" />
            </div>
          </div>
          <Skeleton className="h-4 w-40" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[#1a1a1a]">
                {headerKeys.map((key) => (
                  <th key={key} className="text-left p-4">
                    <Skeleton className="h-4 w-24" />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rowKeys.map((rowKey) => (
                <tr key={rowKey} className="border-b border-[#1a1a1a]">
                  {cellKeys.map((cellKey) => (
                    <td key={`${rowKey}-${cellKey}`} className="p-4">
                      <Skeleton className="h-4 w-full" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="p-6 border-t border-[#1a1a1a]">
          <div className="flex items-center justify-center gap-2" aria-label="Paginierung wird geladen">
            <Skeleton className="h-9 w-9" />
            {pageKeys.map((key) => (
              <Skeleton key={key} className="h-9 w-9" />
            ))}
            <Skeleton className="h-9 w-9" />
          </div>
        </div>
      </div>
    </div>
  );
}

