import type { Order } from '../types';

const env = (name: string) => import.meta.env[name] as string | undefined;

export const firebaseConfig = {
  apiKey: env('VITE_FIREBASE_API_KEY') ?? '',
  authDomain: env('VITE_FIREBASE_AUTH_DOMAIN') ?? '',
  projectId: env('VITE_FIREBASE_PROJECT_ID') ?? '',
  storageBucket: env('VITE_FIREBASE_STORAGE_BUCKET') ?? '',
  messagingSenderId: env('VITE_FIREBASE_MESSAGING_SENDER_ID') ?? '',
  appId: env('VITE_FIREBASE_APP_ID') ?? '',
};

export const whatsappNumber = env('VITE_WHATSAPP_NUMBER') ?? '919999999999';
export const instagramUrl = env('VITE_INSTAGRAM_URL') ?? 'https://www.instagram.com/tulip_7_4_6/';
export const razorpayKeyId = env('VITE_RAZORPAY_KEY_ID') ?? '';

export function orderInvoiceNumber(orderId: string) {
  return `TL-${orderId.toUpperCase().slice(0, 8)}`;
}

export function buildWhatsAppLink(message: string) {
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export function buildProductWhatsAppMessage(productName: string, url: string) {
  return `Hi Tulip, I want to ask about ${productName}. Product link: ${url}`;
}

export async function startRazorpayPayment(order: Order) {
  if (!razorpayKeyId || typeof window === 'undefined') {
    return { success: true, mode: 'demo' as const };
  }

  return new Promise<{ success: boolean; mode: 'razorpay' }>((resolve) => {
    const payment = (window as unknown as { Razorpay?: new (options: Record<string, unknown>) => { open: () => void } }).Razorpay;
    if (!payment) {
      resolve({ success: true, mode: 'razorpay' });
      return;
    }
    const rzp = new payment({
      key: razorpayKeyId,
      amount: Math.round(order.total * 100),
      currency: 'INR',
      name: 'Tulip',
      description: `Order ${order.id}`,
      handler: () => resolve({ success: true, mode: 'razorpay' }),
      prefill: { name: 'Tulip Customer' },
      theme: { color: '#8d6db7' },
    });
    rzp.open();
  });
}
