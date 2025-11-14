import { OttoAnalytics, OttoOrder } from './otto-api';

const CACHE_PREFIX = 'otto_analytics_';
const CACHE_VERSION = '1';
const DEFAULT_TTL = 5 * 60 * 1000; // 5 минут по умолчанию

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number;
  version: string;
}

interface CacheKey {
  startDate: string;
  endDate: string;
}

/**
 * Генерирует ключ кэша на основе дат
 */
function generateCacheKey(key: CacheKey): string {
  return `${CACHE_PREFIX}${key.startDate}_${key.endDate}_${CACHE_VERSION}`;
}

/**
 * Проверяет, действителен ли кэш
 */
function isCacheValid<T>(entry: CacheEntry<T> | null): entry is CacheEntry<T> {
  if (!entry) return false;
  
  // Проверка версии
  if (entry.version !== CACHE_VERSION) return false;
  
  // Проверка TTL
  const now = Date.now();
  // Защита от неправильного времени: если timestamp в будущем, считаем кэш невалидным
  if (entry.timestamp > now) {
    return false;
  }
  const age = now - entry.timestamp;
  return age < entry.ttl;
}

/**
 * Получает данные из кэша
 */
export function getCachedData<T>(
  key: CacheKey,
  type: 'analytics' | 'orders'
): T | null {
  if (typeof window === 'undefined') {
    return null; // SSR - кэш недоступен
  }

  try {
    const cacheKey = `${generateCacheKey(key)}_${type}`;
    const cached = localStorage.getItem(cacheKey);
    
    if (!cached) return null;
    
    const entry: CacheEntry<T> = JSON.parse(cached);
    
    if (isCacheValid(entry)) {
      return entry.data;
    } else {
      // Удаляем устаревший кэш
      localStorage.removeItem(cacheKey);
      return null;
    }
  } catch (error) {
    console.error('Ошибка чтения кэша:', error);
    // Удаляем битый ключ из localStorage
    try {
      const cacheKey = `${generateCacheKey(key)}_${type}`;
      localStorage.removeItem(cacheKey);
    } catch (removeError) {
      // Игнорируем ошибки удаления
    }
    return null;
  }
}

/**
 * Сохраняет данные в кэш
 */
export function setCachedData<T>(
  key: CacheKey,
  type: 'analytics' | 'orders',
  data: T,
  ttl: number = DEFAULT_TTL
): void {
  if (typeof window === 'undefined') {
    return; // SSR - кэш недоступен
  }

  try {
    const cacheKey = `${generateCacheKey(key)}_${type}`;
    const entry: CacheEntry<T> = {
      data,
      timestamp: Date.now(),
      ttl,
      version: CACHE_VERSION,
    };
    
    localStorage.setItem(cacheKey, JSON.stringify(entry));
  } catch (error) {
    console.error('Ошибка записи в кэш:', error);
    // Если localStorage переполнен, пытаемся очистить старые записи
    if (error instanceof DOMException && error.name === 'QuotaExceededError') {
      clearOldCache();
      // Повторная попытка после очистки
      try {
        const cacheKey = `${generateCacheKey(key)}_${type}`;
        const entry: CacheEntry<T> = {
          data,
          timestamp: Date.now(),
          ttl,
          version: CACHE_VERSION,
        };
        const serialized = JSON.stringify(entry);
        // Проверяем размер данных перед сохранением
        if (serialized.length > 5 * 1024 * 1024) { // 5MB лимит
          console.warn('Данные слишком большие для кэша, пропускаем сохранение');
          return;
        }
        localStorage.setItem(cacheKey, serialized);
      } catch (retryError) {
        console.error('Ошибка записи в кэш после очистки:', retryError);
        // Если данные все еще не помещаются, пытаемся удалить самые старые записи
        if (retryError instanceof DOMException && retryError.name === 'QuotaExceededError') {
          // Удаляем половину самых старых записей
          try {
            const allKeys: string[] = [];
            for (let i = 0; i < localStorage.length; i++) {
              const key = localStorage.key(i);
              if (key && key.startsWith(CACHE_PREFIX)) {
                allKeys.push(key);
              }
            }
            
            // Сортируем по timestamp и удаляем половину
            const entriesWithTime: Array<{ key: string; timestamp: number }> = [];
            allKeys.forEach(key => {
              try {
                const cached = localStorage.getItem(key);
                if (cached) {
                  const entry: CacheEntry<any> = JSON.parse(cached);
                  entriesWithTime.push({ key, timestamp: entry.timestamp });
                }
              } catch {
                // Игнорируем ошибки
              }
            });
            
            entriesWithTime.sort((a, b) => a.timestamp - b.timestamp);
            const toRemove = entriesWithTime.slice(0, Math.floor(entriesWithTime.length / 2));
            toRemove.forEach(({ key }) => {
              try {
                localStorage.removeItem(key);
              } catch {
                // Игнорируем ошибки
              }
            });
          } catch {
            // Если и это не помогло, просто пропускаем сохранение
          }
        }
      }
    }
  }
}

/**
 * Очищает старые записи кэша
 */
function clearOldCache(): void {
  if (typeof window === 'undefined') return;

  try {
    // Сначала собираем все ключи, чтобы избежать проблем с изменением длины во время итерации
    const allKeys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(CACHE_PREFIX)) {
        allKeys.push(key);
      }
    }

    const keysToRemove: string[] = [];
    const now = Date.now();

    allKeys.forEach(key => {
      try {
        const cached = localStorage.getItem(key);
        if (cached) {
          const entry: CacheEntry<any> = JSON.parse(cached);
          // Проверяем, что timestamp не в будущем (защита от неправильного времени)
          const age = entry.timestamp > now ? 0 : now - entry.timestamp;
          if (age >= entry.ttl || entry.version !== CACHE_VERSION) {
            keysToRemove.push(key);
          }
        } else {
          // Если ключ существует, но данных нет, удаляем
          keysToRemove.push(key);
        }
      } catch (error) {
        // Если не удалось распарсить, удаляем ключ
        keysToRemove.push(key);
      }
    });

    keysToRemove.forEach(key => {
      try {
        localStorage.removeItem(key);
      } catch (error) {
        // Игнорируем ошибки удаления отдельных ключей
      }
    });
  } catch (error) {
    console.error('Ошибка очистки кэша:', error);
  }
}

/**
 * Очищает весь кэш
 */
export function clearCache(): void {
  if (typeof window === 'undefined') return;

  try {
    // Сначала собираем все ключи, чтобы избежать проблем с изменением длины во время итерации
    const keysToRemove: string[] = [];

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(CACHE_PREFIX)) {
        keysToRemove.push(key);
      }
    }

    keysToRemove.forEach(key => {
      try {
        localStorage.removeItem(key);
      } catch (error) {
        // Игнорируем ошибки удаления отдельных ключей
      }
    });
  } catch (error) {
    console.error('Ошибка очистки кэша:', error);
  }
}

/**
 * Получает аналитику из кэша
 */
export function getCachedAnalytics(key: CacheKey): OttoAnalytics | null {
  return getCachedData<OttoAnalytics>(key, 'analytics');
}

/**
 * Сохраняет аналитику в кэш
 */
export function setCachedAnalytics(
  key: CacheKey,
  analytics: OttoAnalytics,
  ttl?: number
): void {
  setCachedData(key, 'analytics', analytics, ttl);
}

/**
 * Получает заказы из кэша
 */
export function getCachedOrders(key: CacheKey): OttoOrder[] | null {
  return getCachedData<OttoOrder[]>(key, 'orders');
}

/**
 * Сохраняет заказы в кэш
 */
export function setCachedOrders(
  key: CacheKey,
  orders: OttoOrder[],
  ttl?: number
): void {
  setCachedData(key, 'orders', orders, ttl);
}

