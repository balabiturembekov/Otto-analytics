'use client';

import { memo, useMemo, useCallback } from 'react';
import { OttoAnalytics } from '@/lib/otto-api';
import { ShoppingCart, DollarSign, TrendingUp, Package } from 'lucide-react';

interface StatsCardsProps {
  analytics: OttoAnalytics;
}

function StatsCardsComponent({ analytics }: StatsCardsProps) {
  const formatCurrency = useCallback((amount: number) => {
    return new Intl.NumberFormat('de-DE', {
      style: 'currency',
      currency: 'EUR',
    }).format(amount);
  }, []);

  // Мемоизируем количество статусов отдельно, чтобы избежать проблем с объектом
  // Используем строку ключей для сравнения вместо JSON.stringify (более эффективно)
  const statusCount = useMemo(() => {
    return Object.keys(analytics.ordersByStatus || {}).length;
  }, [analytics.ordersByStatus]);

  const cards = useMemo(() => [
    {
      title: 'Gesamt Bestellungen',
      value: analytics.totalOrders,
      icon: ShoppingCart,
    },
    {
      title: 'Gesamtumsatz',
      value: formatCurrency(analytics.totalRevenue),
      icon: DollarSign,
    },
    {
      title: 'Durchschnittlicher Bestellwert',
      value: formatCurrency(analytics.averageOrderValue),
      icon: TrendingUp,
    },
    {
      title: 'Bestellstatus',
      value: statusCount,
      icon: Package,
    },
  ], [analytics.totalOrders, analytics.totalRevenue, analytics.averageOrderValue, statusCount, formatCurrency]);

  return (
    <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-4">
      {cards.map((card, index) => {
        const Icon = card.icon;
        return (
          <div
            key={index}
            className="border border-[#1a1a1a] bg-black/80 p-4 rounded-sm hover:border-[#333] transition-colors"
          >
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-white/60">{card.title}</p>
              <Icon className="h-4 w-4 text-white/50" />
            </div>
            <p className="text-xl font-semibold tracking-tight text-white">{card.value}</p>
          </div>
        );
      })}
    </div>
  );
}

// Кастомная функция сравнения для memo - сравниваем только примитивные значения
export const StatsCards = memo(StatsCardsComponent, (prevProps, nextProps) => {
  // Сравниваем примитивные значения аналитики
  if (prevProps.analytics.totalOrders !== nextProps.analytics.totalOrders) return false;
  if (prevProps.analytics.totalRevenue !== nextProps.analytics.totalRevenue) return false;
  if (prevProps.analytics.averageOrderValue !== nextProps.analytics.averageOrderValue) return false;
  
  // Сравниваем объект ordersByStatus через JSON.stringify (только для сравнения в memo)
  // Это выполняется только при изменении пропсов, не при каждом рендере
  const prevStatus = JSON.stringify(prevProps.analytics.ordersByStatus || {});
  const nextStatus = JSON.stringify(nextProps.analytics.ordersByStatus || {});
  if (prevStatus !== nextStatus) return false;
  
  return true; // true означает, что пропсы равны, перерендер не нужен
});

