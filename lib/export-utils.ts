import { OttoOrder, OttoAnalytics } from './otto-api';
import { format } from 'date-fns';

/**
 * Экранирует значение для CSV
 */
function escapeCSVValue(value: any): string {
  if (value === null || value === undefined) {
    return '';
  }
  
  const stringValue = String(value);
  
  // Если значение содержит запятую, кавычки или перенос строки, оборачиваем в кавычки
  if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
    // Экранируем кавычки удвоением
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  
  return stringValue;
}

/**
 * Преобразует массив объектов в CSV строку
 */
function arrayToCSV(data: any[], headers: string[]): string {
  // Экранируем заголовки на случай, если они содержат специальные символы
  const escapedHeaders = headers.map(header => escapeCSVValue(header));
  const rows = data.map(row => 
    headers.map(header => escapeCSVValue(row[header] || '')).join(',')
  );
  
  return [escapedHeaders.join(','), ...rows].join('\n');
}

/**
 * Экспортирует заказы в CSV
 */
export function exportOrdersToCSV(orders: OttoOrder[], filename?: string): void {
  if (!orders || orders.length === 0) {
    throw new Error('Keine Bestellungen zum Exportieren');
  }

  const headers = [
    'Bestell-ID',
    'Bestellnummer',
    'Bestelldatum',
    'Status',
    'Währung',
    'Bestellsumme',
    'Anzahl Artikel',
    'Kunden-E-Mail',
    'Lieferstadt',
    'Lieferland',
    'Artikel',
  ];

  const csvData = orders.map(order => {
    const items = order.items || [];
    const itemsString = items
      .map(item => {
        const productName = item.productName || 'N/A';
        const quantity = item.quantity || 0;
        return `${productName} (x${quantity})`;
      })
      .join('; ');

    // Безопасное форматирование даты
    let formattedDate = '';
    if (order.orderDate) {
      try {
        const dateObj = new Date(order.orderDate);
        if (!isNaN(dateObj.getTime())) {
          formattedDate = format(dateObj, 'dd.MM.yyyy HH:mm');
        }
      } catch (error) {
        // Если форматирование не удалось, используем исходную строку
        formattedDate = String(order.orderDate);
      }
    }

    // Безопасное форматирование суммы
    let formattedAmount = '0.00';
    if (order.totalAmount != null) {
      try {
        const amount = Number(order.totalAmount);
        if (!isNaN(amount) && isFinite(amount)) {
          formattedAmount = amount.toFixed(2);
        }
      } catch (error) {
        // Оставляем значение по умолчанию
      }
    }

    return {
      'Bestell-ID': order.orderId || '',
      'Bestellnummer': order.orderNumber || '',
      'Bestelldatum': formattedDate,
      'Status': order.status || '',
      'Währung': order.currency || 'EUR',
      'Bestellsumme': formattedAmount,
      'Anzahl Artikel': items.length,
      'Kunden-E-Mail': order.customer?.email || '',
      'Lieferstadt': (order.deliveryAddress as any)?.city || '',
      'Lieferland': (order.deliveryAddress as any)?.country || '',
      'Artikel': itemsString,
    };
  });

  const csv = arrayToCSV(csvData, headers);
  downloadCSV(csv, filename || `orders_${format(new Date(), 'yyyy-MM-dd_HH-mm-ss')}.csv`);
}

/**
 * Экспортирует аналитику в CSV
 */
export function exportAnalyticsToCSV(
  analytics: OttoAnalytics,
  startDate: string,
  endDate: string,
  filename?: string
): void {
  if (!analytics) {
    throw new Error('Keine Analytikdaten zum Exportieren');
  }

  const csvLines: string[] = [];

  // Общая статистика
  csvLines.push('Allgemeine Statistik');
  csvLines.push('Kennzahl,Wert');
  
  // Безопасное форматирование чисел
  const totalOrders = analytics.totalOrders || 0;
  let totalRevenue = '0.00';
  let avgOrderValue = '0.00';
  
  if (analytics.totalRevenue != null) {
    try {
      const revenue = Number(analytics.totalRevenue);
      if (!isNaN(revenue) && isFinite(revenue)) {
        totalRevenue = revenue.toFixed(2);
      }
    } catch (error) {
      // Оставляем значение по умолчанию
    }
  }
  
  if (analytics.averageOrderValue != null) {
    try {
      const avg = Number(analytics.averageOrderValue);
      if (!isNaN(avg) && isFinite(avg)) {
        avgOrderValue = avg.toFixed(2);
      }
    } catch (error) {
      // Оставляем значение по умолчанию
    }
  }
  
  csvLines.push(`Gesamt Bestellungen,${totalOrders}`);
  csvLines.push(`Gesamtumsatz,${totalRevenue}`);
  csvLines.push(`Durchschnittlicher Bestellwert,${avgOrderValue}`);
  csvLines.push('');

  // Заказы по статусам
  csvLines.push('Bestellungen nach Status');
  csvLines.push('Status,Anzahl');
  const statusEntries = Object.entries(analytics.ordersByStatus || {});
  if (statusEntries.length > 0) {
    statusEntries.forEach(([status, count]) => {
      csvLines.push(`${escapeCSVValue(status)},${count}`);
    });
  } else {
    csvLines.push('Keine Daten,0');
  }
  csvLines.push('');

  // Заказы по датам
  csvLines.push('Bestellungen nach Datum');
  csvLines.push('Datum,Anzahl Bestellungen,Umsatz');
  const ordersByDate = analytics.ordersByDate || [];
  if (ordersByDate.length > 0) {
    ordersByDate.forEach(item => {
      let formattedDate = '';
      if (item.date) {
        try {
          const dateObj = new Date(item.date);
          if (!isNaN(dateObj.getTime())) {
            formattedDate = format(dateObj, 'dd.MM.yyyy');
          } else {
            formattedDate = String(item.date);
          }
        } catch (error) {
          formattedDate = String(item.date);
        }
      }
      
      const count = item.count || 0;
      let revenue = '0.00';
      if (item.revenue != null) {
        try {
          const rev = Number(item.revenue);
          if (!isNaN(rev) && isFinite(rev)) {
            revenue = rev.toFixed(2);
          }
        } catch (error) {
          // Оставляем значение по умолчанию
        }
      }
      
      csvLines.push(`${escapeCSVValue(formattedDate)},${count},${revenue}`);
    });
  } else {
    csvLines.push('Keine Daten,0,0.00');
  }
  csvLines.push('');

  // Топ товаров
  csvLines.push('Top Produkte');
  csvLines.push('Produkt-ID,Name,Anzahl,Umsatz');
  const topProducts = analytics.topProducts || [];
  if (topProducts.length > 0) {
    topProducts.forEach(product => {
      const quantity = product.quantity || 0;
      let revenue = '0.00';
      if (product.revenue != null) {
        try {
          const rev = Number(product.revenue);
          if (!isNaN(rev) && isFinite(rev)) {
            revenue = rev.toFixed(2);
          }
        } catch (error) {
          // Оставляем значение по умолчанию
        }
      }
      
      csvLines.push(
        `${escapeCSVValue(product.productId || '')},` +
        `${escapeCSVValue(product.productName || '')},` +
        `${quantity},` +
        `${revenue}`
      );
    });
  } else {
    csvLines.push('Keine Daten,Keine Daten,0,0.00');
  }

  const csv = csvLines.join('\n');
  downloadCSV(csv, filename || `analytics_${startDate}_${endDate}_${format(new Date(), 'yyyy-MM-dd_HH-mm-ss')}.csv`);
}

/**
 * Скачивает CSV файл
 */
function downloadCSV(csv: string, filename: string): void {
  // Проверка на SSR - функция должна выполняться только в браузере
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('Export nur im Browser verfügbar');
  }

  try {
    // Валидация имени файла
    const safeFilename = filename.replace(/[<>:"/\\|?*]/g, '_') || 'export.csv';
    
    // Добавляем BOM для корректного отображения кириллицы в Excel
    const BOM = '\uFEFF';
    const blob = new Blob([BOM + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = safeFilename;
    link.style.display = 'none';
    
    document.body.appendChild(link);
    link.click();
    
    // Очистка с небольшой задержкой для надежности
    setTimeout(() => {
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }, 100);
  } catch (error) {
    console.error('Ошибка при скачивании CSV:', error);
    throw new Error('Datei konnte nicht heruntergeladen werden. Bitte überprüfen Sie die Browsereinstellungen.');
  }
}

