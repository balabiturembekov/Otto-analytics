import axios from 'axios';

export interface OttoOrder {
  orderId: string;
  orderNumber: string;
  orderDate: string;
  status: string;
  totalAmount: number;
  currency: string;
  items: OttoOrderItem[];
  customer?: {
    name?: string;
    email?: string;
  };
  salesOrderId?: string;
  lastModifiedDate?: string;
  paymentMethod?: string;
  orderLifecycleInformation?: Record<string, any>;
  deliveryAddress?: Record<string, any>;
  invoiceAddress?: Record<string, any>;
  initialDeliveryFees?: Record<string, any>[];
  initialDiscounts?: Record<string, any>[];
  links?: Record<string, any>[];
  suspectedFraudCase?: boolean;
}

export interface OttoOrderItem {
  itemId: string;
  productId: string;
  productName: string;
  quantity: number;
  price: number;
  totalPrice: number;
}

export interface OttoOrdersResponse {
  orders: OttoOrder[];
  total: number;
  page: number;
  pageSize: number;
  nextCursor?: string;
  hasMore: boolean;
}

export interface OttoAnalytics {
  totalOrders: number;
  totalRevenue: number;
  averageOrderValue: number;
  ordersByStatus: Record<string, number>;
  ordersByDate: Array<{
    date: string;
    count: number;
    revenue: number;
  }>;
  topProducts: Array<{
    productId: string;
    productName: string;
    quantity: number;
    revenue: number;
  }>;
}

class OttoApiClient {
  private baseUrl: string;
  private apiKey?: string;

  constructor() {
    this.baseUrl = process.env.NEXT_PUBLIC_OTTO_API_URL || 'https://api.otto.market';
    this.apiKey = process.env.NEXT_PUBLIC_OTTO_API_KEY;
  }
  
  private async handleRateLimit() {
    // Простая реализация rate limiting: 20 запросов в секунду
    // В production лучше использовать более продвинутое решение
    return new Promise(resolve => setTimeout(resolve, 50)); // 50ms = 20 req/sec
  }

  private getHeaders() {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    
    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }

    return headers;
  }

  /**
   * Преобразует дату в формат ISO 8601 с таймзоной
   * OTTO API ожидает формат: 2019-08-01T01:00:00+02:00
   * Используем UTC для избежания проблем с таймзонами
   */
  private formatDateISO(date: string, isEndOfDay: boolean = false): string {
    try {
      // Если дата уже в формате ISO, используем её
      if (date.includes('T') && date.includes('+')) {
        return date;
      }
      
      const d = new Date(date);
      
      // Проверяем валидность даты
      if (isNaN(d.getTime())) {
        throw new Error(`Invalid date: ${date}`);
      }
      
      // Если дата без времени (YYYY-MM-DD)
      if (date.length === 10) {
        if (isEndOfDay) {
          d.setUTCHours(23, 59, 59, 999);
        } else {
          d.setUTCHours(0, 0, 0, 0);
        }
      }
      
      // Преобразуем в ISO 8601 с таймзоной
      // Используем UTC и добавляем +02:00 (европейское время, как в примере OTTO)
      const year = d.getUTCFullYear();
      const month = String(d.getUTCMonth() + 1).padStart(2, '0');
      const day = String(d.getUTCDate()).padStart(2, '0');
      const hours = String(d.getUTCHours()).padStart(2, '0');
      const minutes = String(d.getUTCMinutes()).padStart(2, '0');
      const seconds = String(d.getUTCSeconds()).padStart(2, '0');
      
      // Используем +02:00 как в примере OTTO API (можно настроить под нужную таймзону)
      return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}+02:00`;
    } catch (error) {
      console.error('Error formatting date:', date, error);
      // Fallback: используем простой ISO формат
      const d = new Date(date);
      if (isEndOfDay) {
        d.setHours(23, 59, 59, 999);
      } else {
        d.setHours(0, 0, 0, 0);
      }
      return d.toISOString();
    }
  }

  /**
   * Получает заказы с использованием cursor-based pagination
   */
  async getOrders(params: {
    fromDate?: string;
    fromOrderDate?: string;
    toOrderDate?: string;
    fulfillmentStatus?: string | string[];
    limit?: number;
    orderDirection?: 'ASC' | 'DESC';
    orderColumnType?: 'ORDER_DATE' | 'ORDER_LIFECYCLE_DATE' | 'LAST_MODIFIED_DATE' | 'EXPECTED_DELIVERY_DATE';
    mode?: 'BUCKET' | 'AT_LEAST_ONE';
    nextCursor?: string;
    // Старые параметры для обратной совместимости
    startDate?: string;
    endDate?: string;
    page?: number;
    pageSize?: number;
    status?: string;
  }): Promise<OttoOrdersResponse> {
    try {
      await this.handleRateLimit();
      
      // OTTO API v4 использует /v4/orders endpoint
      const apiUrl = `${this.baseUrl}/v4/orders`;
      
      // Подготавливаем параметры для OTTO API v4
      const requestParams: Record<string, string | number | string[]> = {};
      
      // Преобразуем даты в ISO 8601 формат с таймзоной
      // Приоритет: fromOrderDate/toOrderDate > startDate/endDate > fromDate
      if (params.fromOrderDate) {
        const formattedDate = this.formatDateISO(params.fromOrderDate);
        if (formattedDate) {
          requestParams.fromOrderDate = formattedDate;
        }
      } else if (params.startDate) {
        // Используем startDate как fromOrderDate (дата заказа)
        const formattedDate = this.formatDateISO(params.startDate);
        if (formattedDate) {
          requestParams.fromOrderDate = formattedDate;
        }
      }
      
      if (params.toOrderDate) {
        const formattedDate = this.formatDateISO(params.toOrderDate, true);
        if (formattedDate) {
          requestParams.toOrderDate = formattedDate;
        }
      } else if (params.endDate) {
        // Используем endDate как toOrderDate (дата заказа)
        const formattedDate = this.formatDateISO(params.endDate, true);
        if (formattedDate) {
          requestParams.toOrderDate = formattedDate;
        }
      }
      
      // fromDate используется отдельно для фильтрации по дате изменения
      if (params.fromDate) {
        const formattedDate = this.formatDateISO(params.fromDate);
        if (formattedDate) {
          requestParams.fromDate = formattedDate;
        }
      }
      
      // Fulfillment status может быть массивом
      if (params.fulfillmentStatus) {
        requestParams.fulfillmentStatus = Array.isArray(params.fulfillmentStatus)
          ? params.fulfillmentStatus
          : [params.fulfillmentStatus];
      } else if (params.status) {
        // Обратная совместимость
        requestParams.fulfillmentStatus = [params.status];
      }
      
      // Limit: максимум 256, по умолчанию 128
      if (params.limit) {
        requestParams.limit = Math.min(params.limit, 256);
      } else if (params.pageSize) {
        requestParams.limit = Math.min(params.pageSize, 256);
      } else {
        requestParams.limit = 128;
      }
      
      if (params.orderDirection) {
        requestParams.orderDirection = params.orderDirection;
      }
      
      if (params.orderColumnType) {
        requestParams.orderColumnType = params.orderColumnType;
      }
      
      if (params.mode) {
        requestParams.mode = params.mode;
      }
      
      // Удаляем пустые значения из параметров
      const cleanParams: Record<string, string | number | string[]> = {};
      for (const [key, value] of Object.entries(requestParams)) {
        if (value !== undefined && value !== null && value !== '') {
          cleanParams[key] = value;
        }
      }
      
      // Логируем параметры для отладки (без токена в логах)
      const { Authorization } = this.getHeaders();
      console.log('OTTO API Request:', {
        url: apiUrl,
        method: 'GET',
        params: cleanParams,
        hasAuth: !!Authorization
      });
      
      // Cursor для пагинации
      // При использовании cursor, остальные параметры игнорируются (кроме limit)
      if (params.nextCursor) {
        // Убеждаемся, что cursor не содержит полный URL
        let cursorValue = params.nextCursor.trim();
        
        // Если cursor содержит полный URL с параметрами, извлекаем только значение cursor
        if (cursorValue.includes('nextcursor=')) {
          // Пробуем извлечь cursor из query string
          const urlMatch = cursorValue.match(/[?&]nextcursor=([^&]+)/);
          if (urlMatch) {
            cursorValue = decodeURIComponent(urlMatch[1]);
          }
        }
        
        // Если cursor все еще содержит путь API, это значит он был неправильно извлечен
        // Пробуем найти base64-подобную строку (cursor обычно base64 encoded)
        if (cursorValue.includes('/v4/orders') || cursorValue.includes('?')) {
          // Ищем длинную base64-подобную строку (обычно cursor начинается с eyJ)
          const base64Match = cursorValue.match(/(eyJ[A-Za-z0-9_-]{20,})/);
          if (base64Match) {
            cursorValue = base64Match[1];
          } else {
            // Если не нашли, пробуем извлечь последнюю часть после последнего =
            const parts = cursorValue.split('=');
            if (parts.length > 1) {
              cursorValue = parts[parts.length - 1];
            }
          }
        }
        
        console.log('Using cursor for pagination (first 50 chars):', cursorValue.substring(0, 50));
        
        // При использовании cursor, передаем только cursor и limit
        const cursorParams: Record<string, string | number> = {
          nextcursor: cursorValue, // Передаем только значение cursor
        };
        if (requestParams.limit) {
          cursorParams.limit = requestParams.limit as number;
        }
        
        const response = await axios.get(apiUrl, {
          headers: this.getHeaders(),
          params: cursorParams,
          validateStatus: (status) => status < 500,
        });
        return this.parseOttoV4Response(response, params);
      }

      const response = await axios.get(apiUrl, {
        headers: this.getHeaders(),
        params: cleanParams,
        validateStatus: (status) => status < 500,
      });

      return this.parseOttoV4Response(response, params);
    } catch (error: any) {
      console.error('Error fetching orders:', error);
      if (error.response) {
        if (error.response.status === 429) {
          throw new Error('Rate limit exceeded. Please try again later.');
        }
        if (error.response.status === 401) {
          throw new Error('Unauthorized. Please check your API key.');
        }
        if (error.response.status === 403) {
          throw new Error('Forbidden. You do not have permission to access this resource.');
        }
        if (error.response.status === 400) {
          const errorMessage = error.response.data?.message || 
                              error.response.data?.error || 
                              JSON.stringify(error.response.data) ||
                              'Invalid request. Please check your parameters.';
          console.error('400 Bad Request Details:', {
            url: error.config?.url,
            params: error.config?.params,
            response: error.response.data
          });
          throw new Error(`Некорректный запрос: ${errorMessage}`);
        }
        throw new Error(error.response.data?.message || `API Error: ${error.response.status}`);
      }
      throw error;
    }
  }

  /**
   * Парсит ответ от OTTO API v4
   */
  private parseOttoV4Response(response: any, params: any): OttoOrdersResponse {
    if (response.status === 200) {
      const data = response.data;
      
      // OTTO API v4 возвращает { resources: [], links: [] }
      // Убеждаемся, что resources существует и является массивом
      let orders: any[] = [];
      if (data && data.resources) {
        if (Array.isArray(data.resources)) {
          orders = data.resources;
        } else {
          console.warn('Expected resources to be an array, got:', typeof data.resources);
        }
      } else {
        console.warn('No resources field in API response:', data);
      }
      
      // Извлекаем next cursor из links
      let nextCursor: string | undefined;
      if (data.links && Array.isArray(data.links)) {
        const nextLink = data.links.find((link: any) => link.rel === 'next');
        if (nextLink) {
          // Cursor может быть в href как параметр
          if (nextLink.href) {
            try {
              // Пробуем распарсить как полный URL
              const url = new URL(nextLink.href);
              const cursorParam = url.searchParams.get('nextcursor');
              if (cursorParam) {
                // Декодируем cursor, если он был закодирован
                nextCursor = decodeURIComponent(cursorParam);
              }
            } catch {
              // Если href не полный URL, пробуем извлечь cursor из строки
              const match = nextLink.href.match(/[?&]nextcursor=([^&]+)/);
              if (match) {
                nextCursor = decodeURIComponent(match[1]);
              } else {
                // Если это просто cursor без параметров
                nextCursor = nextLink.href;
              }
            }
          }
          // Также проверяем поле nextcursor напрямую
          if (!nextCursor && nextLink.nextcursor) {
            nextCursor = nextLink.nextcursor;
          }
        }
      }
      
      // Логируем извлеченный cursor для отладки
      if (nextCursor) {
        console.log('Extracted next cursor:', nextCursor.substring(0, 50) + '...');
      }
      
      // Удаляем дубликаты по salesOrderId или orderId перед нормализацией
      const uniqueOrdersMap = new Map<string, any>();
      orders.forEach((order) => {
        const key = order.salesOrderId || order.orderId || order.orderNumber;
        if (key && !uniqueOrdersMap.has(key)) {
          uniqueOrdersMap.set(key, order);
        }
      });

      const normalizedOrders = Array.from(uniqueOrdersMap.values())
        .map((order) => this.normalizeOrder(order))
        .filter((order): order is OttoOrder => order !== null);

      return {
        orders: normalizedOrders,
        total: normalizedOrders.length,
        page: params.page || 1,
        pageSize: params.limit || params.pageSize || 128,
        nextCursor: nextCursor,
        hasMore: !!nextCursor,
      };
    }
    
    if (response.status === 404) {
      return {
        orders: [],
        total: 0,
        page: params.page || 1,
        pageSize: params.limit || params.pageSize || 128,
        hasMore: false,
      };
    }
    
    // Для статуса 400 выбрасываем ошибку с деталями для обработки в catch
    if (response.status === 400) {
      const errorData = response.data || {};
      const errorMessage = errorData.message || 
                          errorData.error || 
                          JSON.stringify(errorData) ||
                          'Invalid request. Please check your parameters.';
      console.error('400 Bad Request Details:', {
        status: response.status,
        data: errorData,
        config: response.config
      });
      const error: any = new Error(`Некорректный запрос: ${errorMessage}`);
      error.response = { status: 400, data: errorData };
      error.config = response.config;
      throw error;
    }
    
    // Для других статусов также выбрасываем ошибку
    const error: any = new Error(`API returned status ${response.status}`);
    error.response = { status: response.status, data: response.data };
    error.config = response.config;
    throw error;
  }

  /**
   * Получает все заказы за период (с автоматической пагинацией)
   */
  async getAllOrders(params: {
    fromDate?: string;
    fromOrderDate?: string;
    toOrderDate?: string;
    fulfillmentStatus?: string | string[];
    limit?: number;
  }): Promise<OttoOrder[]> {
    // Используем Set для предотвращения дубликатов заказов
    const ordersSet = new Set<string>();
    const allOrders: OttoOrder[] = [];
    let nextCursor: string | undefined;
    let hasMore = true;
    const maxRequests = 100; // Защита от бесконечного цикла
    let requestCount = 0;

    let previousCursor: string | undefined;
    
    while (hasMore && requestCount < maxRequests) {
      await this.handleRateLimit();
      
      // Защита от бесконечного цикла: если cursor не изменился, прерываем
      if (nextCursor && previousCursor === nextCursor) {
        console.warn('Cursor не изменился, прерываем пагинацию для предотвращения бесконечного цикла');
        break;
      }
      
      const response = await this.getOrders({
        ...params,
        nextCursor,
        limit: params.limit || 128,
      });

      // Защита от пустых ответов
      if (!response.orders || response.orders.length === 0) {
        hasMore = false;
        break;
      }

      // Фильтруем дубликаты перед добавлением
      const newOrders = response.orders.filter((order: OttoOrder) => {
        const key = order.salesOrderId || order.orderId || order.orderNumber;
        if (key && !ordersSet.has(key)) {
          ordersSet.add(key);
          return true;
        }
        return false;
      });

      allOrders.push(...newOrders);
      previousCursor = nextCursor;
      nextCursor = response.nextCursor;
      hasMore = response.hasMore && !!nextCursor;
      requestCount++;
      
      // Дополнительная защита: если получили меньше заказов, чем limit, значит это последняя страница
      if (response.orders.length < (params.limit || 128)) {
        hasMore = false;
      }
    }
    
    if (requestCount >= maxRequests) {
      console.warn(`Достигнут лимит запросов (${maxRequests}). Возможно, не все заказы получены.`);
    }

    return allOrders;
  }

  calculateAnalytics(orders: OttoOrder[]): OttoAnalytics {
    // Защита от undefined или null
    if (!orders || !Array.isArray(orders)) {
      return {
        totalOrders: 0,
        totalRevenue: 0,
        averageOrderValue: 0,
        ordersByStatus: {},
        ordersByDate: [],
        topProducts: [],
      };
    }

    const totalOrders = orders.length;
    const totalRevenue = orders.reduce((sum, order) => {
      const amount = order?.totalAmount;
      // Проверяем, что amount - валидное число
      if (typeof amount === 'number' && !isNaN(amount) && isFinite(amount)) {
        return sum + amount;
      }
      return sum;
    }, 0);
    const averageOrderValue = totalOrders > 0 && totalRevenue > 0 ? totalRevenue / totalOrders : 0;

    const ordersByStatus: Record<string, number> = {};
    orders.forEach(order => {
      if (order && order.status) {
        ordersByStatus[order.status] = (ordersByStatus[order.status] || 0) + 1;
      }
    });

    const ordersByDateMap = new Map<string, { count: number; revenue: number }>();
    orders.forEach(order => {
      if (order && order.orderDate) {
        try {
          const dateObj = new Date(order.orderDate);
          // Проверяем валидность даты
          if (isNaN(dateObj.getTime())) {
            console.warn('Invalid order date:', order.orderDate, 'Order ID:', order.orderId);
            return;
          }
          const date = dateObj.toISOString().split('T')[0];
          const existing = ordersByDateMap.get(date) || { count: 0, revenue: 0 };
          const amount = order?.totalAmount;
          const validAmount = typeof amount === 'number' && !isNaN(amount) && isFinite(amount) ? amount : 0;
          ordersByDateMap.set(date, {
            count: existing.count + 1,
            revenue: existing.revenue + validAmount,
          });
        } catch (error) {
          console.error('Error parsing order date:', order.orderDate, 'Order ID:', order.orderId, error);
        }
      }
    });

    const ordersByDate = Array.from(ordersByDateMap.entries())
      .map(([date, data]) => ({ date, ...data }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const productMap = new Map<string, { productName: string; quantity: number; revenue: number }>();
    orders.forEach(order => {
      // Проверяем, что order.items существует и является массивом
      if (order && order.items && Array.isArray(order.items)) {
        order.items.forEach(item => {
          if (item && item.productId) {
            const existing = productMap.get(item.productId) || {
              productName: item.productName || 'Unknown',
              quantity: 0,
              revenue: 0,
            };
            
            // Валидация quantity и totalPrice
            const quantity = typeof item.quantity === 'number' && !isNaN(item.quantity) && item.quantity > 0 
              ? item.quantity 
              : 0;
            const revenue = typeof item.totalPrice === 'number' && !isNaN(item.totalPrice) && isFinite(item.totalPrice)
              ? item.totalPrice
              : 0;
            
            productMap.set(item.productId, {
              productName: item.productName || existing.productName || 'Unknown',
              quantity: existing.quantity + quantity,
              revenue: existing.revenue + revenue,
            });
          }
        });
      }
    });

    const topProducts = Array.from(productMap.entries())
      .map(([productId, data]) => ({ productId, ...data }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    return {
      totalOrders,
      totalRevenue,
      averageOrderValue,
      ordersByStatus,
      ordersByDate,
      topProducts,
    };
  }

  private normalizeOrder(order: any): OttoOrder | null {
    if (!order || typeof order !== 'object') {
      return null;
    }

    const orderId =
      order.salesOrderId ||
      order.orderId ||
      order.id ||
      order.salesOrderNumber ||
      order.orderNumber ||
      order.order?.orderId ||
      order.order?.orderNumber ||
      undefined;

    const orderNumber =
      order.salesOrderNumber ||
      order.orderNumber ||
      order.order?.orderNumber ||
      order.order?.salesOrderNumber ||
      orderId ||
      'unknown';

    const orderDate =
      order.orderDate ||
      order.order?.orderDate ||
      order.createdAt ||
      order.creationDate ||
      order.lifecycleDates?.order?.date ||
      order.lifecycle?.orderDate ||
      order.lastModifiedDate ||
      new Date().toISOString();

    // В OTTO API v4 fulfillmentStatus находится в positionItems, а не в корне заказа
    // Определяем статус заказа на основе статусов позиций
    let status = 
      order.fulfillmentStatus ||
      order.status ||
      order.orderStatus ||
      order.lifecycleStatus ||
      order.lifecycle?.status ||
      order.processingStatus;
    
    // Если статус не найден в корне, берем из первой позиции
    if (!status && order.positionItems && Array.isArray(order.positionItems) && order.positionItems.length > 0) {
      status = order.positionItems[0]?.fulfillmentStatus;
    }
    
    // Если все еще нет статуса, используем UNKNOWN
    if (!status) {
      status = 'UNKNOWN';
    }

    // Определяем валюту из positionItems или initialDeliveryFees
    let currency =
      order.currency ||
      order.orderCurrency ||
      order.orderValue?.currency ||
      order.orderTotals?.currency ||
      order.totals?.gross?.currency ||
      order.orderTotal?.currency ||
      order.payment?.totalAmount?.currency;
    
    // Если валюта не найдена, берем из первой позиции
    if (!currency && order.positionItems && Array.isArray(order.positionItems) && order.positionItems.length > 0) {
      const firstItem = order.positionItems[0];
      currency = firstItem.itemValueGrossPrice?.currency;
    }
    
    // Если все еще нет, берем из deliveryFee
    if (!currency && order.initialDeliveryFees && Array.isArray(order.initialDeliveryFees) && order.initialDeliveryFees.length > 0) {
      currency = order.initialDeliveryFees[0]?.deliveryFeeAmount?.currency;
    }
    
    // Fallback на EUR
    if (!currency) {
      currency = 'EUR';
    }

    // В OTTO API v4 totalAmount нужно вычислять из positionItems и initialDeliveryFees
    let totalAmount =
      this.extractAmount(
        order.totalAmount ??
          order.orderValueGross ??
          order.orderValue?.gross ??
          order.orderTotals?.gross ??
          order.marketplaceOrderTotals?.gross ??
          order.totals?.gross ??
          order.orderPrice?.total ??
          order.orderTotal ??
          order.payment?.totalAmount ??
          order.payment?.grossAmount ??
          order.salesOrderTotals?.gross ??
          order.amount
      ) || 0;

    const items = this.normalizeItems(order);

    // Если totalAmount не указан, вычисляем из позиций
    if (!totalAmount || totalAmount === 0) {
      const computed = items.reduce((sum, item) => {
        if (item.totalPrice && item.totalPrice > 0) {
          return sum + item.totalPrice;
        }
        if (item.price && item.quantity) {
          return sum + item.price * item.quantity;
        }
        return sum;
      }, 0);
      
      // Добавляем стоимость доставки
      if (order.initialDeliveryFees && Array.isArray(order.initialDeliveryFees)) {
        const deliveryFees = order.initialDeliveryFees.reduce((sum: number, fee: any) => {
          return sum + this.extractAmount(fee.deliveryFeeAmount);
        }, 0);
        totalAmount = computed + deliveryFees;
      } else {
        totalAmount = computed;
      }
    }

    return {
      orderId: String(orderId || orderNumber),
      orderNumber: String(orderNumber),
      orderDate: new Date(orderDate).toISOString(),
      status: String(status),
      totalAmount,
      currency,
      items,
      salesOrderId: order.salesOrderId ? String(order.salesOrderId) : undefined,
      lastModifiedDate: order.lastModifiedDate
        ? new Date(order.lastModifiedDate).toISOString()
        : undefined,
      paymentMethod: order.payment?.paymentMethod,
      orderLifecycleInformation: order.orderLifecycleInformation,
      deliveryAddress: order.deliveryAddress,
      invoiceAddress: order.invoiceAddress,
      initialDeliveryFees: order.initialDeliveryFees,
      initialDiscounts: order.initialDiscounts,
      links: order.links,
      suspectedFraudCase: order.suspectedFraudCase,
    };
  }

  private normalizeItems(order: any): OttoOrderItem[] {
    const rawItems =
      order.items ||
      order.orderItems ||
      order.positionItems ||
      order.positions ||
      order.order?.items ||
      order.order?.orderItems ||
      [];

    const itemsArray = Array.isArray(rawItems)
      ? rawItems
      : Object.values(rawItems ?? {});

    return itemsArray
      .map((item: any, index: number): OttoOrderItem | null => {
        if (!item || typeof item !== 'object') {
          return null;
        }

        // В OTTO API v4 product находится внутри positionItem
        const product = item.product || {};
        
        const productId =
          item.productId ||
          product.sku ||
          item.sku ||
          product.articleNumber ||
          item.articleNumber ||
          item.positionItemId ||
          item.itemId ||
          item.id ||
          `item-${index}`;

        const quantityValue = Number(
          item.quantity ??
            item.amount ??
            item.units ??
            item.quantityOrdered ??
            item.orderedQuantity ??
            0
        );
        const quantity = Number.isFinite(quantityValue) && quantityValue > 0 ? quantityValue : 1;

        const unitPrice =
          this.extractAmount(
            item.price ??
              item.unitPrice ??
              item.priceGross ??
              item.salesPrice ??
              item.productPrice ??
              item.orderItemPrice ??
              item.itemValueGrossPrice ??
              item.itemValueGrossPrice?.amount
          ) || 0;

        const totalPrice =
          this.extractAmount(
            item.totalPrice ??
              item.rowTotal ??
              item.total ??
              item.extendedPrice ??
              item.orderItemTotals?.gross ??
              item.grossAmount ??
              item.itemValueTotalPrice ??
              item.itemValueTotalPrice?.amount ??
              item.itemValueGrossPrice ??
              item.itemValueGrossPrice?.amount
          ) || unitPrice * quantity;

        return {
          itemId: String(item.positionItemId || item.itemId || item.id || `${productId}-${index}`),
          productId: String(productId),
          productName:
            product.productTitle ||
            item.productName ||
            product.title ||
            item.title ||
            product.name ||
            item.name ||
            product.description ||
            item.description ||
            'Unknown product',
          quantity,
          price: unitPrice,
          totalPrice,
        };
      })
      .filter((item): item is OttoOrderItem => item !== null);
  }

  private extractAmount(value: any): number {
    if (value === undefined || value === null) {
      return 0;
    }
    if (typeof value === 'number') {
      return value;
    }
    if (typeof value === 'string') {
      const numeric = parseFloat(value);
      return Number.isFinite(numeric) ? numeric : 0;
    }
    if (typeof value === 'object') {
      if ('amount' in value) {
        return this.extractAmount(value.amount);
      }
      if ('value' in value) {
        return this.extractAmount(value.value);
      }
      if ('gross' in value) {
        return this.extractAmount(value.gross);
      }
      if ('net' in value) {
        return this.extractAmount(value.net);
      }
      if ('total' in value) {
        return this.extractAmount(value.total);
      }
    }
    return 0;
  }

  async getOrderBySalesOrderId(salesOrderId: string): Promise<OttoOrder> {
    if (!salesOrderId) {
      throw new Error('salesOrderId is required');
    }

    await this.handleRateLimit();

    try {
      const response = await axios.get(
        `${this.baseUrl}/v4/orders/${encodeURIComponent(salesOrderId)}`,
        {
          headers: this.getHeaders(),
        }
      );

      if (response.status !== 200) {
        throw new Error(`Failed to fetch order: status ${response.status}`);
      }

      // Логируем структуру ответа для отладки
      if (!response.data) {
        console.error('Empty response data from OTTO API');
        throw new Error('Empty response from OTTO API');
      }

      const normalized = this.normalizeOrder(response.data);
      if (!normalized) {
        console.error('Failed to normalize order:', {
          salesOrderId,
          responseData: response.data,
        });
        throw new Error('Order not found or invalid response from OTTO API');
      }

      return {
        ...normalized,
        salesOrderId: response.data.salesOrderId ?? normalized.salesOrderId,
        lastModifiedDate: response.data.lastModifiedDate
          ? new Date(response.data.lastModifiedDate).toISOString()
          : normalized.lastModifiedDate,
        paymentMethod: response.data.payment?.paymentMethod ?? normalized.paymentMethod,
        orderLifecycleInformation:
          response.data.orderLifecycleInformation ?? normalized.orderLifecycleInformation,
        deliveryAddress: response.data.deliveryAddress ?? normalized.deliveryAddress,
        invoiceAddress: response.data.invoiceAddress ?? normalized.invoiceAddress,
        initialDeliveryFees: response.data.initialDeliveryFees ?? normalized.initialDeliveryFees,
        initialDiscounts: response.data.initialDiscounts ?? normalized.initialDiscounts,
        links: response.data.links ?? normalized.links,
        suspectedFraudCase:
          typeof response.data.suspectedFraudCase === 'boolean'
            ? response.data.suspectedFraudCase
            : normalized.suspectedFraudCase,
      };
    } catch (error: any) {
      if (axios.isAxiosError(error)) {
        console.error('Axios error fetching order:', {
          salesOrderId,
          status: error.response?.status,
          statusText: error.response?.statusText,
          data: error.response?.data,
          url: error.config?.url,
        });
        
        if (error.response?.status === 404) {
          throw new Error('Order not found');
        }
        
        if (error.response?.status === 400) {
          const errorData = error.response.data || {};
          const errorMessage = errorData.message || 
                              errorData.error || 
                              JSON.stringify(errorData) ||
                              'Invalid request';
          throw new Error(`Некорректный запрос: ${errorMessage}`);
        }
        
        if (error.response?.status === 401) {
          throw new Error('Unauthorized. Please check your API key.');
        }
        
        if (error.response?.status === 403) {
          throw new Error('Forbidden. You do not have permission to access this resource.');
        }
        
        if (error.response?.status === 429) {
          throw new Error('Rate limit exceeded. Please try again later.');
        }
        
        const message =
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message ||
          `Failed to fetch order: ${error.response?.status || 'unknown error'}`;
        throw new Error(message);
      }
      
      console.error('Non-axios error:', error);
      throw error;
    }
  }
}

export const ottoApi = new OttoApiClient();

