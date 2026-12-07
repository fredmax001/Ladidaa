import { useState, useEffect, useCallback } from 'react';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import { useAuthStore } from '@/store/authStore';
import { API_BASE_URL } from '@/config/api';
import { formatCurrency } from '@/services/paymentService';
import { toast } from 'sonner';
import {
  Ticket,
  Search,
  Download,
  RefreshCw,
} from 'lucide-react';

interface TransactionItem {
  id: number;
  transaction_uid?: string;
  event_title?: string;
  buyer_email?: string;
  payment_method?: string;
  payment_channel?: string;
  currency?: string;
  gross_amount: number;
  platform_fee_amount: number;
  net_provider_entitlement: number;
  payment_status: string;
  verification_status?: string;
  refund_status?: string;
  created_at?: string;
}

const TicketTransactions = () => {
  const { session } = useAuthStore();
  const token = session?.access_token || localStorage.getItem('auth-token') || localStorage.getItem('token');

  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currency, setCurrency] = useState('CNY');

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const statusParam = statusFilter === 'all' ? '' : `&payment_status=${statusFilter}`;
      const res = await fetch(
        `${API_BASE_URL}/finance/admin/transactions?currency=${currency}&limit=100${statusParam}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.ok) {
        const d = await res.json();
        setTransactions(Array.isArray(d.transactions) ? d.transactions : []);
      }
    } catch {
      toast.error('Failed to load ticket transactions');
    } finally {
      setLoading(false);
    }
  }, [token, currency, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = transactions.filter((t) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (t.transaction_uid || '').toLowerCase().includes(q) ||
      (t.event_title || '').toLowerCase().includes(q) ||
      (t.buyer_email || '').toLowerCase().includes(q)
    );
  });

  const handleExportCsv = () => {
    const rows = [
      ['Ref', 'Event', 'Buyer', 'Method', 'Currency', 'Gross', 'Commission', 'Organizer Proceeds', 'Payment Status', 'Date'],
      ...filtered.map((t) => [
        t.transaction_uid || `#${t.id}`,
        t.event_title || '',
        t.buyer_email || '',
        t.payment_method || t.payment_channel || '',
        t.currency || currency,
        String(t.gross_amount || 0),
        String(t.platform_fee_amount || 0),
        String(t.net_provider_entitlement || 0),
        t.payment_status || '',
        t.created_at || '',
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ladida-transactions-${currency.toLowerCase()}-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    toast.success('Transaction report exported');
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Ticketing & Transactions"
        description="Inspect ticket sales, payment & refund statuses, commission breakdowns, and net organizer proceeds."
        actions={
          <div className="flex items-center gap-2">
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#fffacd] dark:bg-[#0D130D] border border-black/10 dark:border-white/10 text-xs font-semibold text-[#000000] dark:text-white"
            >
              <option value="CNY">CNY (¥)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
            </select>
            <button
              type="button"
              onClick={loadData}
              className="p-2 rounded-xl bg-[#fffacd] dark:bg-[#0D130D] border border-black/10 dark:border-white/10 text-gray-500 dark:text-gray-300"
              aria-label="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#b81104] text-[#fffacd] text-xs font-bold hover:bg-[#960e03]"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
          </div>
        }
      />

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by transaction reference, event, or buyer..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#fffacd] dark:bg-[#0D130D] border border-black/10 dark:border-white/10 text-sm text-[#000000] dark:text-white"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2.5 rounded-xl bg-[#fffacd] dark:bg-[#0D130D] border border-black/10 dark:border-white/10 text-sm text-[#000000] dark:text-white"
        >
          <option value="all">All Statuses</option>
          <option value="completed">Completed / Paid</option>
          <option value="pending">Pending</option>
          <option value="refunded">Refunded</option>
          <option value="failed">Failed</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-[#fffacd] dark:bg-[#0D130D] border border-black/8 dark:border-white/[0.08] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-black/8 dark:border-white/[0.08] flex items-center gap-2">
          <Ticket className="w-4 h-4 text-[#b81104]" />
          <h3 className="text-sm font-bold text-[#000000] dark:text-white">
            Transactions ({filtered.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase text-gray-500 bg-black/[0.02] dark:bg-white/[0.02]">
              <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Gross Ticket</th>
                <th className="px-4 py-3">Commission</th>
                <th className="px-4 py-3">Organizer Proceeds</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/6 dark:divide-white/[0.06]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs text-gray-500">
                    {loading ? 'Loading transactions...' : 'No transactions found.'}
                  </td>
                </tr>
              ) : (
                filtered.map((tx) => (
                  <tr key={tx.id}>
                    <td className="px-4 py-3 font-mono text-xs text-[#000000] dark:text-white">
                      {tx.transaction_uid || `#${tx.id}`}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-400">
                      {tx.payment_method || tx.payment_channel || '—'}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#000000] dark:text-white">
                      {formatCurrency(tx.gross_amount, tx.currency || currency)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#8a8f04] dark:text-[#b81104]">
                      {formatCurrency(tx.platform_fee_amount, tx.currency || currency)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-emerald-400">
                      {formatCurrency(tx.net_provider_entitlement, tx.currency || currency)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full text-[11px] bg-white/10 text-gray-200 capitalize">
                        {tx.refund_status && tx.refund_status !== 'none' ? tx.refund_status : tx.payment_status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      {tx.created_at ? new Date(tx.created_at).toLocaleDateString() : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default TicketTransactions;
