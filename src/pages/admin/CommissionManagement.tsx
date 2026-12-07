import { useState, useEffect, useCallback } from 'react';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import { useAuthStore } from '@/store/authStore';
import { API_BASE_URL } from '@/config/api';
import { formatCurrency } from '@/services/paymentService';
import { toast } from 'sonner';
import {
  Percent,
  Save,
  Plus,
  History,
  Download,
  Loader2,
  ShieldCheck,
  Globe,
  Calendar,
  RefreshCw,
} from 'lucide-react';

interface CommissionRule {
  id?: string | number;
  scope_type: 'default' | 'market' | 'currency' | 'event' | 'organizer';
  scope_value: string;
  rate_percent: number;
  is_active: boolean;
  updated_at?: string;
}

interface CommissionAuditLog {
  id: string | number;
  admin_email?: string;
  admin_name?: string;
  scope_type: string;
  scope_value: string;
  previous_rate_percent: number;
  new_rate_percent: number;
  reason?: string;
  created_at: string;
}

const CommissionManagement = () => {
  const { session } = useAuthStore();
  const token = session?.access_token || localStorage.getItem('auth-token') || localStorage.getItem('token');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [defaultRate, setDefaultRate] = useState<number>(4);
  const [rules, setRules] = useState<CommissionRule[]>([]);
  const [auditLogs, setAuditLogs] = useState<CommissionAuditLog[]>([]);
  const [grossVolume, setGrossVolume] = useState<number>(0);
  const [commissionRevenue, setCommissionRevenue] = useState<number>(0);
  const [currency, setCurrency] = useState<string>('CNY');

  const [newRule, setNewRule] = useState<{
    scope_type: CommissionRule['scope_type'];
    scope_value: string;
    rate_percent: number;
    reason: string;
  }>({
    scope_type: 'market',
    scope_value: '',
    rate_percent: 4,
    reason: '',
  });

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [commRes, legacyRes, auditRes, finRes] = await Promise.all([
        fetch(`${API_BASE_URL}/admin/commissions`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/admin/settings/commissions`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/admin/commissions/audit-logs`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/finance/admin/overview?days=all&currency=${currency}`, { headers }).catch(() => null),
      ]);

      const loadedRules: CommissionRule[] = [];

      if (commRes && commRes.ok) {
        const d = await commRes.json();
        if (typeof d.default_rate_percent === 'number') setDefaultRate(d.default_rate_percent);
        if (Array.isArray(d.rules)) loadedRules.push(...d.rules);
      } else if (legacyRes && legacyRes.ok) {
        const d = await legacyRes.json();
        if (typeof d.default_rate === 'number') {
          setDefaultRate(Number((d.default_rate * 100).toFixed(2)));
        }
        const ratesObj = d.rates || {};
        Object.entries(ratesObj).forEach(([city, rate]) => {
          loadedRules.push({
            scope_type: 'market',
            scope_value: city,
            rate_percent: Number(((rate as number) * 100).toFixed(2)),
            is_active: true,
          });
        });
      }

      setRules(loadedRules);

      if (auditRes && auditRes.ok) {
        const ad = await auditRes.json();
        setAuditLogs(Array.isArray(ad.logs) ? ad.logs : Array.isArray(ad) ? ad : []);
      }

      if (finRes && finRes.ok) {
        const fd = await finRes.json();
        setGrossVolume(Number(fd.platform_payment_volume || 0));
        setCommissionRevenue(Number(fd.transaction_fee_revenue || 0));
      }
    } catch {
      toast.error('Failed to load commission configuration');
    } finally {
      setLoading(false);
    }
  }, [token, currency]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveDefaultRate = async () => {
    if (!token) return;
    setSaving(true);
    try {
      const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
      const marketRatesObj: Record<string, number> = {};
      rules
        .filter((r) => r.scope_type === 'market' && r.is_active)
        .forEach((r) => {
          marketRatesObj[r.scope_value] = r.rate_percent / 100;
        });

      const res = await fetch(`${API_BASE_URL}/admin/settings/commissions`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          default_rate: defaultRate / 100,
          rates: marketRatesObj,
        }),
      });

      if (res.ok) {
        toast.success('Default commission rate updated (applies to future transactions only)');
        loadData();
      } else {
        toast.error('Failed to save default commission rate');
      }
    } catch {
      toast.error('Error saving commission rate');
    } finally {
      setSaving(false);
    }
  };

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRule.scope_value.trim()) {
      toast.error('Please enter a market, currency, event ID, or organizer ID');
      return;
    }
    setSaving(true);
    try {
      const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
      const res = await fetch(`${API_BASE_URL}/admin/commissions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          scope_type: newRule.scope_type,
          scope_value: newRule.scope_value.trim(),
          rate_percent: newRule.rate_percent,
          reason: newRule.reason.trim() || undefined,
        }),
      });

      if (res.ok) {
        toast.success('Commission rule saved and logged');
        setNewRule({ scope_type: 'market', scope_value: '', rate_percent: 4, reason: '' });
        loadData();
      } else {
        // Fallback: save market rule via legacy endpoint if /admin/commissions isn't deployed yet
        if (newRule.scope_type === 'market') {
          const updated = [
            ...rules.filter((r) => !(r.scope_type === 'market' && r.scope_value === newRule.scope_value.trim())),
            {
              scope_type: 'market' as const,
              scope_value: newRule.scope_value.trim(),
              rate_percent: newRule.rate_percent,
              is_active: true,
            },
          ];
          const marketRatesObj: Record<string, number> = {};
          updated
            .filter((r) => r.scope_type === 'market')
            .forEach((r) => {
              marketRatesObj[r.scope_value] = r.rate_percent / 100;
            });
          const legRes = await fetch(`${API_BASE_URL}/admin/settings/commissions`, {
            method: 'PUT',
            headers,
            body: JSON.stringify({ default_rate: defaultRate / 100, rates: marketRatesObj }),
          });
          if (legRes.ok) {
            toast.success('Market commission rule updated');
            setNewRule({ scope_type: 'market', scope_value: '', rate_percent: 4, reason: '' });
            loadData();
            return;
          }
        }
        toast.error('Failed to add commission rule');
      }
    } catch {
      toast.error('Failed to add commission rule');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    const rows = [
      ['Scope Type', 'Scope Value', 'Rate (%)', 'Status', 'Updated At'],
      ['default', 'ALL', String(defaultRate), 'active', new Date().toISOString()],
      ...rules.map((r) => [r.scope_type, r.scope_value, String(r.rate_percent), r.is_active ? 'active' : 'inactive', r.updated_at || '']),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ladida-commissions-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    toast.success('Commission report exported');
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Commission Management"
        description="Configure ticket commission rates by default, market, currency, event, or organizer. Changes apply to future transactions only."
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

      {/* Revenue vs Gross Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#fffacd] dark:bg-[#0D130D] border border-black/8 dark:border-white/[0.08] rounded-xl p-5">
          <p className="text-xs text-gray-500 dark:text-gray-400">Gross Ticket Value ({currency})</p>
          <p className="text-2xl font-black text-[#000000] dark:text-white mt-1.5">{formatCurrency(grossVolume, currency)}</p>
          <p className="text-xs text-gray-500 mt-1">Total ticket sales processed</p>
        </div>
        <div className="bg-[#fffacd] dark:bg-[#0D130D] border border-[#b81104]/35 rounded-xl p-5">
          <p className="text-xs text-[#8a8f04] dark:text-[#b81104] font-semibold">LADIDA Commission Revenue</p>
          <p className="text-2xl font-black text-[#8a8f04] dark:text-[#b81104] mt-1.5">{formatCurrency(commissionRevenue, currency)}</p>
          <p className="text-xs text-gray-500 mt-1">Net platform commission earned</p>
        </div>
        <div className="bg-[#fffacd] dark:bg-[#0D130D] border border-black/8 dark:border-white/[0.08] rounded-xl p-5">
          <p className="text-xs text-gray-500 dark:text-gray-400">Default Ticket Commission</p>
          <div className="flex items-center gap-2 mt-1.5">
            <input
              type="number"
              min={0}
              max={50}
              step={0.1}
              value={defaultRate}
              onChange={(e) => setDefaultRate(Number(e.target.value))}
              className="w-24 px-3 py-1.5 rounded-lg bg-neutral-100 dark:bg-white/5 border border-black/10 dark:border-white/10 text-lg font-bold text-[#000000] dark:text-white"
            />
            <span className="text-lg font-bold text-gray-400">%</span>
            <button
              type="button"
              onClick={handleSaveDefaultRate}
              disabled={saving}
              className="ml-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#b81104] text-[#fffacd] text-xs font-bold hover:bg-[#960e03] disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save
            </button>
          </div>
          <p className="text-[11px] text-gray-500 mt-1.5 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            Non-retroactive: completed orders keep original rate
          </p>
        </div>
      </div>

      {/* Add Override Rule */}
      <form
        onSubmit={handleAddRule}
        className="bg-[#fffacd] dark:bg-[#0D130D] border border-black/8 dark:border-white/[0.08] rounded-xl p-5 space-y-4"
      >
        <h3 className="text-sm font-bold text-[#000000] dark:text-white flex items-center gap-2">
          <Plus className="w-4 h-4 text-[#b81104]" />
          Add Market, Currency, Event, or Organizer Override
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select
            value={newRule.scope_type}
            onChange={(e) => setNewRule({ ...newRule, scope_type: e.target.value as CommissionRule['scope_type'] })}
            className="px-3 py-2 rounded-lg bg-neutral-100 dark:bg-white/5 border border-black/10 dark:border-white/10 text-sm text-[#000000] dark:text-white"
          >
            <option value="market">Market / City</option>
            <option value="currency">Currency</option>
            <option value="event">Event ID</option>
            <option value="organizer">Organizer ID</option>
          </select>
          <input
            type="text"
            value={newRule.scope_value}
            onChange={(e) => setNewRule({ ...newRule, scope_value: e.target.value })}
            placeholder="e.g. Shanghai, USD, or ID"
            className="px-3 py-2 rounded-lg bg-neutral-100 dark:bg-white/5 border border-black/10 dark:border-white/10 text-sm text-[#000000] dark:text-white"
          />
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              max={50}
              step={0.1}
              value={newRule.rate_percent}
              onChange={(e) => setNewRule({ ...newRule, rate_percent: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg bg-neutral-100 dark:bg-white/5 border border-black/10 dark:border-white/10 text-sm text-[#000000] dark:text-white"
            />
            <span className="text-sm font-bold text-gray-400">%</span>
          </div>
          <input
            type="text"
            value={newRule.reason}
            onChange={(e) => setNewRule({ ...newRule, reason: e.target.value })}
            placeholder="Reason for audit log"
            className="px-3 py-2 rounded-lg bg-neutral-100 dark:bg-white/5 border border-black/10 dark:border-white/10 text-sm text-[#000000] dark:text-white"
          />
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-[#b81104] text-[#fffacd] text-sm font-bold hover:bg-[#960e03] disabled:opacity-50"
          >
            Add Rule
          </button>
        </div>
      </form>

      {/* Active Rules Table */}
      <div className="bg-[#fffacd] dark:bg-[#0D130D] border border-black/8 dark:border-white/[0.08] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-black/8 dark:border-white/[0.08] flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#000000] dark:text-white flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#b81104]" />
            Configured Commission Rules ({rules.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase text-gray-500 bg-black/[0.02] dark:bg-white/[0.02]">
              <tr>
                <th className="px-5 py-3">Scope</th>
                <th className="px-5 py-3">Target</th>
                <th className="px-5 py-3">Rate</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/6 dark:divide-white/[0.06]">
              <tr className="bg-[#b81104]/5">
                <td className="px-5 py-3 font-semibold text-[#8a8f04] dark:text-[#b81104]">default</td>
                <td className="px-5 py-3 text-[#000000] dark:text-white">Global Platform Default</td>
                <td className="px-5 py-3 font-bold text-[#000000] dark:text-white">{defaultRate}%</td>
                <td className="px-5 py-3">
                  <span className="px-2 py-0.5 rounded-full text-xs bg-emerald-500/15 text-emerald-400">Active</span>
                </td>
              </tr>
              {rules.map((r, i) => (
                <tr key={`${r.scope_type}-${r.scope_value}-${i}`}>
                  <td className="px-5 py-3 capitalize text-gray-500 dark:text-gray-400">{r.scope_type}</td>
                  <td className="px-5 py-3 font-medium text-[#000000] dark:text-white">{r.scope_value}</td>
                  <td className="px-5 py-3 font-bold text-[#000000] dark:text-white">{r.rate_percent}%</td>
                  <td className="px-5 py-3">
                    <span className="px-2 py-0.5 rounded-full text-xs bg-emerald-500/15 text-emerald-400">
                      {r.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Log */}
      <div className="bg-[#fffacd] dark:bg-[#0D130D] border border-black/8 dark:border-white/[0.08] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-black/8 dark:border-white/[0.08] flex items-center gap-2">
          <History className="w-4 h-4 text-[#b81104]" />
          <h3 className="text-sm font-bold text-[#000000] dark:text-white">Commission Change Audit Log</h3>
        </div>
        {auditLogs.length === 0 ? (
          <p className="p-5 text-xs text-gray-500">No historical commission rate changes recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-gray-500 bg-black/[0.02] dark:bg-white/[0.02]">
                <tr>
                  <th className="px-5 py-3">Administrator</th>
                  <th className="px-5 py-3">Scope</th>
                  <th className="px-5 py-3">Previous</th>
                  <th className="px-5 py-3">New</th>
                  <th className="px-5 py-3">Reason</th>
                  <th className="px-5 py-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/6 dark:divide-white/[0.06]">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-5 py-3 text-[#000000] dark:text-white">{log.admin_name || log.admin_email || 'Admin'}</td>
                    <td className="px-5 py-3 text-gray-400">{log.scope_type}: {log.scope_value}</td>
                    <td className="px-5 py-3 text-gray-400">{log.previous_rate_percent}%</td>
                    <td className="px-5 py-3 font-bold text-[#b81104]">{log.new_rate_percent}%</td>
                    <td className="px-5 py-3 text-gray-400">{log.reason || '—'}</td>
                    <td className="px-5 py-3 text-xs text-gray-500">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </td>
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

export default CommissionManagement;
