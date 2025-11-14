/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  
  // Включаем standalone режим для Docker
  output: 'standalone',
  
  // Улучшаем работу dev сервера и hot reload
  webpack: (config, { dev, isServer }) => {
    if (dev && !isServer) {
      // Улучшаем обработку ошибок при hot reload
      config.watchOptions = {
        poll: 1000,
        aggregateTimeout: 300,
        ignored: /node_modules/,
      };
    }
    return config;
  },
  
  // Настройки для стабильной работы в dev режиме
  onDemandEntries: {
    // Период, в течение которого страницы остаются в памяти
    maxInactiveAge: 25 * 1000,
    // Количество страниц, которые должны оставаться одновременно
    pagesBufferLength: 2,
  },
  
  // Отключаем оптимизацию для dev режима, чтобы избежать проблем с hot reload
  swcMinify: true,
  
  // Улучшаем обработку ошибок компиляции
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production' ? {
      exclude: ['error', 'warn'],
    } : false,
  },
}

module.exports = nextConfig

