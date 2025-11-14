'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RefreshCw, Pause, Play } from 'lucide-react';

interface AutoRefreshControlProps {
  onRefresh: () => void;
  isRefreshing?: boolean;
}

const REFRESH_INTERVALS = [
  { value: 0, label: 'Aus', seconds: 0 },
  { value: 30, label: '30 Sek', seconds: 30 },
  { value: 60, label: '1 Min', seconds: 60 },
  { value: 300, label: '5 Min', seconds: 300 },
  { value: 600, label: '10 Min', seconds: 600 },
  { value: 1800, label: '30 Min', seconds: 1800 },
];

export function AutoRefreshControl({ onRefresh, isRefreshing = false }: AutoRefreshControlProps) {
  const [intervalSeconds, setIntervalSeconds] = useState<number>(0);
  const [isPaused, setIsPaused] = useState(false);
  const [timeUntilRefresh, setTimeUntilRefresh] = useState<number | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastRefreshTimeRef = useRef<number>(Date.now());
  const onRefreshRef = useRef(onRefresh);
  const isRefreshingRef = useRef(false);

  // Обновляем ref при изменении onRefresh
  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);

  // Обновляем ref при изменении isRefreshing
  useEffect(() => {
    isRefreshingRef.current = isRefreshing;
  }, [isRefreshing]);

  // Очистка интервалов при размонтировании
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      if (countdownRef.current) {
        clearInterval(countdownRef.current);
      }
    };
  }, []);

  // Управление автообновлением
  useEffect(() => {
    // Очищаем предыдущие интервалы
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (countdownRef.current) {
      clearInterval(countdownRef.current);
      countdownRef.current = null;
    }

    // Если автообновление выключено или на паузе, не запускаем
    if (intervalSeconds === 0 || isPaused) {
      setTimeUntilRefresh(null);
      return;
    }

    // Функция обновления с защитой от множественных вызовов
    const refresh = () => {
      // Не обновляем, если уже идет обновление
      if (isRefreshingRef.current) {
        return;
      }
      if (!isPaused) {
        lastRefreshTimeRef.current = Date.now();
        onRefreshRef.current();
      }
    };

    // Не запускаем обновление сразу при включении - ждем первый интервал
    // Это позволяет пользователю контролировать, когда начать обновление

    // Устанавливаем интервал для автообновления
    intervalRef.current = setInterval(() => {
      if (!isPaused) {
        refresh();
      }
    }, intervalSeconds * 1000);

    // Устанавливаем счетчик обратного отсчета
    countdownRef.current = setInterval(() => {
      if (!isPaused && intervalSeconds > 0) {
        const elapsed = Date.now() - lastRefreshTimeRef.current;
        const remaining = Math.max(0, intervalSeconds * 1000 - elapsed);
        setTimeUntilRefresh(Math.ceil(remaining / 1000));
      } else {
        setTimeUntilRefresh(null);
      }
    }, 1000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      if (countdownRef.current) {
        clearInterval(countdownRef.current);
      }
    };
  }, [intervalSeconds, isPaused]);

  // Обновляем время последнего обновления при ручном обновлении
  const handleManualRefresh = () => {
    if (isRefreshingRef.current) {
      return; // Не обновляем, если уже идет обновление
    }
    lastRefreshTimeRef.current = Date.now();
    onRefreshRef.current();
  };

  const handleIntervalChange = (value: string) => {
    const newInterval = parseInt(value, 10);
    setIntervalSeconds(newInterval);
    setIsPaused(false);
    lastRefreshTimeRef.current = Date.now();
  };

  const handleTogglePause = () => {
    setIsPaused((prev) => {
      if (prev) {
        // При возобновлении обновляем время последнего обновления
        lastRefreshTimeRef.current = Date.now();
      } else {
        // При паузе сбрасываем счетчик
        setTimeUntilRefresh(null);
      }
      return !prev;
    });
  };

  const formatTime = (seconds: number): string => {
    if (seconds < 60) {
      return `${seconds}s`;
    }
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return remainingSeconds > 0 ? `${minutes}m ${remainingSeconds}s` : `${minutes}m`;
  };

  return (
    <div className="flex items-center gap-3">
      <Button
        variant="outline"
        size="sm"
        onClick={handleManualRefresh}
        disabled={isRefreshing}
        className="h-9"
      >
        <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
        Aktualisieren
      </Button>

      <div className="flex items-center gap-2">
        <Select value={intervalSeconds.toString()} onValueChange={handleIntervalChange}>
          <SelectTrigger className="w-[120px] h-9">
            <SelectValue placeholder="Intervall" />
          </SelectTrigger>
          <SelectContent>
            {REFRESH_INTERVALS.map((interval) => (
              <SelectItem key={interval.value} value={interval.value.toString()}>
                {interval.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {intervalSeconds > 0 && (
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleTogglePause}
              className="h-9 px-2"
              title={isPaused ? 'Auto-Aktualisierung fortsetzen' : 'Auto-Aktualisierung pausieren'}
            >
              {isPaused ? (
                <Play className="h-4 w-4 text-[#999]" />
              ) : (
                <Pause className="h-4 w-4 text-[#999]" />
              )}
            </Button>

            {timeUntilRefresh !== null && !isPaused && (
              <div className="flex items-center gap-1 text-xs text-[#999]">
                <RefreshCw className="h-3 w-3" />
                <span>{formatTime(timeUntilRefresh)}</span>
              </div>
            )}

            {isPaused && (
              <div className="text-xs text-[#666]">
                Pausiert
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

