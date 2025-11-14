'use client';

import { memo, useMemo, useCallback } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler,
  type ChartArea,
  type ScriptableContext,
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import { OttoAnalytics } from '@/lib/otto-api';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler
);

interface OrdersChartProps {
  analytics: OttoAnalytics;
}

function OrdersChartComponent({ analytics }: OrdersChartProps) {
  const rainbowStops = useMemo(() => [
    '#FF6B00',
    '#FF3EA5',
    '#8453FF',
    '#3A9BFF',
    '#26FAD1',
  ], []);

  const getGradient = useCallback((
    ctx: CanvasRenderingContext2D,
    area: ChartArea | undefined,
    direction: 'vertical' | 'horizontal' | 'diagonal',
    alpha = 1
  ) => {
    if (!area) return rainbowStops[0];
    let gradient: CanvasGradient;

    switch (direction) {
      case 'horizontal':
        gradient = ctx.createLinearGradient(area.left, 0, area.right, 0);
        break;
      case 'diagonal':
        gradient = ctx.createLinearGradient(area.left, area.bottom, area.right, area.top);
        break;
      default:
        gradient = ctx.createLinearGradient(0, area.bottom, 0, area.top);
    }

    const stops = rainbowStops.length;
    rainbowStops.forEach((color, index) => {
      const stop = index / Math.max(1, stops - 1);
      gradient.addColorStop(stop, alpha === 1 ? color : `${color}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`);
    });
    return gradient;
  }, [rainbowStops]);

  const gridColor = useMemo(() => 'rgba(255, 255, 255, 0.05)', []);

  const ordersByDateFormatted = useMemo(() => {
    return (analytics.ordersByDate || []).map(item => {
      const date = new Date(item.date);
      return {
        label: date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }),
        ...item,
        rawDate: date,
      };
    });
  }, [analytics.ordersByDate]);

  const ordersByDateData = useMemo(() => ({
    labels: ordersByDateFormatted.map(item => item.label),
    datasets: [
      {
        label: 'Anzahl Bestellungen',
        data: ordersByDateFormatted.map(item => item.count),
        borderColor: (context: ScriptableContext<'line'>) => {
          const { ctx, chartArea } = context.chart;
          return getGradient(ctx, chartArea, 'diagonal');
        },
        backgroundColor: (context: ScriptableContext<'line'>) => {
          const { ctx, chartArea } = context.chart;
          return getGradient(ctx, chartArea, 'vertical', 0.15);
        },
        borderWidth: 1.8,
        fill: true,
        tension: 0.35,
        pointRadius: 0,
        pointHoverRadius: 4,
        pointBackgroundColor: '#fff',
        pointBorderColor: '#000',
        pointBorderWidth: 1,
      },
    ],
  }), [ordersByDateFormatted, getGradient]);

  const revenueByDateData = useMemo(() => ({
    labels: ordersByDateFormatted.map(item => item.label),
    datasets: [
      {
        label: 'Umsatz',
        data: ordersByDateFormatted.map(item => item.revenue),
        backgroundColor: (context: ScriptableContext<'bar'>) => {
          const { ctx, chartArea } = context.chart;
          return getGradient(ctx, chartArea, 'vertical');
        },
        borderColor: (context: ScriptableContext<'bar'>) => {
          const { ctx, chartArea } = context.chart;
          return getGradient(ctx, chartArea, 'vertical');
        },
        borderWidth: 1,
        borderRadius: 4,
        borderSkipped: false,
        barPercentage: 0.6,
        categoryPercentage: 0.6,
      },
    ],
  }), [ordersByDateFormatted, getGradient]);

  const revenueByMonthArray = useMemo(() => {
    const revenueByMonthMap = new Map<string, { label: string; revenue: number }>();
    ordersByDateFormatted.forEach(item => {
      // Проверяем валидность даты
      if (!item.rawDate || isNaN(item.rawDate.getTime())) {
        console.warn('Invalid date in ordersByDateFormatted:', item);
        return;
      }
      const key = `${item.rawDate.getUTCFullYear()}-${String(item.rawDate.getUTCMonth() + 1).padStart(2, '0')}`;
      const label = item.rawDate.toLocaleDateString('de-DE', { month: 'short', year: 'numeric' });
      const current = revenueByMonthMap.get(key) || { label, revenue: 0 };
      current.revenue += (item.revenue || 0);
      revenueByMonthMap.set(key, current);
    });
    return Array.from(revenueByMonthMap.values());
  }, [ordersByDateFormatted]);

  const revenueByMonthData = useMemo(() => ({
    labels: revenueByMonthArray.map(item => item.label),
    datasets: [
      {
        label: 'Umsatz nach Monaten',
        data: revenueByMonthArray.map(item => item.revenue),
        borderColor: (context: ScriptableContext<'line'>) => {
          const { ctx, chartArea } = context.chart;
          return getGradient(ctx, chartArea, 'diagonal');
        },
        backgroundColor: (context: ScriptableContext<'line'>) => {
          const { ctx, chartArea } = context.chart;
          return getGradient(ctx, chartArea, 'vertical', 0.12);
        },
        borderWidth: 2,
        fill: true,
        tension: 0.35,
        pointRadius: 3,
        pointHoverRadius: 6,
        pointBackgroundColor: '#fff',
        pointBorderColor: '#000',
        pointBorderWidth: 1,
      },
    ],
  }), [revenueByMonthArray, getGradient]);

  const statusLabels = useMemo(() => {
    return Object.keys(analytics.ordersByStatus || {});
  }, [analytics.ordersByStatus]);

  const statusValues = useMemo(() => {
    return Object.values(analytics.ordersByStatus || {});
  }, [analytics.ordersByStatus]);

  const statusData = useMemo(() => ({
    labels: statusLabels,
    datasets: [
      {
        label: 'Bestellungen nach Status',
        data: statusValues,
        backgroundColor: rainbowStops,
        borderColor: '#0f0f0f',
        borderWidth: 1.2,
      },
    ],
  }), [statusLabels, statusValues, rainbowStops]);

  const topProductsLabels = useMemo(() => {
    return (analytics.topProducts || []).map(p => p.productName);
  }, [analytics.topProducts]);

  const topProductsRevenue = useMemo(() => {
    return (analytics.topProducts || []).map(p => p.revenue);
  }, [analytics.topProducts]);

  const topProductsData = useMemo(() => ({
    labels: topProductsLabels,
    datasets: [
      {
        label: 'Umsatz',
        data: topProductsRevenue,
        backgroundColor: (context: ScriptableContext<'bar'>) => {
          const { ctx, chartArea } = context.chart;
          return getGradient(ctx, chartArea, 'horizontal');
        },
        borderColor: (context: ScriptableContext<'bar'>) => {
          const { ctx, chartArea } = context.chart;
          return getGradient(ctx, chartArea, 'horizontal');
        },
        borderWidth: 1,
        borderRadius: 6,
      },
    ],
  }), [topProductsLabels, topProductsRevenue, getGradient]);

  const baseTooltipFont = useMemo(() => ({ size: 12, weight: 500 as const }), []);

  const chartOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        backgroundColor: '#1a1a1a',
        padding: 8,
        titleFont: baseTooltipFont,
        bodyFont: { size: 12 },
        borderColor: '#333',
        borderWidth: 1,
        cornerRadius: 4,
        displayColors: false,
        titleColor: '#fff',
        bodyColor: '#fff',
      },
    },
  }), [baseTooltipFont]);

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="border border-[#1a1a1a] bg-black p-6">
        <div className="mb-4">
          <h3 className="text-sm font-medium mb-1 text-white">Bestelldynamik</h3>
          <p className="text-xs text-[#999]">Anzahl Bestellungen nach Tagen</p>
        </div>
        <div className="h-[260px]">
          <Line
            data={ordersByDateData}
            options={{
              ...chartOptions,
              scales: {
                y: {
                  beginAtZero: true,
                  grid: {
                    color: gridColor,
                  },
                  ticks: {
                    font: { size: 11 },
                    color: '#999',
                  },
                },
                x: {
                  grid: {
                    display: false,
                  },
                  ticks: {
                    font: { size: 11 },
                    color: '#999',
                  },
                },
              },
            }}
          />
        </div>
      </div>

      <div className="border border-[#1a1a1a] bg-black p-6">
        <div className="mb-4">
          <h3 className="text-sm font-medium mb-1 text-white">Umsatz nach Tagen</h3>
          <p className="text-xs text-[#999]">Umsatzdynamik</p>
        </div>
        <div className="h-[260px]">
          <Bar
            data={revenueByDateData}
            options={{
              ...chartOptions,
              scales: {
                y: {
                  beginAtZero: true,
                  grid: {
                    color: gridColor,
                  },
                  ticks: {
                    font: { size: 11 },
                    color: '#999',
                  },
                },
                x: {
                  grid: {
                    display: false,
                  },
                  ticks: {
                    font: { size: 11 },
                    color: '#999',
                  },
                },
              },
            }}
          />
        </div>
      </div>

      <div className="border border-[#1a1a1a] bg-black p-6">
        <div className="mb-4">
          <h3 className="text-sm font-medium mb-1 text-white">Bestellungen nach Status</h3>
          <p className="text-xs text-[#999]">Bestellverteilung</p>
        </div>
        <div className="flex justify-center h-[260px]">
          <Doughnut
            data={statusData}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              plugins: {
                legend: {
                  display: true,
                  position: 'right',
                  labels: {
                    padding: 8,
                    font: { size: 11 },
                    usePointStyle: true,
                    color: '#fff',
                  },
                },
                tooltip: chartOptions.plugins.tooltip,
              },
              cutout: '60%',
            }}
          />
        </div>
      </div>

      <div className="border border-[#1a1a1a] bg-black p-6">
        <div className="mb-4">
          <h3 className="text-sm font-medium mb-1 text-white">Top Produkte</h3>
          <p className="text-xs text-[#999]">Top 10 Produkte nach Umsatz</p>
        </div>
        <div className="h-[260px]">
          <Bar
            data={topProductsData}
            options={{
              ...chartOptions,
              indexAxis: 'y' as const,
              scales: {
                x: {
                  beginAtZero: true,
                  grid: {
                    color: gridColor,
                  },
                  ticks: {
                    font: { size: 11 },
                    color: '#999',
                  },
                },
                y: {
                  grid: {
                    display: false,
                  },
                  ticks: {
                    font: { size: 11 },
                    color: '#999',
                  },
                },
              },
            }}
          />
        </div>
      </div>

      {revenueByMonthArray.length > 0 && (
        <div className="border border-[#1a1a1a] bg-black p-6 md:col-span-2">
          <div className="mb-4">
            <h3 className="text-sm font-medium mb-1 text-white">Gesamtumsatz nach Monaten</h3>
            <p className="text-xs text-[#999]">
              Konsolidierter Umsatz für jeden Monat des ausgewählten Zeitraums
            </p>
          </div>
          <div className="h-[280px]">
            <Line
              data={revenueByMonthData}
              options={{
                ...chartOptions,
                scales: {
                  y: {
                    beginAtZero: true,
                    grid: {
                      color: gridColor,
                    },
                    ticks: {
                      font: { size: 11 },
                      color: '#999',
                    },
                  },
                  x: {
                    grid: {
                      display: false,
                    },
                    ticks: {
                      font: { size: 11 },
                      color: '#999',
                    },
                  },
                },
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// Кастомная функция сравнения для memo - сравниваем аналитику глубоко
export const OrdersChart = memo(OrdersChartComponent, (prevProps, nextProps) => {
  // Сравниваем примитивные значения
  if (prevProps.analytics.totalOrders !== nextProps.analytics.totalOrders) return false;
  if (prevProps.analytics.totalRevenue !== nextProps.analytics.totalRevenue) return false;
  if (prevProps.analytics.averageOrderValue !== nextProps.analytics.averageOrderValue) return false;
  
  // Сравниваем массивы и объекты через JSON.stringify (только для сравнения в memo)
  // Это выполняется только при изменении пропсов, не при каждом рендере
  const prevOrdersByDate = JSON.stringify(prevProps.analytics.ordersByDate || []);
  const nextOrdersByDate = JSON.stringify(nextProps.analytics.ordersByDate || []);
  if (prevOrdersByDate !== nextOrdersByDate) return false;
  
  const prevOrdersByStatus = JSON.stringify(prevProps.analytics.ordersByStatus || {});
  const nextOrdersByStatus = JSON.stringify(nextProps.analytics.ordersByStatus || {});
  if (prevOrdersByStatus !== nextOrdersByStatus) return false;
  
  const prevTopProducts = JSON.stringify(prevProps.analytics.topProducts || []);
  const nextTopProducts = JSON.stringify(nextProps.analytics.topProducts || []);
  if (prevTopProducts !== nextTopProducts) return false;
  
  return true; // true означает, что пропсы равны, перерендер не нужен
});

