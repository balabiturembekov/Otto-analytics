'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Calendar as CalendarIcon } from 'lucide-react';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { RainbowButton } from '@/components/ui/rainbow-button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface DateRangePickerProps {
  onDateChange: (startDate: string, endDate: string) => void;
  defaultStartDate?: string;
  defaultEndDate?: string;
}

export function DateRangePicker({
  onDateChange,
  defaultStartDate,
  defaultEndDate,
}: DateRangePickerProps) {
  // Валидация и инициализация дат
  const getValidDate = (dateStr: string | undefined, fallback: Date): Date => {
    if (!dateStr) return fallback;
    const date = new Date(dateStr);
    return isNaN(date.getTime()) ? fallback : date;
  };

  const [startDate, setStartDate] = useState<Date | undefined>(() => {
    const fallback = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    return getValidDate(defaultStartDate, fallback);
  });
  
  const [endDate, setEndDate] = useState<Date | undefined>(() => {
    return getValidDate(defaultEndDate, new Date());
  });
  
  const [startCalendarOpen, setStartCalendarOpen] = useState(false);
  const [endCalendarOpen, setEndCalendarOpen] = useState(false);
  const [lastAppliedDates, setLastAppliedDates] = useState<{ start: string; end: string } | null>(null);

  const handleApply = () => {
    if (!startDate || !endDate) {
      toast.error('Bitte wählen Sie beide Daten');
      return;
    }
    
    // Валидация: начальная дата не должна быть больше конечной
    if (startDate > endDate) {
      toast.error('Начальная дата не может быть больше конечной');
      return;
    }
    
    const startStr = startDate.toISOString().split('T')[0];
    const endStr = endDate.toISOString().split('T')[0];
    
    // Проверяем, изменились ли даты
    if (lastAppliedDates && lastAppliedDates.start === startStr && lastAppliedDates.end === endStr) {
      // Даты не изменились, не показываем toast
      return;
    }
    
    setLastAppliedDates({ start: startStr, end: endStr });
    onDateChange(startStr, endStr);
    
    toast.success('Zeitraum aktualisiert', {
      description: `${format(startDate, 'dd.MM.yyyy')} - ${format(endDate, 'dd.MM.yyyy')}`,
    });
  };

  const handleQuickSelect = (days: number) => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - days);
    setStartDate(start);
    setEndDate(end);
    
    const startStr = start.toISOString().split('T')[0];
    const endStr = end.toISOString().split('T')[0];
    
    // Обновляем lastAppliedDates чтобы избежать дублирования toast
    setLastAppliedDates({ start: startStr, end: endStr });
    
    // Не вызываем onDateChange здесь, чтобы избежать двойного toast
    // onDateChange вызовет fetchData, который покажет свой toast
    // Вместо этого просто обновим состояние и покажем один toast
    onDateChange(startStr, endStr);
    
    // Не показываем toast здесь, так как fetchData покажет свой
    // toast.success будет показан в fetchData после загрузки
  };

  return (
    <div className="border border-[#1a1a1a] bg-black p-6">
      <div className="mb-6">
        <h3 className="text-sm font-medium mb-1 text-white">Zeitraum</h3>
        <p className="text-xs text-[#999]">Wählen Sie einen Zeitraum für die Bestellanalyse</p>
      </div>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-xs text-[#999]">Startdatum</label>
              <Popover open={startCalendarOpen} onOpenChange={setStartCalendarOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal h-9 border border-[#1a1a1a] bg-black text-white hover:bg-[#0a0a0a]",
                      !startDate && "text-[#666]"
                    )}
                  >
                  <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                  {startDate ? (
                    format(startDate, "dd.MM.yyyy")
                  ) : (
                    <span>Datum wählen</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={startDate}
                  onSelect={(date) => {
                    if (date) {
                      // Проверка: начальная дата не должна быть больше конечной
                      if (endDate && date > endDate) {
                        toast.error('Das Startdatum darf nicht größer als das Enddatum sein');
                        return;
                      }
                      setStartDate(date);
                      setStartCalendarOpen(false);
                    }
                  }}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>
          <div className="space-y-2">
            <label className="text-xs text-[#999]">Enddatum</label>
              <Popover open={endCalendarOpen} onOpenChange={setEndCalendarOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal h-9 border border-[#1a1a1a] bg-black text-white hover:bg-[#0a0a0a]",
                      !endDate && "text-[#666]"
                    )}
                  >
                  <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                  {endDate ? (
                    format(endDate, "dd.MM.yyyy")
                  ) : (
                    <span>Datum wählen</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={endDate}
                  onSelect={(date) => {
                    if (date) {
                      // Проверка: конечная дата не должна быть меньше начальной
                      if (startDate && date < startDate) {
                        toast.error('Das Enddatum darf nicht kleiner als das Startdatum sein');
                        return;
                      }
                      setEndDate(date);
                      setEndCalendarOpen(false);
                    }
                  }}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleQuickSelect(7)}
            className="h-8 text-xs border border-[#1a1a1a] bg-black text-white hover:bg-[#0a0a0a]"
          >
            7 Tage
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleQuickSelect(30)}
            className="h-8 text-xs border border-[#1a1a1a] bg-black text-white hover:bg-[#0a0a0a]"
          >
            30 Tage
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleQuickSelect(90)}
            className="h-8 text-xs border border-[#1a1a1a] bg-black text-white hover:bg-[#0a0a0a]"
          >
            90 Tage
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleQuickSelect(365)}
            className="h-8 text-xs border border-[#1a1a1a] bg-black text-white hover:bg-[#0a0a0a]"
          >
            Jahr
          </Button>
        </div>
        <RainbowButton 
          onClick={handleApply} 
          className="w-full text-white"
        >
          Anwenden
        </RainbowButton>
      </div>
    </div>
  );
}

