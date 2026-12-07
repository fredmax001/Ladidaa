import { API_BASE_URL } from '@/config/api';

export type PaymentMethodId =
  | 'wechat_pay'
  | 'alipay'
  | 'unionpay'
  | 'visa'
  | 'mastercard'
  | 'yoopay'
  | 'direct_qr';

export interface PaymentMethodOption {
  id: PaymentMethodId;
  label: string;
  provider: string;
  currencies: string[];
  countries: string[];
  is_configured: boolean;
  is_operational: boolean;
  requires_redirect?: boolean;
  requires_manual_proof?: boolean;
}

export interface CurrencyOption {
  code: string;
  symbol: string;
  name: string;
}

export const SUPPORTED_CURRENCIES: CurrencyOption[] = [
  { code: 'CNY', symbol: '¥', name: 'Chinese Yuan (CNY)' },
  { code: 'USD', symbol: '$', name: 'US Dollar (USD)' },
  { code: 'EUR', symbol: '€', name: 'Euro (EUR)' },
  { code: 'GBP', symbol: '£', name: 'British Pound (GBP)' },
  { code: 'SLE', symbol: 'Le', name: 'Sierra Leonean Leone (SLE)' },
];

export function formatCurrency(amount: number, currency = 'CNY'): string {
  const cur = currency.toUpperCase();
  const matched = SUPPORTED_CURRENCIES.find((c) => c.code === cur);
  const sym = matched ? matched.symbol : `${cur} `;
  return `${sym}${Number(amount || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function generateIdempotencyKey(prefix = 'ladida_pay'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
}

/**
 * Queries backend for payment methods that are actually configured, approved,
 * and operational for the given country and currency.
 * If the dedicated /payments/methods endpoint is not yet deployed, falls back
 * strictly to verified event-level QR / Yoopay configuration (never simulates).
 */
export async function fetchAvailablePaymentMethods(params: {
  country?: string;
  currency?: string;
  hasEventWechatQr?: boolean;
  hasEventAlipayQr?: boolean;
  hasYoopay?: boolean;
}): Promise<PaymentMethodOption[]> {
  const query = new URLSearchParams();
  if (params.country) query.set('country', params.country);
  if (params.currency) query.set('currency', params.currency);

  try {
    const res = await fetch(`${API_BASE_URL}/payments/methods?${query.toString()}`);
    if (res.ok) {
      const data = await res.json();
      const list = Array.isArray(data?.methods) ? data.methods : Array.isArray(data) ? data : [];
      const operational = list.filter(
        (m: PaymentMethodOption) => m.is_configured && m.is_operational
      );
      if (operational.length > 0) return operational;
    }
  } catch {
    // Fallback to event-configured channels only
  }

  const fallback: PaymentMethodOption[] = [];
  if (params.hasEventWechatQr) {
    fallback.push({
      id: 'wechat_pay',
      label: 'WeChat Pay',
      provider: 'wechat_qr',
      currencies: ['CNY'],
      countries: ['CN'],
      is_configured: true,
      is_operational: true,
      requires_manual_proof: true,
    });
  }
  if (params.hasEventAlipayQr) {
    fallback.push({
      id: 'alipay',
      label: 'Alipay',
      provider: 'alipay_qr',
      currencies: ['CNY'],
      countries: ['CN'],
      is_configured: true,
      is_operational: true,
      requires_manual_proof: true,
    });
  }
  if (params.hasYoopay) {
    fallback.push({
      id: 'yoopay',
      label: 'Yoopay Gateway',
      provider: 'yoopay',
      currencies: ['CNY', 'USD'],
      countries: ['CN', 'GLOBAL'],
      is_configured: true,
      is_operational: true,
      requires_redirect: true,
    });
  }

  return fallback;
}
