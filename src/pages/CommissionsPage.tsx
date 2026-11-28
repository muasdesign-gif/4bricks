import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/context/ToastContext';
import { PageHeader, LoadingState, EmptyState, KpiCard } from '@/components/ui';
import { Modal } from '@/components/Modal';
import { formatPKR, formatDate, getStatusBadgeClass } from '@/lib/format';
import { Percent, Plus, Calculator } from 'lucide-react';
import type { Commission, CommissionRule, Deal, StaffProfile } from '@/types';

export function CommissionsPage() {
  const { profile } = useAuth();
  const isCeo = profile?.role === 'ceo';
  const { toast } = useToast();
  const [commissions, setCommissions] = useState<(Commission & { recipient?: StaffProfile; deals?: Deal })[]>([]);
  const [rules, setRules] = useState<CommissionRule[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [staffList, setStaffList] = useState<StaffProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showRule, setShowRule] = useState(false);

  const load = useCallback(async () => {
    let query = supabase.from('commissions').select('*');
    if (!isCeo) query = query.eq('recipient_id', profile!.id);
    const { data } = await query.order('created_at', { ascending: false });
    let comms = (data || []) as Commission[];
    const [ruleRes, dealRes, staffRes] = await Promise.all([
      supabase.from('commission_rules').select('*'),
      supabase.from('deals').select('*'),
      supabase.from('staff_profiles').select('*'),
    ]);
    setRules((ruleRes.data || []) as CommissionRule[]);
    setDeals((dealRes.data || []) as Deal[]);
    setStaffList((staffRes.data || []) as StaffProfile[]);
    const dealMap = new Map(((dealRes.data || []) as Deal[]).map((d) => [d.id, d]));
    const staffMap = new Map(((staffRes.data || []) as StaffProfile[]).map((s) => [s.id, s]));
    comms = comms.map((c) => ({ ...c, recipient: staffMap.get(c.recipient_id), deals: dealMap.get(c.deal_id) }));
    setCommissions(comms);
    setLoading(false);
  }, [profile, isCeo]);

  useEffect(() => { load(); }, [load]);

  const totalPayable = commissions.filter((c) => c.status === 'Payable').reduce((s, c) => s + c.calculated_amount, 0);
  const totalPaid = commissions.filter((c) => c.status === 'Paid').reduce((s, c) => s + c.calculated_amount, 0);

  async function handleCreate(data: { deal_id: string; rule_id: string; recipient_id: string; basis_amount: number; split_share: number }) {
    try {
      const rule = rules.find((r) => r.id === data.rule_id);
      if (!rule) { toast('Select a commission rule', 'error'); return; }
      const calculated = rule.calc_type === 'percentage'
        ? Math.round(data.basis_amount * (rule.rate || 0) / 100 * (data.split_share / 100) * 100) / 100
        : Math.round((rule.fixed_amount || 0) * (data.split_share / 100) * 100) / 100;
      const { error } = await supabase.from('commissions').insert({
        deal_id: data.deal_id,
        rule_id: data.rule_id,
        recipient_id: data.recipient_id,
        basis_amount: data.basis_amount,
        rate: rule.rate,
        split_share: data.split_share,
        calculated_amount: calculated,
        approved_by: profile?.id,
      });
      if (error) throw error;
      toast(`Commission calculated: ${formatPKR(calculated)}`, 'success');
      setShowCreate(false);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  async function handleCreateRule(data: { name: string; basis_type: 'sale_value' | 'agency_fee' | 'above_profit'; calc_type: 'percentage' | 'fixed'; rate: number; fixed_amount: number }) {
    const { error } = await supabase.from('commission_rules').insert({
      ...data,
      rate: data.calc_type === 'percentage' ? data.rate : null,
      fixed_amount: data.calc_type === 'fixed' ? data.fixed_amount : null,
    });
    if (error) { toast(error.message, 'error'); return; }
    toast('Commission rule created', 'success');
    setShowRule(false);
    load();
  }

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Commissions"
        subtitle="Deal-based commission calculations"
        actions={isCeo && (
          <div className="flex gap-2">
            <button onClick={() => setShowRule(true)} className="btn-secondary"><Calculator size={18} /> New Rule</button>
            <button onClick={() => setShowCreate(true)} className="btn-gold"><Plus size={18} /> New Commission</button>
          </div>
        )}
      />

      {!isCeo && (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          <KpiCard label="Payable" value={formatPKR(totalPayable)} icon={Percent} accent="warning" />
          <KpiCard label="Paid" value={formatPKR(totalPaid)} icon={Percent} accent="success" />
          <KpiCard label="Total" value={commissions.length} icon={Percent} accent="brand" />
        </div>
      )}

      {isCeo && rules.length > 0 && (
        <div className="card p-4">
          <h3 className="text-sm font-semibold text-brand-700 mb-2">Commission Rules</h3>
          <div className="space-y-2">
            {rules.map((r) => (
              <div key={r.id} className="flex justify-between items-center text-sm py-2 border-b border-brand-50 last:border-0">
                <div>
                  <p className="font-medium text-brand-800">{r.name}</p>
                  <p className="text-xs text-brand-400 capitalize">{r.basis_type.replace(/_/g, ' ')} · {r.calc_type}</p>
                </div>
                <p className="font-medium text-gold-600">{r.calc_type === 'percentage' ? `${r.rate}%` : formatPKR(r.fixed_amount)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {commissions.length === 0 ? (
        <EmptyState icon={Percent} title="No commissions" message="Commissions are calculated from closed-won deals." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[700px]">
              <thead className="bg-brand-50 text-brand-600 text-left">
                <tr>
                  <th className="px-4 py-3 font-semibold">Deal</th>
                  {isCeo && <th className="px-4 py-3 font-semibold">Recipient</th>}
                  <th className="px-4 py-3 font-semibold">Basis</th>
                  <th className="px-4 py-3 font-semibold">Rate</th>
                  <th className="px-4 py-3 font-semibold">Split</th>
                  <th className="px-4 py-3 font-semibold text-right">Amount</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-50">
                {commissions.map((c) => (
                  <tr key={c.id} className="table-row-hover">
                    <td className="px-4 py-3 text-brand-600">{c.deals?.deal_code || c.deal_id.slice(0, 8)}</td>
                    {isCeo && <td className="px-4 py-3 text-brand-600">{c.recipient?.full_name || '-'}</td>}
                    <td className="px-4 py-3 text-brand-600">{formatPKR(c.basis_amount)}</td>
                    <td className="px-4 py-3 text-brand-600">{c.rate ? `${c.rate}%` : 'Fixed'}</td>
                    <td className="px-4 py-3 text-brand-600">{c.split_share}%</td>
                    <td className="px-4 py-3 text-right font-bold text-brand-800">{formatPKR(c.calculated_amount)}</td>
                    <td className="px-4 py-3"><span className={getStatusBadgeClass(c.status)}>{c.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showCreate && <CreateCommissionModal deals={deals} rules={rules} staffList={staffList} onClose={() => setShowCreate(false)} onCreate={handleCreate} />}
      {showRule && <CreateRuleModal onClose={() => setShowRule(false)} onCreate={handleCreateRule} />}
    </div>
  );
}

function CreateCommissionModal({ deals, rules, staffList, onClose, onCreate }: {
  deals: Deal[];
  rules: CommissionRule[];
  staffList: StaffProfile[];
  onClose: () => void;
  onCreate: (data: { deal_id: string; rule_id: string; recipient_id: string; basis_amount: number; split_share: number }) => void;
}) {
  const [form, setForm] = useState({ deal_id: '', rule_id: '', recipient_id: '', basis_amount: '', split_share: '100' });
  const selectedDeal = deals.find((d) => d.id === form.deal_id);
  const selectedRule = rules.find((r) => r.id === form.rule_id);
  const preview = selectedDeal && selectedRule
    ? selectedRule.calc_type === 'percentage'
      ? (parseFloat(form.basis_amount) || 0) * (selectedRule.rate || 0) / 100 * (parseFloat(form.split_share) || 100) / 100
      : (selectedRule.fixed_amount || 0) * (parseFloat(form.split_share) || 100) / 100 / 100
    : 0;

  return (
    <Modal open onClose={onClose} title="New Commission" size="md">
      <form onSubmit={(e) => { e.preventDefault(); onCreate({ ...form, basis_amount: parseFloat(form.basis_amount) || 0, split_share: parseFloat(form.split_share) || 100 }); }} className="space-y-4">
        <div><label className="label">Deal *</label><select className="input" required value={form.deal_id} onChange={(e) => setForm({ ...form, deal_id: e.target.value, basis_amount: deals.find((d) => d.id === e.target.value)?.deal_amount.toString() || '' })}><option value="">Select deal...</option>{deals.map((d) => <option key={d.id} value={d.id}>{d.deal_code} - {d.title} ({formatPKR(d.deal_amount)})</option>)}</select></div>
        <div><label className="label">Commission rule *</label><select className="input" required value={form.rule_id} onChange={(e) => setForm({ ...form, rule_id: e.target.value })}><option value="">Select rule...</option>{rules.map((r) => <option key={r.id} value={r.id}>{r.name} ({r.calc_type === 'percentage' ? `${r.rate}%` : formatPKR(r.fixed_amount)})</option>)}</select></div>
        <div><label className="label">Recipient *</label><select className="input" required value={form.recipient_id} onChange={(e) => setForm({ ...form, recipient_id: e.target.value })}><option value="">Select staff...</option>{staffList.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select></div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label className="label">Basis amount (PKR) *</label><input className="input" type="number" required value={form.basis_amount} onChange={(e) => setForm({ ...form, basis_amount: e.target.value })} /></div>
          <div><label className="label">Split share (%)</label><input className="input" type="number" value={form.split_share} onChange={(e) => setForm({ ...form, split_share: e.target.value })} /></div>
        </div>
        {preview > 0 && <div className="bg-gold-50 rounded-lg p-3 text-sm"><strong>Calculated commission:</strong> <span className="text-gold-700 font-bold">{formatPKR(preview)}</span></div>}
        <div className="flex gap-3 justify-end"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" className="btn-primary">Create Commission</button></div>
      </form>
    </Modal>
  );
}

function CreateRuleModal({ onClose, onCreate }: { onClose: () => void; onCreate: (data: { name: string; basis_type: 'sale_value' | 'agency_fee' | 'above_profit'; calc_type: 'percentage' | 'fixed'; rate: number; fixed_amount: number }) => void }) {
  const [form, setForm] = useState({ name: '', basis_type: 'sale_value' as 'sale_value' | 'agency_fee' | 'above_profit', calc_type: 'percentage' as 'percentage' | 'fixed', rate: '', fixed_amount: '' });
  return (
    <Modal open onClose={onClose} title="New Commission Rule" size="md">
      <form onSubmit={(e) => { e.preventDefault(); onCreate({ ...form, rate: parseFloat(form.rate) || 0, fixed_amount: parseFloat(form.fixed_amount) || 0 }); }} className="space-y-4">
        <div><label className="label">Rule name *</label><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
        <div><label className="label">Basis type *</label><select className="input" value={form.basis_type} onChange={(e) => setForm({ ...form, basis_type: e.target.value as 'sale_value' | 'agency_fee' | 'above_profit' })}><option value="sale_value">Sale Value</option><option value="agency_fee">Agency Fee</option><option value="above_profit">Above Profit</option></select></div>
        <div><label className="label">Calculation type *</label><select className="input" value={form.calc_type} onChange={(e) => setForm({ ...form, calc_type: e.target.value as 'percentage' | 'fixed' })}><option value="percentage">Percentage</option><option value="fixed">Fixed Amount</option></select></div>
        {form.calc_type === 'percentage' ? <div><label className="label">Rate (%) *</label><input className="input" type="number" step="0.01" required value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} placeholder="e.g. 8 for 8%" /></div> : <div><label className="label">Fixed amount (PKR) *</label><input className="input" type="number" required value={form.fixed_amount} onChange={(e) => setForm({ ...form, fixed_amount: e.target.value })} /></div>}
        <div className="flex gap-3 justify-end"><button type="button" onClick={onClose} className="btn-secondary">Cancel</button><button type="submit" className="btn-primary">Create Rule</button></div>
      </form>
    </Modal>
  );
}
