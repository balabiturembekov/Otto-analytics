'use client';

import { memo, useCallback, useMemo, useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { OttoOrder } from '@/lib/otto-api';
import { format } from 'date-fns';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Download, ArrowUp, ArrowDown } from 'lucide-react';
import { exportOrdersToCSV } from '@/lib/export-utils';
import { toast } from 'sonner';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { OrdersFilters, OrdersFiltersState } from '@/components/orders/orders-filters';

interface OrdersTableProps {
  orders: OttoOrder[];
}

function OrdersTableComponent({ orders }: OrdersTableProps) {
  const router = useRouter();
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(50);
  const [filters, setFilters] = useState<OrdersFiltersState>({
    searchQuery: '',
    statusFilter: 'all',
  });
  
  // Состояние сортировки
  type SortField = 'orderNumber' | 'orderDate' | 'status' | 'itemsCount' | 'totalAmount';
  type SortDirection = 'asc' | 'desc' | null;
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>(null);
  
  // Валидация itemsPerPage
  const validItemsPerPage = useMemo(() => {
    return Math.max(1, Math.min(200, itemsPerPage || 50));
  }, [itemsPerPage]);

  const formatCurrency = useCallback((amount: number, currency: string) => {
    return new Intl.NumberFormat('de-DE', {
      style: 'currency',
      currency: currency || 'EUR',
    }).format(amount);
  }, []);

  const handleOrderClick = useCallback((order: OttoOrder) => {
    // Используем salesOrderId если есть, иначе orderId
    const id = order.salesOrderId || order.orderId;
    if (id) {
      router.push(`/orders/${id}`);
    }
  }, [router]);

  const getStatusColor = useCallback((status: string) => {
    const statusColors: Record<string, string> = {
      'ANNOUNCED': 'bg-[#1a1a1a] text-[#999]',
      'PROCESSABLE': 'bg-[#2a2a2a] text-[#ccc]',
      'SENT': 'bg-white text-black',
      'RETURNED': 'bg-[#1a1a1a] text-[#999]',
      'CANCELLED_BY_PARTNER': 'bg-[#1a1a1a] text-[#999]',
      'CANCELLED_BY_MARKETPLACE': 'bg-[#1a1a1a] text-[#999]',
    };
    return statusColors[status] || 'bg-[#1a1a1a] text-[#999]';
  }, []);

  const validOrders = useMemo(() => {
    if (!orders || !Array.isArray(orders)) {
      return [];
    }
    return orders;
  }, [orders]);

  // Получаем уникальные статусы для фильтра
  const availableStatuses = useMemo(() => {
    const statusSet = new Set<string>();
    validOrders.forEach((order) => {
      if (order.status) {
        statusSet.add(order.status);
      }
    });
    return Array.from(statusSet).sort();
  }, [validOrders]);

  // Обработчик сортировки
  const handleSort = useCallback((field: SortField) => {
    if (sortField === field) {
      // Переключаем направление сортировки: asc -> desc -> null (сброс)
      if (sortDirection === 'asc') {
        setSortDirection('desc');
      } else if (sortDirection === 'desc') {
        setSortField(null);
        setSortDirection(null);
      }
    } else {
      // Устанавливаем новое поле сортировки
      setSortField(field);
      setSortDirection('asc');
    }
  }, [sortField, sortDirection]);

  // Функция сортировки заказов
  const sortedOrders = useMemo(() => {
    if (!sortField || !sortDirection) {
      return validOrders;
    }

    return [...validOrders].sort((a, b) => {
      let aValue: any;
      let bValue: any;

      switch (sortField) {
        case 'orderNumber':
          // Сортировка по номеру заказа (поддержка числовых и строковых значений)
          aValue = a.orderNumber || '';
          bValue = b.orderNumber || '';
          // Пытаемся извлечь числа из строк для правильной сортировки
          const aNum = parseInt(aValue.toString().replace(/\D/g, ''), 10);
          const bNum = parseInt(bValue.toString().replace(/\D/g, ''), 10);
          if (!isNaN(aNum) && !isNaN(bNum) && aNum !== bNum) {
            aValue = aNum;
            bValue = bNum;
          }
          break;
        case 'orderDate':
          // Безопасная сортировка по дате
          if (a.orderDate) {
            const aDate = new Date(a.orderDate);
            aValue = !isNaN(aDate.getTime()) ? aDate.getTime() : 0;
          } else {
            aValue = 0;
          }
          if (b.orderDate) {
            const bDate = new Date(b.orderDate);
            bValue = !isNaN(bDate.getTime()) ? bDate.getTime() : 0;
          } else {
            bValue = 0;
          }
          break;
        case 'status':
          aValue = a.status || '';
          bValue = b.status || '';
          break;
        case 'itemsCount':
          aValue = a.items?.length ?? 0;
          bValue = b.items?.length ?? 0;
          break;
        case 'totalAmount':
          // Правильная обработка null/undefined (0 - валидное значение)
          aValue = a.totalAmount != null ? Number(a.totalAmount) : 0;
          bValue = b.totalAmount != null ? Number(b.totalAmount) : 0;
          // Проверка на валидность чисел
          if (isNaN(aValue) || !isFinite(aValue)) aValue = 0;
          if (isNaN(bValue) || !isFinite(bValue)) bValue = 0;
          break;
        default:
          return 0;
      }

      // Сравнение значений
      if (aValue < bValue) {
        return sortDirection === 'asc' ? -1 : 1;
      }
      if (aValue > bValue) {
        return sortDirection === 'asc' ? 1 : -1;
      }
      
      // Стабильная сортировка: если значения равны, используем orderId как вторичный ключ
      const aId = a.orderId || '';
      const bId = b.orderId || '';
      if (aId < bId) return -1;
      if (aId > bId) return 1;
      return 0;
    });
  }, [validOrders, sortField, sortDirection]);

  // Фильтрация заказов (применяется после сортировки)
  const filteredOrders = useMemo(() => {
    let filtered = sortedOrders;

    // Фильтр по поисковому запросу
    const searchQuery = filters.searchQuery?.trim() || '';
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter((order) => {
        // Поиск по номеру заказа
        if (order.orderNumber?.toLowerCase().includes(query)) {
          return true;
        }
        // Поиск по продуктам
        if (order.items && Array.isArray(order.items)) {
          return order.items.some((item) =>
            item.productName?.toLowerCase().includes(query) ||
            item.productId?.toLowerCase().includes(query)
          );
        }
        return false;
      });
    }

    // Фильтр по статусу
    if (filters.statusFilter && filters.statusFilter !== 'all') {
      // Проверяем, что статус существует в доступных статусах
      // Если статус не найден, просто не применяем фильтр (показываем все)
      if (availableStatuses.includes(filters.statusFilter)) {
        filtered = filtered.filter((order) => order.status === filters.statusFilter);
      }
    }

    return filtered;
  }, [sortedOrders, filters.searchQuery, filters.statusFilter, availableStatuses]);

  // Пагинация (используем filteredOrders вместо validOrders)
  const totalPages = useMemo(() => {
    if (filteredOrders.length === 0) return 0;
    return Math.max(1, Math.ceil(filteredOrders.length / validItemsPerPage));
  }, [filteredOrders.length, validItemsPerPage]);

  const paginatedOrders = useMemo(() => {
    if (filteredOrders.length === 0) return [];
    const startIndex = (currentPage - 1) * validItemsPerPage;
    const endIndex = startIndex + validItemsPerPage;
    return filteredOrders.slice(startIndex, endIndex);
  }, [filteredOrders, currentPage, validItemsPerPage]);

  // Сбрасываем на первую страницу при изменении списка заказов, фильтров или сортировки
  useEffect(() => {
    setCurrentPage(1);
  }, [orders, filters.searchQuery, filters.statusFilter, sortField, sortDirection]);

  // Корректируем текущую страницу при изменении totalPages или itemsPerPage
  useEffect(() => {
    // Если заказов нет, сбрасываем на страницу 1
    if (filteredOrders.length === 0) {
      if (currentPage !== 1) {
        setCurrentPage(1);
      }
      return;
    }
    
    // Если текущая страница больше доступных страниц, сбрасываем на последнюю доступную
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    } else if (currentPage < 1 && totalPages > 0) {
      // Если текущая страница меньше 1, сбрасываем на первую
      setCurrentPage(1);
    }
  }, [totalPages, filteredOrders.length, currentPage]);

  const handlePageChange = useCallback((page: number) => {
    if (page >= 1 && page <= totalPages && totalPages > 0) {
      setCurrentPage(page);
      // Прокручиваем к началу таблицы (только на клиенте)
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }, [totalPages]);

  const handleItemsPerPageChange = useCallback((value: string) => {
    const newItemsPerPage = parseInt(value, 10);
    // Валидация: проверяем, что это валидное число
    if (isNaN(newItemsPerPage) || newItemsPerPage < 1) {
      console.warn('Invalid itemsPerPage value:', value);
      return;
    }
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1); // Сбрасываем на первую страницу
  }, []);

  // Генерация номеров страниц для отображения
  const getPageNumbers = useCallback(() => {
    const pages: (number | 'ellipsis')[] = [];
    
    // Если страниц нет или только одна, возвращаем пустой массив
    if (totalPages <= 1) {
      return pages;
    }
    
    const maxVisiblePages = 7;
    
    if (totalPages <= maxVisiblePages) {
      // Показываем все страницы
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      // Показываем первую страницу
      pages.push(1);
      
      if (currentPage <= 3) {
        // Показываем первые страницы (2, 3, 4)
        for (let i = 2; i <= Math.min(4, totalPages - 1); i++) {
          pages.push(i);
        }
        // Добавляем ellipsis только если есть пропуск
        if (totalPages > 5) {
          pages.push('ellipsis');
        }
        pages.push(totalPages);
      } else if (currentPage >= totalPages - 2) {
        // Показываем последние страницы
        pages.push('ellipsis');
        for (let i = Math.max(2, totalPages - 3); i <= totalPages; i++) {
          pages.push(i);
        }
      } else {
        // Показываем страницы вокруг текущей
        pages.push('ellipsis');
        for (let i = currentPage - 1; i <= currentPage + 1; i++) {
          pages.push(i);
        }
        pages.push('ellipsis');
        pages.push(totalPages);
      }
    }
    
    return pages;
  }, [currentPage, totalPages]);

  const pageNumbers = getPageNumbers();

  // Обработчик экспорта заказов
  const handleExport = useCallback(() => {
    // Проверка на пустой массив перед экспортом
    if (!filteredOrders || filteredOrders.length === 0) {
      toast.error('Keine Bestellungen zum Exportieren', {
        description: 'Bitte wenden Sie andere Filter an oder wählen Sie einen anderen Zeitraum',
      });
      return;
    }

    try {
      // Экспортируем все отфильтрованные заказы, а не только текущую страницу
      exportOrdersToCSV(filteredOrders);
      toast.success('Export abgeschlossen', {
        description: `${filteredOrders.length} Bestellungen exportiert`,
      });
    } catch (error: any) {
      console.error('Ошибка экспорта заказов:', error);
      toast.error('Exportfehler', {
        description: error.message || 'Bestellungen konnten nicht exportiert werden',
        duration: 5000,
      });
    }
  }, [filteredOrders]);

  // Защита от undefined или null
  if (validOrders.length === 0) {
    return (
      <div className="border border-[#1a1a1a] bg-black">
        <div className="p-6 border-b border-[#1a1a1a]">
          <h3 className="text-sm font-medium mb-1 text-white">Bestellliste</h3>
          <p className="text-xs text-[#999]">Detaillierte Informationen zu Bestellungen</p>
        </div>
        <div className="text-center py-16">
          <p className="text-sm text-[#999]">Keine Bestellungen gefunden</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Компонент фильтров */}
      <OrdersFilters
        filters={filters}
        onFiltersChange={setFilters}
        availableStatuses={availableStatuses}
      />

      {/* Таблица заказов */}
      <div className="border border-[#1a1a1a] bg-black">
        <div className="p-6 border-b border-[#1a1a1a]">
          <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-medium mb-1 text-white">Bestellliste</h3>
            <p className="text-xs text-[#999]">Detaillierte Informationen zu Bestellungen</p>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExport}
              disabled={filteredOrders.length === 0}
              className="h-8 text-xs"
            >
              <Download className="h-3 w-3 mr-2" />
              CSV exportieren
            </Button>
            <span className="text-xs text-[#999]">Pro Seite:</span>
            <Select value={validItemsPerPage.toString()} onValueChange={handleItemsPerPageChange}>
              <SelectTrigger className="w-[100px] h-8 text-xs border border-[#1a1a1a] bg-black text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-black border-[#1a1a1a]">
                <SelectItem value="25" className="text-white hover:bg-[#1a1a1a]">25</SelectItem>
                <SelectItem value="50" className="text-white hover:bg-[#1a1a1a]">50</SelectItem>
                <SelectItem value="100" className="text-white hover:bg-[#1a1a1a]">100</SelectItem>
                <SelectItem value="200" className="text-white hover:bg-[#1a1a1a]">200</SelectItem>
              </SelectContent>
            </Select>
          </div>
          </div>
          <div className="text-xs text-[#999]">
          {filteredOrders.length > 0 ? (
            <>
              Zeige {paginatedOrders.length > 0 ? (currentPage - 1) * validItemsPerPage + 1 : 0} - {Math.min(currentPage * validItemsPerPage, filteredOrders.length)} von {filteredOrders.length}
              {filteredOrders.length !== validOrders.length && (
                <span className="ml-2 text-[#666]">
                  (Gesamt: {validOrders.length})
                </span>
              )}
            </>
          ) : (
            <>
              {filters.searchQuery || filters.statusFilter !== 'all' ? (
                'Keine Bestellungen mit den angewendeten Filtern gefunden'
              ) : (
                'Keine Bestellungen zum Anzeigen'
              )}
            </>
          )}
          </div>
        </div>
        <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-[#1a1a1a]">
              <th 
                className="text-left p-4 text-xs font-medium text-[#999] uppercase tracking-wider cursor-pointer hover:text-white transition-colors select-none"
                onClick={() => handleSort('orderNumber')}
              >
                <div className="flex items-center gap-2">
                  Bestellnummer
                  {sortField === 'orderNumber' && sortDirection && (
                    sortDirection === 'asc' ? (
                      <ArrowUp className="h-3 w-3 text-white" />
                    ) : (
                      <ArrowDown className="h-3 w-3 text-white" />
                    )
                  )}
                </div>
              </th>
              <th 
                className="text-left p-4 text-xs font-medium text-[#999] uppercase tracking-wider cursor-pointer hover:text-white transition-colors select-none"
                onClick={() => handleSort('orderDate')}
              >
                <div className="flex items-center gap-2">
                  Datum
                  {sortField === 'orderDate' && sortDirection && (
                    sortDirection === 'asc' ? (
                      <ArrowUp className="h-3 w-3 text-white" />
                    ) : (
                      <ArrowDown className="h-3 w-3 text-white" />
                    )
                  )}
                </div>
              </th>
              <th 
                className="text-left p-4 text-xs font-medium text-[#999] uppercase tracking-wider cursor-pointer hover:text-white transition-colors select-none"
                onClick={() => handleSort('status')}
              >
                <div className="flex items-center gap-2">
                  Status
                  {sortField === 'status' && sortDirection && (
                    sortDirection === 'asc' ? (
                      <ArrowUp className="h-3 w-3 text-white" />
                    ) : (
                      <ArrowDown className="h-3 w-3 text-white" />
                    )
                  )}
                </div>
              </th>
              <th 
                className="text-left p-4 text-xs font-medium text-[#999] uppercase tracking-wider cursor-pointer hover:text-white transition-colors select-none"
                onClick={() => handleSort('itemsCount')}
              >
                <div className="flex items-center gap-2">
                  Artikel
                  {sortField === 'itemsCount' && sortDirection && (
                    sortDirection === 'asc' ? (
                      <ArrowUp className="h-3 w-3 text-white" />
                    ) : (
                      <ArrowDown className="h-3 w-3 text-white" />
                    )
                  )}
                </div>
              </th>
              <th 
                className="text-right p-4 text-xs font-medium text-[#999] uppercase tracking-wider cursor-pointer hover:text-white transition-colors select-none"
                onClick={() => handleSort('totalAmount')}
              >
                <div className="flex items-center justify-end gap-2">
                  Betrag
                  {sortField === 'totalAmount' && sortDirection && (
                    sortDirection === 'asc' ? (
                      <ArrowUp className="h-3 w-3 text-white" />
                    ) : (
                      <ArrowDown className="h-3 w-3 text-white" />
                    )
                  )}
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            {paginatedOrders.length > 0 ? (
              paginatedOrders.map((order) => {
                const id = order.salesOrderId || order.orderId;
                const isClickable = !!id;
                
                return (
                  <tr
                    key={order.orderId}
                    onClick={() => isClickable && handleOrderClick(order)}
                    className={`border-b border-[#1a1a1a] hover:bg-[#0a0a0a] transition-colors ${
                      isClickable ? 'cursor-pointer' : ''
                    }`}
                  >
                    <td className="p-4 text-sm font-medium text-white">{order.orderNumber}</td>
                    <td className="p-4 text-sm text-[#999]">
                      {format(new Date(order.orderDate), 'dd.MM.yyyy HH:mm')}
                    </td>
                    <td className="p-4">
                      <span className={`inline-flex items-center px-2 py-0.5 text-xs font-medium ${getStatusColor(order.status)}`}>
                        {order.status}
                      </span>
                    </td>
                    <td className="p-4 text-sm text-white">{order.items?.length || 0}</td>
                    <td className="p-4 text-right text-sm font-medium text-white">{formatCurrency(order.totalAmount, order.currency)}</td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={5} className="p-8 text-center text-sm text-[#999]">
                  Keine Bestellungen auf dieser Seite
                </td>
              </tr>
            )}
          </tbody>
        </table>
        </div>
        {totalPages > 1 && (
          <div className="p-6 border-t border-[#1a1a1a]">
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  onClick={(e) => {
                    e.preventDefault();
                    handlePageChange(currentPage - 1);
                  }}
                  className={currentPage === 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                  type="button"
                />
              </PaginationItem>
              {pageNumbers.length > 0 ? (
                pageNumbers.map((page, index) => (
                  <PaginationItem key={`${page}-${index}`}>
                    {page === 'ellipsis' ? (
                      <PaginationEllipsis />
                    ) : (
                      <PaginationLink
                        onClick={(e) => {
                          e.preventDefault();
                          if (typeof page === 'number') {
                            handlePageChange(page);
                          }
                        }}
                        isActive={currentPage === page}
                        className="cursor-pointer"
                        type="button"
                      >
                        {page}
                      </PaginationLink>
                    )}
                  </PaginationItem>
                ))
              ) : (
                <PaginationItem>
                  <PaginationLink isActive className="cursor-default" type="button">
                    1
                  </PaginationLink>
                </PaginationItem>
              )}
              <PaginationItem>
                <PaginationNext
                  onClick={(e) => {
                    e.preventDefault();
                    handlePageChange(currentPage + 1);
                  }}
                  className={currentPage === totalPages ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                  type="button"
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
          </div>
        )}
      </div>
    </div>
  );
}

// Кастомная функция сравнения для memo - сравниваем только длину и ссылки элементов
export const OrdersTable = memo(OrdersTableComponent, (prevProps, nextProps) => {
  // Если это тот же массив (та же ссылка), не перерендериваем
  if (prevProps.orders === nextProps.orders) {
    return true; // true означает, что пропсы равны, перерендер не нужен
  }
  
  // Если длина массива изменилась, нужно перерендерить
  if (prevProps.orders.length !== nextProps.orders.length) {
    return false; // false означает, что пропсы изменились, нужен перерендер
  }
  
  // Проверяем, изменились ли ключевые поля заказов
  // Сравниваем только orderId, так как это уникальный идентификатор
  for (let i = 0; i < prevProps.orders.length; i++) {
    if (prevProps.orders[i]?.orderId !== nextProps.orders[i]?.orderId) {
      return false; // false означает, что пропсы изменились, нужен перерендер
    }
  }
  
  return true; // true означает, что пропсы равны, перерендер не нужен
});

