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
    const orderDateFrom = searchParams.get('orderDateFrom');
    const orderDateTo = searchParams.get('orderDateTo');
    const page = parseInt(searchParams.get('page') || '1');
    const pageSize = parseInt(searchParams.get('pageSize') || '50');
    const status = searchParams.get('status');

    const orders = await ottoApi.getOrders({
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      fromOrderDate: orderDateFrom || startDate || undefined,
      toOrderDate: orderDateTo || endDate || undefined,
      page,
      pageSize,
      status: status || undefined,
    });

    const response = NextResponse.json(orders);
    return addCorsHeaders(response);
  } catch (error: any) {
    console.error('API Error:', error);
    const response = NextResponse.json(
      { error: error.message || 'Failed to fetch orders' },
      { status: 500 }
    );
    return addCorsHeaders(response);
  }
}

