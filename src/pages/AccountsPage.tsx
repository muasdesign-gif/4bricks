import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/context/ToastContext';
import { PageHeader, LoadingState, ErrorState, EmptyState, KpiCard } from '@/components/ui';
import { Modal, ConfirmDialog } from '@/components/Modal';
import { formatPKR, formatDate, getStatusBadgeClass } from '@/lib/format';
import { Wallet, Plus, TrendingUp, TrendingDown, Scale, Edit, RotateCcw, Trash2 } from 'lucide-react';
import type { FinanceEntry } from '@/types';

const CATEGORIES = ['Commission Income', 'Agency Fee', 'Consultation', 'Rent Collection', 'Salary', 'Office Rent', 'Utilities', 'Marketing', 'Travel', 'Supplies', 'Other'];

export function AccountsPage() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [entries, setEntries] = useState<FinanceEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<FinanceEntry | null>(null);
  const [showReverse, setShowReverse] = useState<FinanceEntry | null>(null);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const load = useCallback(async () => {
    let query = supabase.from('finance_entries').select('*').order('txn_date', { ascending: false });
    if (dateFrom) query = query.gte('txn_date', dateFrom);
    if (dateTo) query = query.lte('txn_date', dateTo);
    if (typeFilter) query = query.eq('type', typeFilter);
    const { data, error } = await query;
    if (error) setError(error.message);
    else setEntries((data || []) as FinanceEntry[]);
    setLoading(false);
  }, [dateFrom, dateTo, typeFilter]);

  useEffect(() => { load(); }, [load]);

  const activeEntries = entries.filter((e) => e.status === 'Posted');
  const totalIncome = activeEntries.filter((e) => e.type === 'Income').reduce((s, e) => s + e.amount, 0);
  const totalExpense = activeEntries.filter((e) => e.type === 'Expense').reduce((s, e) => s + e.amount, 0);
  const net = totalIncome - totalExpense;

  async function handleSave(data: { txn_date: string; type: 'Income' | 'Expense'; category: string; amount: number; description: string; reference: string; payer_payee: string }) {
    try {
      if (editing) {
        toast('Posted entries are corrected by reversal, not edit. Create a reversal instead.', 'error');
        return;
      }
      const { data: codeData } = await supabase.rpc('generate_txn_code', { prefix: data.type === 'Income' ? 'INC' : 'EXP' });
      const { error } = await supabase.from('finance_entries').insert({
        ...data,
        txn_code: codeData || `TXN-${Date.now()}`,
        amount: Math.abs(data.amount),
        created_by: profile?.id,
      });
      if (error) throw error;
      toast('Transaction recorded', 'success');
      setShowForm(false);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  async function handleReverse(entry: FinanceEntry) {
    const { data: codeData } = await supabase.rpc('generate_txn_code', { prefix: 'REV' });
    const reversalType = entry.type === 'Income' ? 'Expense' : 'Income';
    await supabase.from('finance_entries').insert({
      txn_code: codeData || `REV-${Date.now()}`,
      txn_date: new Date().toISOString().slice(0, 10),
      type: reversalType,
      category: `Reversal: ${entry.category}`,
      amount: entry.amount,
      description: `Reversal of ${entry.txn_code}`,
      reference: entry.txn_code,
      status: 'Posted',
      created_by: profile?.id,
      reversal_of: entry.id,
    });
    await supabase.from('finance_entries').update({ status: 'Reversed' }).eq('id', entry.id);
    toast('Entry reversed', 'success');
    setShowReverse(null);
    load();
  }

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="space-y-6">
      <PageHeader title="Accounts" subtitle="Income and expense ledger" actions={<button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-gold"><Plus size={18} /> New Transaction</button>} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Total Income" value={formatPKR(totalIncome)} icon={TrendingUp} accent="success" />
        <KpiCard label="Total Expense" value={formatPKR(totalExpense)} icon={TrendingDown} accent="error" />
        <KpiCard label="Net" value={formatPKR(net)} icon={Scale} accent={net >= 0 ? 'success' : 'error'} />
        <KpiCard label="Transactions" value={entries.length} icon={Wallet} accent="brand" />
      </div>

      <div className="card p-4 flex flex-col sm:flex-row gap-3 flex-wrap">
        <div><label className="label">From date</label><input className="input" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} /></div>
        <div><label className="label">To date</label><input className="input" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} /></div>
        <select className="input sm:w-40" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="">All types</option>
          <option value="Income">Income</option>
          <option value="Expense">Expense</option>
        </select>
      </div>

      {entries.length === 0 ? (
        <EmptyState icon={Wallet} title="No transactions" message="Record income or expenses to get started." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[700px]">
              <thead className="bg-brand-50 text-brand-600 text-left">
                <tr>
                  <th className="px-4 py-3 font-semibold">Code</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Description</th>
                  <th className="px-4 py-3 font-semibold text-right">Amount</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-50">
                {entries.map((entry) => (
                  <tr key={entry.id} className="table-row-hover">
                    <td className="px-4 py-3 font-mono text-xs text-brand-500">{entry.txn_code}</td>
                    <td className="px-4 py-3 text-brand-600">{formatDate(entry.txn_date)}</td>
                    <td className="px-4 py-3"><span className={entry.type === 'Income' ? 'badge-success badge' : 'badge-error badge'}>{entry.type}</span></td>
                    <td className="px-4 py-3 text-brand-600">{entry.category || '-'}</td>
                    <td className="px-4 py-3 text-brand-600 max-w-[200px] truncate">{entry.description || '-'}</td>
                    <td className={`px-4 py-3 text-right font-medium ${entry.type === 'Income' ? 'text-success-700' : 'text-error-700'}`}>{formatPKR(entry.amount)}</td>
                    <td className="px-4 py-3"><span className={getStatusBadgeClass(entry.status)}>{entry.status}</span></td>
                    <td className="px-4 py-3 text-right">
                      {entry.status === 'Posted' && <button onClick={() => setShowReverse(entry)} className="btn-ghost p-1.5 text-warning-700" title="Reverse"><RotateCcw size={16} /></button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showForm && <EntryFormModal entry={editing} onClose={() => { setShowForm(false); setEditing(null); }} onSave={handleSave} />}
      <ConfirmDialog open={!!showReverse} title="Reverse this entry?" message={`This will create a reversal entry and mark ${showReverse?.txn_code} as reversed. The original entry is preserved for audit.`} confirmLabel="Reverse Entry" danger onConfirm={() => showReverse && handleReverse(showReverse)} onCancel={() => setShowReverse(null)} />
    </div>
  );
}

function EntryFormModal({ entry, onClose, onSave }: { entry: FinanceEntry | null; onClose: () => void; onSave: (data: { txn_date: string; type: 'Income' | 'Expense'; category: string; amount: number; description: string; reference: string; payer_payee: string }) => void }) {
  const [form, setForm] = useState({
    txn_date: entry?.txn_date || new Date().toISOString().slice(0, 10),
    type: entry?.type || 'Income' as 'Income' | 'Expense',
    category: entry?.category || CATEGORIES[0],
    amount: entry?.amount?.toString() || '',
    description: entry?.description || '',
    reference: entry?.reference || '',
    payer_payee: entry?.payer_payee || '',
  });
  return (
    <Modal open onClose={onClose} title="New Transaction" size="md">
      <form onSubmit={(e) => { e.preventDefault(); onSave({ ...form, amount: parseFloat(form.amount) || 0 }); }} className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label className="label">Date *</label><input className="input" type="date" required value={form.txn_date} onChange={(e) => setForm({ ...form, txn_date: e.target.value })} /></div>
          <div><label className="label">Type *</label><select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as 'Income' | 'Expense' })}><option value="Income">Income</option><option value="Expense">Expense</option></select></div>
          <div><label className="label">Category</label><select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
          <div><label className="label">Amount (PKR) *</label><input className="input" type="number" required min="0.01" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
          <div><label className="label">Payer/Payee</label><input className="input" value={form.payer_payee} onChange={(e) => setForm({ ...form, payer_payee: e.target.value })} /></div>
          <div><label className="label">Reference</label><input className="input" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} /></div>
        </div>
        <div><label className="label">Description</label><textarea className="input min-h-[60px]" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
        <div className="flex gap-3 justify-end">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" className="btn-primary">Record Transaction</button>
        </div>
      </form>
    </Modal>
  );
}
