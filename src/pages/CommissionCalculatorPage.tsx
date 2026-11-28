import { useMemo, useState } from 'react';
import { Calculator, Plus, RotateCcw, Trash2, Users } from 'lucide-react';
import { useProfiles } from '@/lib/hooks';

type SplitRow = { id: string; name: string; share: number };

function formatPKR(value: number) {
  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);
}

export default function CommissionCalculatorPage() {
  const { profiles } = useProfiles();
  const staff = profiles.filter((profile) => profile.role !== 'owner');
  const [dealValue, setDealValue] = useState('');
  const [commissionRate, setCommissionRate] = useState('2');
  const [deduction, setDeduction] = useState('');
  const [notes, setNotes] = useState('');
  const [splits, setSplits] = useState<SplitRow[]>([]);
  const [selectedStaff, setSelectedStaff] = useState('');

  const totalCommission = useMemo(() => {
    const value = parseFloat(dealValue) || 0;
    const rate = parseFloat(commissionRate) || 0;
    const deducted = parseFloat(deduction) || 0;
    return Math.max(0, value * rate / 100 - deducted);
  }, [dealValue, commissionRate, deduction]);

  const totalSplit = splits.reduce((sum, row) => sum + row.share, 0);

  const addStaff = () => {
    const profile = staff.find((item) => item.id === selectedStaff);
    if (!profile || splits.some((row) => row.id === profile.id)) return;
    setSplits((current) => [
      ...current,
      { id: profile.id, name: profile.full_name || profile.email, share: current.length === 0 ? 100 : 0 },
    ]);
  };

  const reset = () => {
    setDealValue('');
    setCommissionRate('2');
    setDeduction('');
    setNotes('');
    setSplits([]);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500 text-white">
            <Calculator className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Commission Calculator</h1>
            <p className="mt-0.5 text-sm text-gray-500">Calculate and split commission for closed deals</p>
          </div>
        </div>
        <button onClick={reset} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600">
          <RotateCcw className="h-4 w-4" />Reset
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-bold text-slate-800">Deal Details</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-600">
              Deal / Sale Value (PKR)
              <input type="number" min="0" value={dealValue} onChange={(e) => setDealValue(e.target.value)} placeholder="e.g. 25000000" className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-normal text-slate-800 outline-none focus:border-slate-400" />
            </label>
            <label className="text-xs font-semibold text-slate-600">
              Commission Rate (%)
              <input type="number" min="0" step="0.01" value={commissionRate} onChange={(e) => setCommissionRate(e.target.value)} className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-normal text-slate-800 outline-none focus:border-slate-400" />
            </label>
            <label className="text-xs font-semibold text-slate-600">
              Fixed Deduction (PKR)
              <input type="number" min="0" value={deduction} onChange={(e) => setDeduction(e.target.value)} placeholder="Optional" className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-normal text-slate-800 outline-none focus:border-slate-400" />
            </label>
            <label className="text-xs font-semibold text-slate-600">
              Notes
              <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Deal or client reference" className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-normal text-slate-800 outline-none focus:border-slate-400" />
            </label>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-800">Commission Split</h2>
              <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${totalSplit === 100 ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-700'}`}>{totalSplit}% allocated</span>
            </div>
            <div className="mt-3 flex gap-2">
              <select value={selectedStaff} onChange={(e) => setSelectedStaff(e.target.value)} className="h-10 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-700">
                <option value="">Select staff member...</option>
                {staff.map((profile) => <option key={profile.id} value={profile.id}>{profile.full_name || profile.email}</option>)}
              </select>
              <button onClick={addStaff} disabled={!selectedStaff} className="flex h-10 items-center gap-2 rounded-lg bg-slate-800 px-4 text-xs font-semibold text-white disabled:opacity-50"><Plus className="h-3.5 w-3.5" />Add</button>
            </div>

            <div className="mt-3 space-y-2">
              {splits.map((row) => (
                <div key={row.id} className="flex items-center gap-3 rounded-xl border border-slate-100 p-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600"><Users className="h-4 w-4" /></div>
                  <p className="flex-1 text-sm font-semibold text-slate-700">{row.name}</p>
                  <input type="number" min="0" max="100" value={row.share} onChange={(e) => setSplits((current) => current.map((item) => item.id === row.id ? { ...item, share: Math.max(0, Math.min(100, parseFloat(e.target.value) || 0)) } : item))} className="h-9 w-20 rounded-lg border border-slate-200 px-2 text-right text-sm" />
                  <span className="text-xs text-slate-400">%</span>
                  <button onClick={() => setSplits((current) => current.filter((item) => item.id !== row.id))} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-500"><Trash2 className="h-4 w-4" /></button>
                </div>
              ))}
              {splits.length === 0 && <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">Add staff members to calculate individual shares.</div>}
            </div>
          </div>
        </section>

        <aside className="h-fit rounded-2xl bg-[#10213f] p-5 text-white shadow-xl">
          <p className="text-xs font-semibold text-slate-300">Total Commission</p>
          <p className="mt-2 text-3xl font-bold">{formatPKR(totalCommission)}</p>
          <div className="mt-5 space-y-3 border-t border-white/10 pt-5">
            <div className="flex justify-between text-xs"><span className="text-slate-300">Deal Value</span><strong>{formatPKR(parseFloat(dealValue) || 0)}</strong></div>
            <div className="flex justify-between text-xs"><span className="text-slate-300">Commission Rate</span><strong>{parseFloat(commissionRate) || 0}%</strong></div>
            <div className="flex justify-between text-xs"><span className="text-slate-300">Deductions</span><strong>{formatPKR(parseFloat(deduction) || 0)}</strong></div>
          </div>

          {splits.length > 0 && (
            <div className="mt-5 border-t border-white/10 pt-5">
              <p className="mb-3 text-xs font-semibold text-slate-300">Staff Distribution</p>
              <div className="space-y-2">
                {splits.map((row) => (
                  <div key={row.id} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-xs">
                    <span className="text-slate-200">{row.name}</span>
                    <strong>{formatPKR(totalCommission * row.share / 100)}</strong>
                  </div>
                ))}
              </div>
              {totalSplit !== 100 && <p className="mt-3 text-[10px] text-amber-300">Staff shares should total 100%.</p>}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
