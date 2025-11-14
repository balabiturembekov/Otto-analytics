import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';
import { OttoAnalytics, OttoOrder } from '@/lib/otto-api';
import { addCorsHeaders, createCorsResponse } from '@/lib/cors';

export const dynamic = 'force-dynamic';

export async function OPTIONS() {
  return createCorsResponse();
}

function getOpenAIClient() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not configured');
  }
  return new OpenAI({
    apiKey,
  });
}

interface RecommendationsRequest {
  analytics: OttoAnalytics;
  orders: OttoOrder[];
  startDate: string;
  endDate: string;
}

function formatAnalyticsForAI(analytics: OttoAnalytics, orders: OttoOrder[], startDate: string, endDate: string): string {
  // Получаем валюту из первого заказа или используем EUR по умолчанию
  const currency = orders.length > 0 && orders[0]?.currency ? orders[0].currency : 'EUR';
  
  const statusBreakdown = Object.entries(analytics.ordersByStatus || {})
    .map(([status, count]) => `  - ${status}: ${count} Bestellungen`)
    .join('\n');

  const topProducts = (analytics.topProducts || []).slice(0, 10)
    .map((product, index) => {
      const revenue = isNaN(product.revenue) || !isFinite(product.revenue) ? 0 : product.revenue;
      return `  ${index + 1}. ${product.productName || 'Unbekanntes Produkt'} (ID: ${product.productId || 'N/A'}): ${product.quantity || 0} Stk., Umsatz: ${revenue.toFixed(2)} ${currency}`;
    })
    .join('\n');

  const recentOrders = orders.slice(0, 5)
    .map(order => {
      const amount = isNaN(order.totalAmount) || !isFinite(order.totalAmount) ? 0 : order.totalAmount;
      return `  - Bestellung #${order.orderNumber || 'N/A'}: ${order.status || 'N/A'}, ${amount.toFixed(2)} ${order.currency || currency}, ${order.items?.length || 0} Artikel`;
    })
    .join('\n');

  const totalRevenue = isNaN(analytics.totalRevenue) || !isFinite(analytics.totalRevenue) ? 0 : analytics.totalRevenue;
  const avgOrderValue = isNaN(analytics.averageOrderValue) || !isFinite(analytics.averageOrderValue) ? 0 : analytics.averageOrderValue;
  const totalOrders = analytics.totalOrders || 0;

  return `
Analysezeitraum: ${startDate} - ${endDate}

ALLGEMEINE STATISTIK:
- Gesamt Bestellungen: ${totalOrders}
- Gesamtumsatz: ${totalRevenue} ${currency}
- Durchschnittlicher Bestellwert: ${avgOrderValue} ${currency}

VERTEILUNG NACH STATUS:
${statusBreakdown}

TOP-10 PRODUKTE NACH UMSATZ:
${topProducts}

LETZTE 5 BESTELLUNGEN:
${recentOrders}

ZUSÄTZLICHE INFORMATIONEN:
- Gesamt eindeutige Produkte: ${(analytics.topProducts || []).length}
- Durchschnittliche Anzahl Artikel pro Bestellung: ${orders.length > 0 ? (orders.reduce((sum, o) => sum + (o.items?.length || 0), 0) / orders.length).toFixed(1) : '0'}
`;
}

export async function POST(request: NextRequest) {
  try {
    const body: RecommendationsRequest = await request.json();
    const { analytics, orders, startDate, endDate } = body;

    if (!analytics || !orders) {
      const response = NextResponse.json(
        { error: 'Analytics and orders data are required' },
        { status: 400 }
      );
      return addCorsHeaders(response);
    }

    // Валидация данных
    if (!Array.isArray(orders)) {
      const response = NextResponse.json(
        { error: 'Orders must be an array' },
        { status: 400 }
      );
      return addCorsHeaders(response);
    }

    if (typeof analytics !== 'object' || analytics === null) {
      const response = NextResponse.json(
        { error: 'Analytics must be an object' },
        { status: 400 }
      );
      return addCorsHeaders(response);
    }

    if (!startDate || !endDate) {
      const response = NextResponse.json(
        { error: 'Start date and end date are required' },
        { status: 400 }
      );
      return addCorsHeaders(response);
    }

    const analyticsText = formatAnalyticsForAI(analytics, orders, startDate, endDate);
    
    let openai: OpenAI;
    try {
      openai = getOpenAIClient();
    } catch (err: any) {
      const response = NextResponse.json(
        { error: 'OpenAI API key is not configured', message: err.message },
        { status: 500 }
      );
      return addCorsHeaders(response);
    }

    const systemPrompt = `Du bist ein Experte für die Analyse von E-Commerce- und Marktplatzdaten. 
Deine Aufgabe ist es, Bestelldaten zu analysieren und konkrete, praktische Empfehlungen zur Geschäftsverbesserung zu geben.

Das Antwortformat muss strukturiertes JSON mit einem Array von Empfehlungen sein. Jede Empfehlung muss enthalten:
- title: kurze Überschrift (bis zu 60 Zeichen)
- description: detaillierte Beschreibung der Empfehlung (2-4 Sätze)
- priority: "high", "medium" oder "low"
- category: "revenue", "operations", "products", "marketing", "inventory" oder "other"
- actionable: konkrete Maßnahmen, die ergriffen werden können

Sei konkret, verwende Daten aus der Analytik. Vermeide allgemeine Phrasen.`;

    const userPrompt = `Analysiere die folgenden Bestelldaten des OTTO-Marktplatzes und gib 3-5 praktische Empfehlungen zur Geschäftsverbesserung:

${analyticsText}

Gib die Antwort NUR im JSON-Format zurück, ohne zusätzlichen Text:
{
  "recommendations": [
    {
      "title": "Empfehlungsüberschrift",
      "description": "Detaillierte Beschreibung",
      "priority": "high|medium|low",
      "category": "revenue|operations|products|marketing|inventory|other",
      "actionable": "Konkrete Maßnahmen"
    }
  ]
}`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.7,
      max_tokens: 1500,
      response_format: { type: 'json_object' },
    });

    const content = completion.choices[0]?.message?.content;
    
    if (!content) {
      throw new Error('No response from OpenAI');
    }

    let parsedResponse: any;
    try {
      parsedResponse = JSON.parse(content);
    } catch (parseError) {
      console.error('Failed to parse OpenAI response:', parseError);
      throw new Error('Invalid JSON response from OpenAI');
    }
    
    // Валидация ответа
    if (!parsedResponse || typeof parsedResponse !== 'object') {
      throw new Error('Invalid response format from OpenAI: not an object');
    }

    if (!parsedResponse.recommendations || !Array.isArray(parsedResponse.recommendations)) {
      throw new Error('Invalid response format from OpenAI: recommendations missing or not an array');
    }

    // Валидация структуры каждой рекомендации
    const validRecommendations = parsedResponse.recommendations.filter((rec: any) => {
      return (
        rec &&
        typeof rec === 'object' &&
        typeof rec.title === 'string' &&
        typeof rec.description === 'string' &&
        typeof rec.priority === 'string' &&
        ['high', 'medium', 'low'].includes(rec.priority) &&
        typeof rec.category === 'string' &&
        ['revenue', 'operations', 'products', 'marketing', 'inventory', 'other'].includes(rec.category) &&
        typeof rec.actionable === 'string'
      );
    });

    if (validRecommendations.length === 0) {
      throw new Error('No valid recommendations found in OpenAI response');
    }

    // Возвращаем только валидные рекомендации
    const response = NextResponse.json({ recommendations: validRecommendations });
    return addCorsHeaders(response);

  } catch (error: any) {
    console.error('Error generating AI recommendations:', error);
    
    if (error instanceof OpenAI.APIError) {
      const response = NextResponse.json(
        { 
          error: 'OpenAI API error',
          message: error.message,
          status: error.status,
        },
        { status: error.status || 500 }
      );
      return addCorsHeaders(response);
    }

    const response = NextResponse.json(
      { 
        error: 'Failed to generate recommendations',
        message: error.message || 'Unknown error',
      },
      { status: 500 }
    );
    return addCorsHeaders(response);
  }
}

