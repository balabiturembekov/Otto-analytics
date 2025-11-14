'use client';

import { Skeleton } from '@/components/ui/skeleton';
import { ShoppingCart, DollarSign, TrendingUp, Package } from 'lucide-react';

export function StatsCardsSkeleton() {
  const cards = [
    { icon: ShoppingCart },
    { icon: DollarSign },
    { icon: TrendingUp },
    { icon: Package },
  ];

  return (
    <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-4" aria-label="Statistik wird geladen">
      {cards.map((card, index) => {
        const Icon = card.icon;
        return (
          <div
            key={`stats-card-skeleton-${index}`}
            className="border border-[#1a1a1a] bg-black/80 p-4 rounded-sm"
            aria-label="Statistikkarte wird geladen"
          >
            <div className="flex items-center justify-between mb-3">
              <Skeleton className="h-3 w-24" />
              <Icon className="h-4 w-4 text-white/20" />
            </div>
            <Skeleton className="h-7 w-32" />
          </div>
        );
      })}
    </div>
  );
}

