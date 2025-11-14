'use client';

import { memo, useCallback } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { X, Search } from 'lucide-react';

export interface OrdersFiltersState {
  searchQuery: string;
  statusFilter: string;
}

interface OrdersFiltersProps {
  filters: OrdersFiltersState;
  onFiltersChange: (filters: OrdersFiltersState | ((prev: OrdersFiltersState) => OrdersFiltersState)) => void;
  availableStatuses: string[];
}

function OrdersFiltersComponent({ filters, onFiltersChange, availableStatuses }: OrdersFiltersProps) {
  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    onFiltersChange((prevFilters) => ({
      ...prevFilters,
      searchQuery: e.target.value,
    }));
  }, [onFiltersChange]);

  const handleStatusChange = useCallback((value: string) => {
    onFiltersChange((prevFilters) => ({
      ...prevFilters,
      statusFilter: value,
    }));
  }, [onFiltersChange]);

  const handleReset = useCallback(() => {
    onFiltersChange({
      searchQuery: '',
      statusFilter: 'all',
    });
  }, [onFiltersChange]);

  const hasActiveFilters = filters.searchQuery !== '' || filters.statusFilter !== 'all';

  return (
    <div className="border border-[#1a1a1a] bg-black p-4 space-y-4">
      <div className="flex items-center justify-between mb-2">
        <h4 className="text-sm font-medium text-white">Suche und Filter</h4>
        {hasActiveFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleReset}
            className="h-7 px-2 text-xs text-[#999] hover:text-white hover:bg-[#1a1a1a]"
          >
            <X className="h-3 w-3 mr-1" />
            Zurücksetzen
          </Button>
        )}
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Поиск */}
        <div className="space-y-2">
          <Label htmlFor="search" className="text-xs text-[#999]">
            Suche nach Bestellnummer oder Produkt
          </Label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[#666]" />
            <Input
              id="search"
              type="text"
              placeholder="Bestellnummer oder Produktname eingeben..."
              value={filters.searchQuery}
              onChange={handleSearchChange}
              className="pl-9"
            />
          </div>
        </div>

        {/* Фильтр по статусу */}
        <div className="space-y-2">
          <Label htmlFor="status" className="text-xs text-[#999]">
            Bestellstatus
          </Label>
          <Select value={filters.statusFilter} onValueChange={handleStatusChange}>
            <SelectTrigger id="status" className="w-full border border-[#1a1a1a] bg-black text-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-black border-[#1a1a1a]">
              <SelectItem value="all" className="text-white hover:bg-[#1a1a1a]">
                Alle Status
              </SelectItem>
              {availableStatuses.map((status) => (
                <SelectItem
                  key={status}
                  value={status}
                  className="text-white hover:bg-[#1a1a1a]"
                >
                  {status}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Индикатор активных фильтров */}
      {hasActiveFilters && (
        <div className="flex items-center gap-2 pt-2 border-t border-[#1a1a1a]">
          <span className="text-xs text-[#999]">Aktive Filter:</span>
          {filters.searchQuery && (
            <span className="inline-flex items-center px-2 py-0.5 text-xs bg-[#1a1a1a] text-white rounded">
              Suche: &quot;{filters.searchQuery}&quot;
            </span>
          )}
          {filters.statusFilter !== 'all' && (
            <span className="inline-flex items-center px-2 py-0.5 text-xs bg-[#1a1a1a] text-white rounded">
              Status: {filters.statusFilter}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// Кастомная функция сравнения для memo
export const OrdersFilters = memo(OrdersFiltersComponent, (prevProps, nextProps) => {
  // Сравниваем примитивные значения фильтров
  if (
    prevProps.filters.searchQuery !== nextProps.filters.searchQuery ||
    prevProps.filters.statusFilter !== nextProps.filters.statusFilter
  ) {
    return false; // Пропсы изменились, нужен перерендер
  }
  
  // Сравниваем массив статусов (по длине и содержимому)
  if (prevProps.availableStatuses.length !== nextProps.availableStatuses.length) {
    return false; // Пропсы изменились, нужен перерендер
  }
  
  // Глубокое сравнение массива статусов
  for (let i = 0; i < prevProps.availableStatuses.length; i++) {
    if (prevProps.availableStatuses[i] !== nextProps.availableStatuses[i]) {
      return false; // Пропсы изменились, нужен перерендер
    }
  }
  
  // Сравниваем функцию onFiltersChange (по ссылке)
  if (prevProps.onFiltersChange !== nextProps.onFiltersChange) {
    return false; // Пропсы изменились, нужен перерендер
  }
  
  return true; // Пропсы равны, перерендер не нужен
});

