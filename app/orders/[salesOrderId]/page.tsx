'use client';

import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { useParams, useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ErrorBoundary } from '@/components/error-boundary';
import { OttoOrder } from '@/lib/otto-api';
import { format } from 'date-fns';
import { Loader2, ArrowLeft, Package, MapPin, CreditCard, Calendar, AlertTriangle } from 'lucide-react';

export default function OrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const salesOrderId = params.salesOrderId as string;
  
  const [order, setOrder] = useState<OttoOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastLoadedId, setLastLoadedId] = useState<string | null>(null);

  useEffect(() => {
    if (!salesOrderId) {
      toast.error('Sales Order ID nicht angegeben');
      setLoading(false);
      return;
    }

    // Если заказ уже загружен для этого ID, не загружаем снова
    if (lastLoadedId === salesOrderId && order) {
      setLoading(false);
      return;
    }

    // Защита от race conditions
    let cancelled = false;
    const currentId = salesOrderId;
    const isNewOrder = lastLoadedId !== currentId;

    const fetchOrder = async () => {
      setLoading(true);
      setError(null);

      try {
        // URL encoding для безопасности
        const encodedId = encodeURIComponent(salesOrderId);
        const response = await fetch(`/api/orders/${encodedId}`);
        
        if (cancelled || currentId !== salesOrderId) return;

        if (!response.ok) {
          if (response.status === 404) {
            throw new Error('Bestellung nicht gefunden');
          }
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.error || `Fehler beim Laden der Bestellung: ${response.status}`);
        }

        const orderData = await response.json();
        
        if (cancelled || currentId !== salesOrderId) return;
        
        // Валидация данных заказа
        if (!orderData || typeof orderData !== 'object') {
          throw new Error('Ungültige Bestelldaten erhalten');
        }
        
        setOrder(orderData);
        setLastLoadedId(currentId);
        // Показываем toast только если это новый заказ
        if (isNewOrder) {
          toast.success('Bestellung geladen', {
            description: `Bestellung #${orderData.orderNumber || salesOrderId}`,
          });
        }
      } catch (err: any) {
        if (cancelled || currentId !== salesOrderId) return;
        
        const errorMessage = err.message || 'Fehler beim Laden der Bestellung';
        setError(errorMessage);
        toast.error('Fehler beim Laden der Bestellung', {
          description: errorMessage,
          duration: 5000,
        });
        console.error('Error fetching order:', err);
      } finally {
        if (!cancelled && currentId === salesOrderId) {
          setLoading(false);
        }
      }
    };

    fetchOrder();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [salesOrderId]);

  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat('de-DE', {
      style: 'currency',
      currency: currency || 'EUR',
    }).format(amount);
  };

  const getStatusColor = (status: string) => {
    const statusColors: Record<string, string> = {
      'ANNOUNCED': 'bg-[#1a1a1a] text-[#999]',
      'PROCESSABLE': 'bg-[#2a2a2a] text-[#ccc]',
      'SENT': 'bg-white text-black',
      'RETURNED': 'bg-[#1a1a1a] text-[#999]',
      'CANCELLED_BY_PARTNER': 'bg-[#1a1a1a] text-[#999]',
      'CANCELLED_BY_MARKETPLACE': 'bg-[#1a1a1a] text-[#999]',
    };
    return statusColors[status] || 'bg-[#1a1a1a] text-[#999]';
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-black">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="flex flex-col items-center justify-center py-32">
            <Loader2 className="h-6 w-6 animate-spin text-white" />
            <span className="mt-4 text-sm text-[#999]">Bestellung wird geladen...</span>
          </div>
        </div>
      </main>
    );
  }

  if (error || !order) {
    return (
      <main className="min-h-screen bg-black">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <Button
            variant="ghost"
            onClick={() => router.back()}
            className="mb-6 text-white hover:bg-[#1a1a1a]"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Zurück
          </Button>
          <Card className="border-[#1a1a1a] bg-black">
            <CardContent className="p-6">
              <div className="flex items-center gap-2 text-sm">
                <AlertTriangle className="h-5 w-5 text-red-500" />
                <span className="text-[#999]">{error || 'Bestellung nicht gefunden'}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    );
  }

  return (
    <ErrorBoundary
      resetKeys={[salesOrderId]}
      fallback={
        <main className="min-h-screen bg-black">
          <div className="max-w-7xl mx-auto px-6 py-8">
            <Button
              variant="ghost"
              onClick={() => router.back()}
              className="mb-6 text-white hover:bg-[#1a1a1a]"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Zurück
            </Button>
            <div className="flex flex-col items-center justify-center py-16 px-4">
              <div className="max-w-md w-full rounded-lg border border-red-500/20 bg-red-500/5 p-6">
                <div className="flex items-center gap-3 mb-4">
                  <AlertTriangle className="h-5 w-5 text-red-500" />
                  <h2 className="text-lg font-semibold text-white">
                    Fehler bei der Anzeige der Bestellung
                  </h2>
                </div>
                <p className="text-sm text-[#999] mb-4">
                  Bestelldetails konnten nicht angezeigt werden. Bitte gehen Sie zurück und öffnen Sie die Bestellung erneut.
                </p>
                <Button
                  variant="outline"
                  onClick={() => router.back()}
                  className="w-full"
                >
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Zurück gehen
                </Button>
              </div>
            </div>
          </div>
        </main>
      }
    >
      <main className="min-h-screen bg-black">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <Button
            variant="ghost"
            onClick={() => router.back()}
            className="mb-6 text-white hover:bg-[#1a1a1a]"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Zurück
          </Button>

          <div className="mb-6">
            <h1 className="text-3xl font-semibold tracking-tight mb-1 text-white">
              Bestellung {order.orderNumber}
            </h1>
            <p className="text-sm text-[#999]">
              {order.salesOrderId && `Sales Order ID: ${order.salesOrderId}`}
            </p>
          </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {/* Основная информация */}
          <Card className="border-[#1a1a1a] bg-black">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <Package className="h-4 w-4" />
                Grundinformationen
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-xs text-[#999] mb-1">Bestellnummer</p>
                <p className="text-sm font-medium text-white">{order.orderNumber}</p>
              </div>
              {order.salesOrderId && (
                <div>
                  <p className="text-xs text-[#999] mb-1">Sales Order ID</p>
                  <p className="text-sm font-medium text-white font-mono">{order.salesOrderId}</p>
                </div>
              )}
              <div>
                <p className="text-xs text-[#999] mb-1">Status</p>
                <span className={`inline-flex items-center px-2 py-0.5 text-xs font-medium ${getStatusColor(order.status)}`}>
                  {order.status}
                </span>
              </div>
              <div>
                <p className="text-xs text-[#999] mb-1">Bestellsumme</p>
                <p className="text-lg font-semibold text-white">
                  {formatCurrency(order.totalAmount, order.currency)}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Даты */}
          <Card className="border-[#1a1a1a] bg-black">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Daten
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-xs text-[#999] mb-1">Bestelldatum</p>
                <p className="text-sm font-medium text-white">
                  {format(new Date(order.orderDate), 'dd.MM.yyyy HH:mm')}
                </p>
              </div>
              {order.lastModifiedDate && (
                <div>
                  <p className="text-xs text-[#999] mb-1">Letzte Änderung</p>
                  <p className="text-sm font-medium text-white">
                    {format(new Date(order.lastModifiedDate), 'dd.MM.yyyy HH:mm')}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Оплата */}
          {order.paymentMethod && (
            <Card className="border-[#1a1a1a] bg-black">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <CreditCard className="h-4 w-4" />
                  Zahlung
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div>
                  <p className="text-xs text-[#999] mb-1">Zahlungsmethode</p>
                  <p className="text-sm font-medium text-white">{order.paymentMethod}</p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Адрес доставки */}
          {order.deliveryAddress && (
            <Card className="border-[#1a1a1a] bg-black md:col-span-2">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <MapPin className="h-4 w-4" />
                  Lieferadresse
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 text-sm text-white">
                  {order.deliveryAddress?.firstName && order.deliveryAddress?.lastName && (
                    <p>
                      {order.deliveryAddress.firstName} {order.deliveryAddress.lastName}
                    </p>
                  )}
                  {order.deliveryAddress?.street && (
                    <p>{order.deliveryAddress.street}</p>
                  )}
                  {order.deliveryAddress?.houseNumber && (
                    <p>{order.deliveryAddress.houseNumber}</p>
                  )}
                  {order.deliveryAddress?.postalCode && order.deliveryAddress?.city && (
                    <p>
                      {order.deliveryAddress.postalCode} {order.deliveryAddress.city}
                    </p>
                  )}
                  {order.deliveryAddress?.countryCode && (
                    <p className="text-[#999]">{order.deliveryAddress.countryCode}</p>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Подозрительный заказ */}
          {order.suspectedFraudCase && (
            <Card className="border-red-500/50 bg-black">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-red-500" />
                  Warnung
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-red-500">
                  Diese Bestellung wurde als verdächtig markiert
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Товары */}
        <Card className="mt-6 border-[#1a1a1a] bg-black">
          <CardHeader>
            <CardTitle className="text-white">Artikel in der Bestellung</CardTitle>
            <CardDescription className="text-[#999]">
              {order.items?.length || 0} {order.items?.length === 1 ? 'Artikel' : 'Artikel'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {Array.isArray(order.items) && order.items.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-[#1a1a1a]">
                      <th className="text-left p-4 text-xs font-medium text-[#999] uppercase tracking-wider">
                        Artikel
                      </th>
                      <th className="text-left p-4 text-xs font-medium text-[#999] uppercase tracking-wider">
                        SKU
                      </th>
                      <th className="text-right p-4 text-xs font-medium text-[#999] uppercase tracking-wider">
                        Menge
                      </th>
                      <th className="text-right p-4 text-xs font-medium text-[#999] uppercase tracking-wider">
                        Preis pro Einheit
                      </th>
                      <th className="text-right p-4 text-xs font-medium text-[#999] uppercase tracking-wider">
                        Gesamt
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {Array.isArray(order.items) && order.items.length > 0 ? order.items.map((item, index) => (
                      <tr
                        key={item.itemId || index}
                        className="border-b border-[#1a1a1a] hover:bg-[#0a0a0a] transition-colors"
                      >
                        <td className="p-4 text-sm font-medium text-white">
                          {item.productName}
                        </td>
                        <td className="p-4 text-sm text-[#999] font-mono">
                          {item.productId}
                        </td>
                        <td className="p-4 text-right text-sm text-white">
                          {item.quantity}
                        </td>
                        <td className="p-4 text-right text-sm text-white">
                          {formatCurrency(item.price, order.currency)}
                        </td>
                        <td className="p-4 text-right text-sm font-medium text-white">
                          {formatCurrency(item.totalPrice, order.currency)}
                        </td>
                      </tr>
                    )) : (
                      <tr>
                        <td colSpan={5} className="p-4 text-center text-sm text-[#999]">
                          Keine Artikel gefunden
                        </td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-[#1a1a1a]">
                      <td colSpan={4} className="p-4 text-right text-sm font-medium text-[#999]">
                        Gesamt:
                      </td>
                      <td className="p-4 text-right text-lg font-semibold text-white">
                        {formatCurrency(order.totalAmount, order.currency)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : (
              <p className="text-sm text-[#999] text-center py-8">
                Товары не найдены
              </p>
            )}
          </CardContent>
        </Card>

        {/* Дополнительная информация */}
        {((Array.isArray(order.initialDeliveryFees) && order.initialDeliveryFees.length > 0) || 
          (Array.isArray(order.initialDiscounts) && order.initialDiscounts.length > 0)) && (
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {Array.isArray(order.initialDeliveryFees) && order.initialDeliveryFees.length > 0 && (
              <Card className="border-[#1a1a1a] bg-black">
                <CardHeader>
                  <CardTitle className="text-white">Versandkosten</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {Array.isArray(order.initialDeliveryFees) && order.initialDeliveryFees.length > 0 ? order.initialDeliveryFees.map((fee: any, index: number) => (
                      <div key={index} className="flex justify-between text-sm">
                        <span className="text-[#999]">{fee.name || 'Versand'}</span>
                        <span className="text-white">
                          {fee.deliveryFeeAmount?.amount
                            ? formatCurrency(fee.deliveryFeeAmount.amount, fee.deliveryFeeAmount.currency || order.currency)
                            : '-'}
                        </span>
                      </div>
                    )) : (
                      <p className="text-sm text-[#999]">Keine Versanddaten</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {Array.isArray(order.initialDiscounts) && order.initialDiscounts.length > 0 && (
              <Card className="border-[#1a1a1a] bg-black">
                <CardHeader>
                  <CardTitle className="text-white">Rabatte</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {Array.isArray(order.initialDiscounts) && order.initialDiscounts.length > 0 ? order.initialDiscounts.map((discount: any, index: number) => (
                      <div key={index} className="flex justify-between text-sm">
                        <span className="text-[#999]">{discount.name || 'Rabatt'}</span>
                        <span className="text-white">
                          {discount.discountAmount?.amount
                            ? formatCurrency(discount.discountAmount.amount, discount.discountAmount.currency || order.currency)
                            : '-'}
                        </span>
                      </div>
                    )) : (
                      <p className="text-sm text-[#999]">Keine Rabattdaten</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}
        </div>
      </main>
    </ErrorBoundary>
  );
}

