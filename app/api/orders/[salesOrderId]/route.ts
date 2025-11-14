import { NextRequest, NextResponse } from 'next/server';
import { ottoApi } from '@/lib/otto-api';
import { addCorsHeaders, createCorsResponse } from '@/lib/cors';

export const dynamic = 'force-dynamic';

export async function OPTIONS() {
  return createCorsResponse();
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ salesOrderId: string }> | { salesOrderId: string } }
) {
  let salesOrderId: string | undefined;
  
  try {
    const resolvedParams = await Promise.resolve(params);
    salesOrderId = resolvedParams.salesOrderId;

    if (!salesOrderId) {
      const response = NextResponse.json(
        { error: 'Sales Order ID is required' },
        { status: 400 }
      );
      return addCorsHeaders(response);
    }

    const order = await ottoApi.getOrderBySalesOrderId(salesOrderId);

    const response = NextResponse.json(order);
    return addCorsHeaders(response);
  } catch (error: any) {
    console.error('API Error:', {
      message: error.message,
      stack: error.stack,
      response: error.response?.data,
      status: error.response?.status,
      salesOrderId: salesOrderId || 'unknown',
    });
    
    if (error.message?.includes('not found') || error.message?.includes('404') || error.response?.status === 404) {
      const response = NextResponse.json(
        { error: 'Order not found' },
        { status: 404 }
      );
      return addCorsHeaders(response);
    }

    // Более детальная информация об ошибке для отладки
    const errorMessage = error.response?.data?.message || 
                        error.response?.data?.error || 
                        error.message || 
                        'Failed to fetch order';
    
    const response = NextResponse.json(
      { 
        error: errorMessage,
        details: process.env.NODE_ENV === 'development' ? {
          salesOrderId,
          status: error.response?.status,
          responseData: error.response?.data,
        } : undefined,
      },
      { status: error.response?.status || 500 }
    );
    return addCorsHeaders(response);
  }
}

