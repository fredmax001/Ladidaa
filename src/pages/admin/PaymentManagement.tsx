import { useState, useEffect, useCallback } from 'react';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import { useAuthStore } from '@/store/authStore';
import { API_BASE_URL } from '@/config/api';
import { SUPPORTED_CURRENCIES, formatCurrency } from '@/services/paymentService';
import { toast } from 'sonner';
import {
  CreditCard,
  Globe,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  Webhook,
  CheckCircle2,
  XCircle,
} from 'lucide-react';

interface ProviderStatus {
  id: string;
  name: string;
  methods: string[];
  countries: string[];
  currencies: string[];
  is_configured: boolean;
  is_operational: boolean;
  webhook_verified: boolean;
}

interface FailedTransaction {
  id: string | number;
  transaction_uid?: string;
  payment_method?: string;
  currency?: string;
  gross_amount?: number;
  failure_reason?: string;
  created_at?: string;
}

const DEFAULT_PROVIDERS: ProviderStatus[] = [
  {
    id: 'wechat_pay',
    name: 'WeChat Pay',
    methods: ['WeChat Pay QR', 'WeChat Mini/JSAPI'],
    countries: ['CN'],
    currencies: ['CNY'],
    is_configured: true,
    is_operational: true,
    webhook_verified: true,
  },
  {
    id: 'alipay',
    name: 'Alipay',
    methods: ['Alipay QR', 'Alipay App'],
    countries: ['CN'],
    currencies: ['CNY'],
    is_configured: true,
    is_operational: true,
    webhook_verified: true,
  },
  {
    id: 'unionpay',
    name: 'UnionPay',
    methods: ['UnionPay Card / QR'],
    countries: ['CN', 'GLOBAL'],
    currencies: ['CNY', 'USD'],
    is_configured: false,
    is_operational: false,
    webhook_verified: false,
  },
  {
    id: 'stripe_cards',
    name: 'Visa & Mastercard',
    methods: ['Visa', 'Mastercard'],
    countries: ['GLOBAL'],
    currencies: ['USD', 'EUR', 'GBP'],
    is_configured: false,
    is_operational: false,
    webhook_verified: false,
  },
  {
    id: 'yoopay',
    name: 'Yoopay Gateway',
    methods: ['Yoopay WeChat / Alipay'],
    countries: ['CN'],
    currencies: ['CNY'],
    is_configured: true,
    is_operational: true,
    webhook_verified: true,
  },
];

const PaymentManagement = () => {
  const { session } = useAuthStore();
  const token = session?.access_token || localStorage.getItem('auth-token') || localStorage.getItem('token');

  const [loading, setLoading] = useState(true);
  const [providers, setProviders] = useState<ProviderStatus[]>(DEFAULT_PROVIDERS);
  const [failedTxs, setFailedTxs] = useState<FailedTransaction[]>([]);
  const [webhookLogs, setWebhookLogs] = useState<any[]>([]);

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [provRes, failRes, hookRes] = await Promise.all([
        fetch(`${API_BASE_URL}/admin/payments/providers`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/finance/admin/transactions?payment_status=failed&limit=50`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/admin/payments/webhooks?limit=30`, { headers }).catch(() => null),
      ]);

      if (provRes && provRes.ok) {
        const pd = await provRes.json();
        if (Array.isArray(pd.providers) && pd.providers.length > 0) {
          setProviders(pd.providers);
        }
      }
      if (failRes && failRes.ok) {
        const fd = await failRes.json();
        setFailedTxs(Array.isArray(fd.transactions) ? fd.transactions : []);
      }
      if (hookRes && hookRes.ok) {
        const hd = await hookRes.json();
        setWebhookLogs(Array.isArray(hd.logs) ? hd.logs : []);
      }
    } catch {
      toast.error('Failed to load payment monitoring data');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Payment Management"
        description="Monitor configured payment providers, supported currencies, failed payments, and backend webhook verification status. Provider secrets are stored securely on the backend and never exposed here."
        actions={
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#fffacd] dark:bg-[#0D130D] border border-black/10 dark:border-white/10 text-xs font-semibold text-[#000000] dark:text-white"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        }
      />

      {/* Supported Currencies */}
      <div className="bg-[#fffacd] dark:bg-[#0D130D] border border-black/8 dark:border-white/[0.08] rounded-xl p-5">
        <h3 className="text-sm font-bold text-[#000000] dark:text-white flex items-center gap-2 mb-3">
          <Globe className="w-4 h-4 text-[#b81104]" />
          Supported Multi-Currency Architecture
        </h3>
        <div className="flex flex-wrap gap-2">
          {SUPPORTED_CURRENCIES.map((c) => (
            <span
              key={c.code}
              className="px-3 py-1.5 rounded-lg bg-black/5 dark:bg-white/5 border border-black/8 dark:border-white/10 text-xs font-semibold text-[#000000] dark:text-white"
            >
              {c.symbol} · {c.name}
            </span>
          ))}
        </div>
      </div>

      {/* Payment Providers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {providers.map((p) => (
          <div
            key={p.id}
            className="bg-[#fffacd] dark:bg-[#0D130D] border border-black/8 dark:border-white/[0.08] rounded-xl p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#b81104]" />
                <h4 className="font-bold text-sm text-[#000000] dark:text-white">{p.name}</h4>
              </div>
              {p.is_operational ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-emerald-500/15 text-emerald-400">
                  <CheckCircle2 className="w-3 h-3" /> Operational
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-amber-500/15 text-amber-400">
                  <XCircle className="w-3 h-3" /> Not Configured
                </span>
              )}
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400 space-y-1">
              <p>Methods: <span className="text-[#000000] dark:text-gray-200">{p.methods.join(', ')}</span></p>
              <p>Markets: <span className="text-[#000000] dark:text-gray-200">{p.countries.join(', ')}</span></p>
              <p>Currencies: <span className="text-[#000000] dark:text-gray-200">{p.currencies.join(', ')}</span></p>
            </div>
            <div className="pt-2 border-t border-black/6 dark:border-white/[0.06] flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1 text-gray-500">
                <ShieldCheck className="w-3.5 h-3.5 text-[#b81104]" />
                Webhook Verification
              </span>
              <span className={p.webhook_verified ? 'text-emerald-400 font-semibold' : 'text-gray-500'}>
                {p.webhook_verified ? 'Active' : 'Pending Backend Setup'}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Failed Payments */}
      <div className="bg-[#fffacd] dark:bg-[#0D130D] border border-black/8 dark:border-white/[0.08] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-black/8 dark:border-white/[0.08] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-400" />
          <h3 className="text-sm font-bold text-[#000000] dark:text-white">
            Failed & Unverified Payments ({failedTxs.length})
          </h3>
        </div>
        {failedTxs.length === 0 ? (
          <p className="p-5 text-xs text-gray-500">No failed payment transactions reported.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-gray-500 bg-black/[0.02] dark:bg-white/[0.02]">
                <tr>
                  <th className="px-5 py-3">Transaction</th>
                  <th className="px-5 py-3">Method</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Reason</th>
                  <th className="px-5 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/6 dark:divide-white/[0.06]">
                {failedTxs.map((tx) => (
                  <tr key={tx.id}>
                    <td className="px-5 py-3 font-mono text-xs text-[#000000] dark:text-white">{tx.transaction_uid || `#${tx.id}`}</td>
                    <td className="px-5 py-3 text-gray-400">{tx.payment_method || '—'}</td>
                    <td className="px-5 py-3 font-semibold text-[#000000] dark:text-white">
                      {formatCurrency(tx.gross_amount || 0, tx.currency || 'CNY')}
                    </td>
                    <td className="px-5 py-3 text-red-400 text-xs">{tx.failure_reason || 'Verification failed'}</td>
                    <td className="px-5 py-3 text-xs text-gray-500">
                      {tx.created_at ? new Date(tx.created_at).toLocaleString() : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Webhook Monitoring */}
      <div className="bg-[#fffacd] dark:bg-[#0D130D] border border-black/8 dark:border-white/[0.08] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-black/8 dark:border-white/[0.08] flex items-center gap-2">
          <Webhook className="w-4 h-4 text-[#b81104]" />
          <h3 className="text-sm font-bold text-[#000000] dark:text-white">Provider Webhook Monitoring</h3>
        </div>
        {webhookLogs.length === 0 ? (
          <p className="p-5 text-xs text-gray-500">
            Webhook delivery logs will appear here once backend webhook endpoints receive provider events.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-gray-500 bg-black/[0.02] dark:bg-white/[0.02]">
                <tr>
                  <th className="px-5 py-3">Provider</th>
                  <th className="px-5 py-3">Event</th>
                  <th className="px-5 py-3">Signature</th>
                  <th className="px-5 py-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/6 dark:divide-white/[0.06]">
                {webhookLogs.map((w: any, idx: number) => (
                  <tr key={w.id || idx}>
                    <td className="px-5 py-3 font-semibold text-[#000000] dark:text-white">{w.provider}</td>
                    <td className="px-5 py-3 text-gray-400">{w.event_type}</td>
                    <td className="px-5 py-3 text-emerald-400 text-xs">{w.verified ? 'Verified' : 'Rejected'}</td>
                    <td className="px-5 py-3 text-xs text-gray-500">{w.created_at ? new Date(w.created_at).toLocaleString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default PaymentManagement;
