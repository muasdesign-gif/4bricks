import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/context/ToastContext';
import { PageHeader, LoadingState, EmptyState, KpiCard } from '@/components/ui';
import { Modal } from '@/components/Modal';
import { formatPKR, formatDate, getStatusBadgeClass } from '@/lib/format';
import { Banknote, Plus, TrendingUp, TrendingDown, AlertCircle } from 'lucide-react';
import type { Payment, FinanceEntry, Deal, PayrollItem, Commission } from '@/types';

const METHODS = ['Cash', 'Bank Transfer', 'Cheque', 'Online', 'Other'];

export function PaymentsPage() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [financeEntries, setFinanceEntries] = useState<FinanceEntry[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);

  const load = useCallback(async () => {
    const { data } = await supabase.from('payments').select('*').order('payment_date', { ascending: false });
    setPayments((data || []) as Payment[]);
    const [finRes, dealRes] = await Promise.all([
      supabase.from('finance_entries').select('id, txn_code, type, amount').eq('status', 'Posted'),
      supabase.from('deals').select('id, deal_code, title'),
    ]);
    setFinanceEntries((finRes.data || []) as FinanceEntry[]);
    setDeals((dealRes.data || []) as Deal[]);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const received = payments.filter((p) => p.direction === 'Received').reduce((s, p) => s + p.amount, 0);
  const paid = payments.filter((p) => p.direction === 'Paid').reduce((s, p) => s + p.amount, 0);
  const outstanding = payments.filter((p) => p.status === 'Pending').reduce((s, p) => s + p.amount, 0);

  async function handleSave(data: { payment_date: string; direction: 'Received' | 'Paid'; party: string; method: string; reference: string; amount: number; related_txn: string | null; related_deal: string | null; notes: string }) {
    try {
      const { data: codeData } = await supabase.rpc('generate_payment_code');
      const isStandalone = !data.related_txn;
      const { data: payment, error } = await supabase.from('payments').insert({
        ...data,
        payment_code: codeData || `PAY-${Date.now()}`,
        amount: Math.abs(data.amount),
        status: 'Completed',
        created_by: profile?.id,
      }).select().maybeSingle();
      if (error) throw error;

      if (isStandalone && payment) {
        const { data: txnCode } = await supabase.rpc('generate_txn_code', { prefix: data.direction === 'Received' ? 'INC' : 'EXP' });
        await supabase.from('finance_entries').insert({
          txn_code: txnCode || `TXN-${Date.now()}`,
          txn_date: data.payment_date,
          type: data.direction === 'Received' ? 'Income' : 'Expense',
          category: 'Payment',
          amount: Math.abs(data.amount),
          description: `Payment ${payment.payment_code} - ${data.party || ''}`,
          reference: payment.payment_code,
          status: 'Posted',
          created_by: profile?.id,
        });
        toast('Payment recorded with linked ledger entry', 'success');
      } else {
        toast('Payment recorded (linked to existing ledger entry - no double count)', 'success');
      }
      setShowForm(false);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader title="Payments" subtitle="Payments received and paid" actions={<button onClick={() => setShowForm(true)} className="btn-gold"><Plus size={18} /> New Payment</button>} />

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <KpiCard label="Received" value={formatPKR(received)} icon={TrendingUp} accent="success" />
        <KpiCard label="Paid" value={formatPKR(paid)} icon={TrendingDown} accent="error" />
        <KpiCard label="Outstanding" value={formatPKR(outstanding)} icon={AlertCircle} accent="warning" />
      </div>

      {payments.length === 0 ? (
        <EmptyState icon={Banknote} title="No payments" message="Record payments received or paid by the company." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[700px]">
              <thead className="bg-brand-50 text-brand-600 text-left">
                <tr>
                  <th className="px-4 py-3 font-semibold">Code</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Direction</th>
                  <th className="px-4 py-3 font-semibold">Party</th>
                  <th className="px-4 py-3 font-semibold">Method</th>
                  <th className="px-4 py-3 font-semibold text-right">Amount</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Linked</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-50">
                {payments.map((p) => (
                  <tr key={p.id} className="table-row-hover">
                    <td className="px-4 py-3 font-mono text-xs text-brand-500">{p.payment_code}</td>
                    <td className="px-4 py-3 text-brand-600">{formatDate(p.payment_date)}</td>
                    <td className="px-4 py-3"><span className={p.direction === 'Received' ? 'badge-success badge' : 'badge-error badge'}>{p.direction}</span></td>
                    <td className="px-4 py-3 text-brand-600">{p.party || '-'}</td>
                    <td className="px-4 py-3 text-brand-600">{p.method || '-'}</td>
                    <td className="px-4 py-3 text-right font-medium text-brand-800">{formatPKR(p.amount)}</td>
                    <td className="px-4 py-3"><span className={getStatusBadgeClass(p.status)}>{p.status}</span></td>
                    <td className="px-4 py-3 text-xs text-brand-400">{p.related_txn ? 'Ledger' : p.related_deal ? 'Deal' : 'Standalone'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showForm && <PaymentFormModal entries={financeEntries} deals={deals} onClose={() => setShowForm(false)} onSave={handleSave} />}
    </div>
  );
}

function PaymentFormModal({ entries, deals, onClose, onSave }: {
  entries: FinanceEntry[];
  deals: Deal[];
  onClose: () => void;
  onSave: (data: { payment_date: string; direction: 'Received' | 'Paid'; party: string; method: string; reference: string; amount: number; related_txn: string | null; related_deal: string | null; notes: string }) => void;
}) {
  const [form, setForm] = useState({
    payment_date: new Date().toISOString().slice(0, 10),
    direction: 'Received' as 'Received' | 'Paid',
    party: '',
    method: 'Cash',
    reference: '',
    amount: '',
    related_txn: '',
    related_deal: '',
    notes: '',
  });
  return (
    <Modal open onClose={onClose} title="New Payment" size="md">
      <form onSubmit={(e) => { e.preventDefault(); onSave({ ...form, amount: parseFloat(form.amount) || 0, related_txn: form.related_txn || null, related_deal: form.related_deal || null }); }} className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label className="label">Date *</label><input className="input" type="date" required value={form.payment_date} onChange={(e) => setForm({ ...form, payment_date: e.target.value })} /></div>
          <div><label className="label">Direction *</label><select className="input" value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value as 'Received' | 'Paid' })}><option value="Received">Received</option><option value="Paid">Paid</option></select></div>
          <div><label className="label">Party</label><input className="input" value={form.party} onChange={(e) => setForm({ ...form, party: e.target.value })} /></div>
          <div><label className="label">Method</label><select className="input" value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>{METHODS.map((m) => <option key={m} value={m}>{m}</option>)}</select></div>
          <div><label className="label">Amount (PKR) *</label><input className="input" type="number" required min="0.01" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
          <div><label className="label">Reference</label><input className="input" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} /></div>
          <div>
            <label className="label">Link to ledger entry (optional)</label>
            <select className="input" value={form.related_txn} onChange={(e) => setForm({ ...form, related_txn: e.target.value })}>
              <option value="">None (standalone - creates ledger entry)</option>
              {entries.map((en) => <option key={en.id} value={en.id}>{en.txn_code} - {en.type} - {formatPKR(en.amount)}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Link to deal (optional)</label>
            <select className="input" value={form.related_deal} onChange={(e) => setForm({ ...form, related_deal: e.target.value })}>
              <option value="">None</option>
              {deals.map((d) => <option key={d.id} value={d.id}>{d.deal_code} - {d.title}</option>)}
            </select>
          </div>
        </div>
        <div><label className="label">Notes</label><textarea className="input min-h-[60px]" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
        <div className="flex gap-3 justify-end">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" className="btn-primary">Record Payment</button>
        </div>
      </form>
    </Modal>
  );
}
