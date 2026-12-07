import { useState, useEffect, useCallback } from 'react';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import { useAuthStore } from '@/store/authStore';
import { API_BASE_URL } from '@/config/api';
import { formatCurrency } from '@/services/paymentService';
import { toast } from 'sonner';
import {
  Wallet,
  Download,
  RefreshCw,
  CheckCircle2,
  Clock,
} from 'lucide-react';

interface OrganizerSettlementRow {
  organizer_id: number;
  organizer_name: string;
  currency: string;
  total_ticket_sales: number;
  commission_deductions: number;
  refund_deductions: number;
  processing_fees: number;
  net_proceeds: number;
  pending_settlement: number;
  completed_settlement: number;
  settlement_reference?: string;
}

const OrganizerSettlements = () => {
  const { session } = useAuthStore();
  const token = session?.access_token || localStorage.getItem('auth-token') || localStorage.getItem('token');

  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<OrganizerSettlementRow[]>([]);
  const [currency, setCurrency] = useState('CNY');
  const [summaryTotals, setSummaryTotals] = useState({
    pending: 0,
    completed: 0,
    liability: 0,
  });

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [settleRes, ovRes] = await Promise.all([
        fetch(`${API_BASE_URL}/admin/settlements?currency=${currency}`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/finance/admin/overview?days=all&currency=${currency}`, { headers }).catch(() => null),
      ]);

      if (settleRes && settleRes.ok) {
        const sd = await settleRes.json();
        setRows(Array.isArray(sd.settlements) ? sd.settlements : Array.isArray(sd) ? sd : []);
      }

      if (ovRes && ovRes.ok) {
        const od = await ovRes.json();
        setSummaryTotals({
          pending: Number(od.pending_payout_requests_amount || 0),
          completed: Number(od.completed_payouts || 0),
          liability: Number(od.outstanding_payout_liabilities || 0),
        });
      }
    } catch {
      toast.error('Failed to load organizer settlements');
    } finally {
      setLoading(false);
    }
  }, [token, currency]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleExportCsv = () => {
    const csvRows = [
      ['Organizer', 'Currency', 'Gross Sales', 'Commission', 'Refunds', 'Processing Fees', 'Net Proceeds', 'Pending', 'Completed', 'Reference'],
      ...rows.map((r) => [
        r.organizer_name,
        r.currency || currency,
        String(r.total_ticket_sales),
        String(r.commission_deductions),
        String(r.refund_deductions),
        String(r.processing_fees),
        String(r.net_proceeds),
        String(r.pending_settlement),
        String(r.completed_settlement),
        r.settlement_reference || '',
      ]),
    ];
    const csv = csvRows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ladida-settlements-${currency.toLowerCase()}-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    toast.success('Organizer settlements exported');
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Organizer Settlements"
        description="Track organizer ticket sales, commission deductions, refunds, processing fees, net proceeds, and settlement references."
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

      {/* Settlement Totals */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#fffacd] dark:bg-[#0D130D] border border-black/8 dark:border-white/[0.08] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-gray-400">
            <span>Organizer Payable Balances</span>
            <Wallet className="w-4 h-4 text-[#b81104]" />
          </div>
          <p className="text-2xl font-black text-[#000000] dark:text-white mt-1.5">
            {formatCurrency(summaryTotals.liability, currency)}
          </p>
        </div>
        <div className="bg-[#fffacd] dark:bg-[#0D130D] border border-black/8 dark:border-white/[0.08] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-amber-400">
            <span>Pending Settlements</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-black text-[#000000] dark:text-white mt-1.5">
            {formatCurrency(summaryTotals.pending, currency)}
          </p>
        </div>
        <div className="bg-[#fffacd] dark:bg-[#0D130D] border border-black/8 dark:border-white/[0.08] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-emerald-400">
            <span>Completed Settlements</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-black text-[#000000] dark:text-white mt-1.5">
            {formatCurrency(summaryTotals.completed, currency)}
          </p>
        </div>
      </div>

      {/* Settlements Table */}
      <div className="bg-[#fffacd] dark:bg-[#0D130D] border border-black/8 dark:border-white/[0.08] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase text-gray-500 bg-black/[0.02] dark:bg-white/[0.02]">
              <tr>
                <th className="px-4 py-3">Organizer</th>
                <th className="px-4 py-3">Gross Sales</th>
                <th className="px-4 py-3">Commission</th>
                <th className="px-4 py-3">Refunds</th>
                <th className="px-4 py-3">Proc. Fees</th>
                <th className="px-4 py-3">Net Proceeds</th>
                <th className="px-4 py-3">Pending</th>
                <th className="px-4 py-3">Completed</th>
                <th className="px-4 py-3">Reference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/6 dark:divide-white/[0.06]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-xs text-gray-500">
                    {loading
                      ? 'Loading organizer settlements...'
                      : 'Per-organizer settlement rows will appear once /admin/settlements data is available. Use Withdrawals and Financial Control for live payout requests.'}
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.organizer_id}>
                    <td className="px-4 py-3 font-semibold text-[#000000] dark:text-white">{r.organizer_name}</td>
                    <td className="px-4 py-3">{formatCurrency(r.total_ticket_sales, r.currency || currency)}</td>
                    <td className="px-4 py-3 text-[#b81104]">{formatCurrency(r.commission_deductions, r.currency || currency)}</td>
                    <td className="px-4 py-3 text-red-400">{formatCurrency(r.refund_deductions, r.currency || currency)}</td>
                    <td className="px-4 py-3 text-gray-400">{formatCurrency(r.processing_fees, r.currency || currency)}</td>
                    <td className="px-4 py-3 font-bold text-emerald-400">{formatCurrency(r.net_proceeds, r.currency || currency)}</td>
                    <td className="px-4 py-3 text-amber-400">{formatCurrency(r.pending_settlement, r.currency || currency)}</td>
                    <td className="px-4 py-3 text-emerald-400">{formatCurrency(r.completed_settlement, r.currency || currency)}</td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-400">{r.settlement_reference || '—'}</td>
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

export default OrganizerSettlements;
