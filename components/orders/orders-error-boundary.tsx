'use client';

import React from 'react';
import { ErrorBoundary } from '@/components/error-boundary';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface OrdersErrorBoundaryProps {
  children: React.ReactNode;
  resetKeys?: Array<string | number>;
}

export function OrdersErrorBoundary({ children, resetKeys }: OrdersErrorBoundaryProps) {
  return (
    <ErrorBoundary
      resetKeys={resetKeys}
      fallback={
        <div className="flex flex-col items-center justify-center py-12 px-4">
          <div className="max-w-md w-full rounded-lg border border-yellow-500/20 bg-yellow-500/5 p-6">
            <div className="flex items-center gap-3 mb-4">
              <AlertTriangle className="h-5 w-5 text-yellow-500" />
              <h3 className="text-base font-semibold text-white">
                Fehler beim Laden der Bestelltabelle
              </h3>
            </div>
            <p className="text-sm text-[#999] mb-4">
              Die Bestelltabelle konnte nicht angezeigt werden. Bitte aktualisieren Sie die Seite oder ändern Sie die Filter.
            </p>
            <Button
              onClick={() => {
                // Перезагружаем страницу для сброса ошибки
                if (typeof window !== 'undefined') {
                  window.location.reload();
                }
              }}
              variant="outline"
              className="w-full"
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Seite aktualisieren
            </Button>
          </div>
        </div>
      }
    >
      {children}
    </ErrorBoundary>
  );
}

