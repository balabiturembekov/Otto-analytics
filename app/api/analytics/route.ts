import { NextRequest, NextResponse } from 'next/server';
import { ottoApi } from '@/lib/otto-api';
import { addCorsHeaders, createCorsResponse } from '@/lib/cors';

export const dynamic = 'force-dynamic';

export async function OPTIONS() {
  return createCorsResponse();
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');

    if (!startDate || !endDate) {
      const response = NextResponse.json(
        { error: 'startDate and endDate are required' },
        { status: 400 }
      );
      return addCorsHeaders(response);
    }

    // Получаем все заказы за период используя cursor-based pagination
    const allOrders = await ottoApi.getAllOrders({
      fromOrderDate: startDate,
      toOrderDate: endDate,
      limit: 128, // Максимум для OTTO API v4
    });

    const analytics = ottoApi.calculateAnalytics(allOrders);

    const response = NextResponse.json(analytics);
    return addCorsHeaders(response);
  } catch (error: any) {
    console.error('API Error:', error);
    const response = NextResponse.json(
      { error: error.message || 'Failed to calculate analytics' },
      { status: 500 }
    );
    return addCorsHeaders(response);
  }
}

