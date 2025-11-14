'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { toast } from 'sonner';
import { DateRangePicker } from '@/components/date-range-picker';
import { StatsCards } from '@/components/analytics/stats-cards';
import { StatsCardsSkeleton } from '@/components/analytics/stats-cards-skeleton';
import { OrdersChart } from '@/components/analytics/orders-chart';
import { OrdersChartSkeleton } from '@/components/analytics/orders-chart-skeleton';
import { OrdersMap } from '@/components/analytics/orders-map';
import { OrdersTable } from '@/components/orders/orders-table';
import { OrdersTableSkeleton } from '@/components/orders/orders-table-skeleton';
import { AnalyticsErrorBoundary } from '@/components/analytics/analytics-error-boundary';
import { OrdersErrorBoundary } from '@/components/orders/orders-error-boundary';
import { AutoRefreshControl } from '@/components/auto-refresh-control';
import { AIRecommendations } from '@/components/ai-recommendations';
import { OttoAnalytics, OttoOrder } from '@/lib/otto-api';
import { Loader2, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { exportAnalyticsToCSV } from '@/lib/export-utils';
import { getCachedAnalytics, setCachedAnalytics, getCachedOrders, setCachedOrders } from '@/lib/cache-utils';

export default function Home() {
  const [startDate, setStartDate] = useState<string>(
    new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );
  const [endDate, setEndDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [analytics, setAnalytics] = useState<OttoAnalytics | null>(null);
  const [orders, setOrders] = useState<OttoOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  // Используем useRef для отслеживания актуального запроса
  const fetchData = async (start: string, end: string, showToast: boolean = true) => {
    // Валидация дат
    const startDateObj = new Date(start);
    const endDateObj = new Date(end);
    
    if (isNaN(startDateObj.getTime()) || isNaN(endDateObj.getTime())) {
      toast.error('Ungültiges Datumsformat');
      setLoading(false);
      return;
    }
    
    if (startDateObj > endDateObj) {
      toast.error('Das Startdatum darf nicht größer als das Enddatum sein');
      setLoading(false);
      return;
    }

    // Проверка на слишком большой период (защита от перегрузки)
    const daysDiff = Math.ceil((endDateObj.getTime() - startDateObj.getTime()) / (1000 * 60 * 60 * 24));
    if (daysDiff > 365) {
      toast.error('Der Zeitraum darf 365 Tage nicht überschreiten');
      setLoading(false);
      return;
    }

    // Проверяем кэш перед запросом
    const cacheKey = { startDate: start, endDate: end };
    const cachedAnalytics = getCachedAnalytics(cacheKey);
    const cachedOrders = getCachedOrders(cacheKey);

    // Если данные есть в кэше, используем их
    // Проверяем актуальность запроса перед использованием кэша
    if (cachedAnalytics && cachedOrders && start === startDate && end === endDate) {
      setAnalytics(cachedAnalytics);
      setOrders(cachedOrders);
      setLoading(false);
      // Обновляем isInitialLoad после первой загрузки из кэша
      if (isInitialLoad) {
        setIsInitialLoad(false);
      }
      if (showToast && !isInitialLoad) {
        toast.success('Daten aus dem Cache geladen', {
          description: `${start} - ${end}`,
        });
      }
      return;
    }
    
    // Если есть частичный кэш, используем его для оптимизации
    // (но все равно делаем запрос для получения полных данных)
    if (cachedAnalytics && start === startDate && end === endDate) {
      setAnalytics(cachedAnalytics);
    }
    if (cachedOrders && start === startDate && end === endDate) {
      setOrders(cachedOrders);
    }

    // Устанавливаем loading только если нет полного кэша
    // Это позволяет показывать частичные данные из кэша без skeleton
    if (!cachedAnalytics || !cachedOrders) {
      setLoading(true);
    }

    // Защита от race conditions
    let isCancelled = false;

    try {
      // URL encoding для безопасности
      const encodedStart = encodeURIComponent(start);
      const encodedEnd = encodeURIComponent(end);
      
      const [analyticsRes, ordersRes] = await Promise.all([
        fetch(`/api/analytics?startDate=${encodedStart}&endDate=${encodedEnd}`),
        fetch(`/api/orders?startDate=${encodedStart}&endDate=${encodedEnd}&pageSize=100`),
      ]);

      // Проверяем, не был ли запрос отменен после получения ответов
      if (start !== startDate || end !== endDate) {
        isCancelled = true;
        return;
      }

      if (!analyticsRes.ok) {
        const errorData = await analyticsRes.json().catch(() => ({}));
        let errorMessage = 'Fehler beim Laden der Analytik';
        if (analyticsRes.status === 401) {
          errorMessage = 'Autorisierungsfehler. Bitte überprüfen Sie den API-Schlüssel in den Einstellungen.';
        } else if (analyticsRes.status === 403) {
          errorMessage = 'Zugriff verweigert. Bitte überprüfen Sie die API-Berechtigungen.';
        } else if (analyticsRes.status === 429) {
          errorMessage = 'Anfragelimit überschritten. Bitte versuchen Sie es später erneut.';
        } else {
          errorMessage = errorData.error || `Fehler beim Laden der Analytik: ${analyticsRes.status}`;
        }
        throw new Error(errorMessage);
      }

      if (!ordersRes.ok) {
        const errorData = await ordersRes.json().catch(() => ({}));
        let errorMessage = 'Fehler beim Laden der Bestellungen';
        if (ordersRes.status === 401) {
          errorMessage = 'Autorisierungsfehler. Bitte überprüfen Sie den API-Schlüssel in den Einstellungen.';
        } else {
          errorMessage = errorData.error || `Fehler beim Laden der Bestellungen: ${ordersRes.status}`;
        }
        throw new Error(errorMessage);
      }

      // Проверяем актуальность запроса перед обработкой ответа
      if (start !== startDate || end !== endDate) {
        isCancelled = true;
        return;
      }

      const analyticsData = await analyticsRes.json();
      const ordersData = await ordersRes.json();

      // Финальная проверка актуальности
      if (!isCancelled && start === startDate && end === endDate) {
        // Валидация данных перед использованием
        const validAnalytics = analyticsData && typeof analyticsData === 'object' 
          ? analyticsData 
          : null;
        const validOrders = Array.isArray(ordersData?.orders) 
          ? ordersData.orders 
          : Array.isArray(ordersData) 
            ? ordersData 
            : [];

        // Сохраняем в кэш
        if (validAnalytics) {
          setCachedAnalytics(cacheKey, validAnalytics);
        }
        if (validOrders.length > 0) {
          setCachedOrders(cacheKey, validOrders);
        }

        // Используем функциональное обновление для стабильности ссылок
        if (validAnalytics) {
          setAnalytics((prev) => {
            // Проверяем, изменились ли данные перед обновлением
            // Сравниваем только ключевые поля для производительности
            if (prev && 
                prev.totalOrders === validAnalytics.totalOrders &&
                prev.totalRevenue === validAnalytics.totalRevenue &&
                prev.averageOrderValue === validAnalytics.averageOrderValue) {
              // Проверяем массивы и объекты только если примитивные значения совпадают
              const prevOrdersByDate = JSON.stringify(prev.ordersByDate || []);
              const newOrdersByDate = JSON.stringify(validAnalytics.ordersByDate || []);
              const prevOrdersByStatus = JSON.stringify(prev.ordersByStatus || {});
              const newOrdersByStatus = JSON.stringify(validAnalytics.ordersByStatus || {});
              const prevTopProducts = JSON.stringify(prev.topProducts || []);
              const newTopProducts = JSON.stringify(validAnalytics.topProducts || []);
              
              if (prevOrdersByDate === newOrdersByDate &&
                  prevOrdersByStatus === newOrdersByStatus &&
                  prevTopProducts === newTopProducts) {
                return prev; // Возвращаем предыдущее значение, если данные не изменились
              }
            }
            return validAnalytics;
          });
        }
        
        setOrders((prev) => {
          // Проверяем, изменились ли заказы перед обновлением
          // Сравниваем только orderId для производительности
          if (prev.length === validOrders.length && 
              prev.every((order, index) => order?.orderId === validOrders[index]?.orderId)) {
            return prev; // Возвращаем предыдущее значение, если данные не изменились
          }
          return validOrders;
        });
        
        // Показываем toast только если это не первая загрузка и есть заказы
        if (showToast && !isInitialLoad && validOrders.length > 0) {
          toast.success(`${validOrders.length} Bestellungen für den Zeitraum geladen`, {
            description: `${start} - ${end}`,
          });
        }
      }
    } catch (err: any) {
      if (!isCancelled && start === startDate && end === endDate) {
        const errorMessage = err.message || 'Fehler beim Laden der Daten';
        // Показываем toast ошибки только если это не первая загрузка или если это явная ошибка
        if (!isInitialLoad || err.message) {
          toast.error('Fehler beim Laden der Daten', {
            description: errorMessage,
            duration: 5000,
          });
        }
      }
      console.error('Error fetching data:', err);
    } finally {
      if (!isCancelled && start === startDate && end === endDate) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    fetchData(startDate, endDate, !isInitialLoad);
    if (isInitialLoad) {
      setIsInitialLoad(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, endDate]);

  const handleDateChange = useCallback((start: string, end: string) => {
    setStartDate(start);
    setEndDate(end);
  }, []);

  const handleExportAnalytics = useCallback(() => {
    if (!analytics) {
      toast.error('Keine Daten zum Exportieren', {
        description: 'Bitte laden Sie Daten für den ausgewählten Zeitraum',
      });
      return;
    }

    // Валидация дат
    if (!startDate || !endDate) {
      toast.error('Zeitraum nicht angegeben', {
        description: 'Bitte wählen Sie Start- und Enddatum',
      });
      return;
    }

    try {
      exportAnalyticsToCSV(analytics, startDate, endDate);
      toast.success('Export der Analytik abgeschlossen', {
        description: `Zeitraum: ${startDate} - ${endDate}`,
      });
    } catch (error: any) {
      console.error('Ошибка экспорта аналитики:', error);
      toast.error('Exportfehler', {
        description: error.message || 'Analytik konnte nicht exportiert werden',
        duration: 5000,
      });
    }
  }, [analytics, startDate, endDate]);

  const handleAutoRefresh = useCallback(() => {
    // Автообновление без показа toast
    fetchData(startDate, endDate, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, endDate]);

  return (
    <main className="min-h-screen bg-black">
      {/* Minimalist Header */}
      <div className="border-b border-[#1a1a1a]">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight mb-1 text-white">OTTO Analytics</h1>
              <p className="text-sm text-[#999]">
                Bestellanalytik für den OTTO-Marktplatz
              </p>
            </div>
            {!loading && analytics && (
              <div className="flex items-center gap-3">
                <AutoRefreshControl
                  onRefresh={handleAutoRefresh}
                  isRefreshing={loading}
                />
                <Button
                  variant="outline"
                  onClick={handleExportAnalytics}
                  className="h-9"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Analytik exportieren
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="mb-8">
          <DateRangePicker
            onDateChange={handleDateChange}
            defaultStartDate={startDate}
            defaultEndDate={endDate}
          />
        </div>

        {loading && (
          <>
            <div className="mb-12">
              <StatsCardsSkeleton />
            </div>

            <div className="mb-12">
              <OrdersMap />
            </div>

            <div className="mb-12">
              <OrdersChartSkeleton />
            </div>

            <div className="mb-12">
              <OrdersTableSkeleton />
            </div>
          </>
        )}

        {!loading && analytics && (
          <>
            <div className="mb-12">
              <AnalyticsErrorBoundary 
                section="Statistiken"
                resetKeys={[startDate, endDate]}
              >
                <StatsCards analytics={analytics} />
              </AnalyticsErrorBoundary>
            </div>

            <div className="mb-12">
              <AnalyticsErrorBoundary 
                section="Karte"
                resetKeys={[startDate, endDate]}
              >
                <OrdersMap />
              </AnalyticsErrorBoundary>
            </div>

            <div className="mb-12">
              <AnalyticsErrorBoundary 
                section="Diagramme"
                resetKeys={[startDate, endDate]}
              >
                <OrdersChart analytics={analytics} />
              </AnalyticsErrorBoundary>
            </div>

            <div className="mb-12">
              <AnalyticsErrorBoundary 
                section="KI-Empfehlungen"
                resetKeys={[startDate, endDate]}
              >
                <AIRecommendations 
                  analytics={analytics}
                  orders={orders}
                  startDate={startDate}
                  endDate={endDate}
                />
              </AnalyticsErrorBoundary>
            </div>

            <div className="mb-12">
              <OrdersErrorBoundary resetKeys={[startDate, endDate, orders.length]}>
                <OrdersTable orders={orders} />
              </OrdersErrorBoundary>
            </div>
          </>
        )}

        {!loading && !analytics && (
          <div className="flex flex-col items-center justify-center py-32">
            <p className="text-sm text-[#999]">Keine Daten zum Anzeigen</p>
            <p className="text-xs text-[#666] mt-2">Wählen Sie einen Zeitraum und laden Sie Daten</p>
          </div>
        )}
      </div>
    </main>
  );
}

