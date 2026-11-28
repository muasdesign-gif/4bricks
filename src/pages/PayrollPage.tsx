import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/context/ToastContext';
import { PageHeader, LoadingState, EmptyState } from '@/components/ui';
import { Modal, ConfirmDialog } from '@/components/Modal';
import { formatPKR, formatDate, getStatusBadgeClass, todayInKarachi } from '@/lib/format';
import { Receipt, Plus, Check, FileText, Printer } from 'lucide-react';
import type { PayrollRun, PayrollItem, StaffProfile, SalarySlip } from '@/types';

export function PayrollPage() {
  const { profile } = useAuth();
  const isCeo = profile?.role === 'ceo';
  const { toast } = useToast();
  const [runs, setRuns] = useState<(PayrollRun & { items?: PayrollItem[] })[]>([]);
  const [staffList, setStaffList] = useState<StaffProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showItems, setShowItems] = useState<PayrollRun | null>(null);
  const [items, setItems] = useState<(PayrollItem & { staff?: StaffProfile })[]>([]);
  const [showSlip, setShowSlip] = useState<PayrollItem | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from('payroll_runs').select('*').order('pay_month', { ascending: false });
    setRuns((data || []) as PayrollRun[]);
    if (isCeo) {
      const { data: staff } = await supabase.from('staff_profiles').select('*').eq('is_active', true).eq('role', 'staff');
      setStaffList((staff || []) as StaffProfile[]);
    }
    setLoading(false);
  }, [isCeo]);

  useEffect(() => { load(); }, [load]);

  async function openItems(run: PayrollRun) {
    const { data } = await supabase.from('payroll_items').select('*').eq('run_id', run.id);
    let payrollItems = (data || []) as PayrollItem[];
    if (isCeo) {
      const staffMap = new Map(staffList.map((s) => [s.id, s]));
      payrollItems = payrollItems.map((i) => ({ ...i, staff: staffMap.get(i.user_id) }));
    }
    setItems(payrollItems);
    setShowItems(run);
  }

  async function handleCreate(month: string, itemsData: { user_id: string; basic_salary: number; allowances: number; deductions: number; advances: number }[]) {
    try {
      const { data: existing } = await supabase.from('payroll_runs').select('id').eq('pay_month', month + '-01').maybeSingle();
      if (existing) { toast('Payroll already exists for this month', 'error'); return; }

      const { data: run, error } = await supabase.from('payroll_runs').insert({ pay_month: month + '-01', status: 'Draft' }).select().maybeSingle();
      if (error || !run) throw error;

      const payrollItems = itemsData.map((i) => ({
        run_id: run.id,
        user_id: i.user_id,
        basic_salary: i.basic_salary,
        allowances: i.allowances,
        deductions: i.deductions,
        advances: i.advances,
        net_payable: i.basic_salary + i.allowances - i.deductions - i.advances,
      }));
      const { error: itemsErr } = await supabase.from('payroll_items').insert(payrollItems);
      if (itemsErr) throw itemsErr;
      toast('Payroll run created as draft', 'success');
      setShowCreate(false);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  async function handleApprove(run: PayrollRun) {
    await supabase.from('payroll_runs').update({ status: 'Approved', approved_by: profile?.id, approved_at: new Date().toISOString() }).eq('id', run.id);
    toast('Payroll approved', 'success');
    load();
    openItems(run);
  }

  async function generateSlip(item: PayrollItem) {
    const { data: existing } = await supabase.from('salary_slips').select('id').eq('item_id', item.id).maybeSingle();
    if (existing) { setShowSlip(item); return; }
    const { data: codeData } = await supabase.rpc('generate_slip_code');
    const { error } = await supabase.from('salary_slips').insert({
      item_id: item.id,
      user_id: item.user_id,
      slip_code: codeData || `SLIP-${Date.now()}`,
      pay_month: new Date().toISOString().slice(0, 10),
      generated_by: profile?.id,
    });
    if (error) { toast(error.message, 'error'); return; }
    setShowSlip(item);
  }

  function printSlip(item: PayrollItem & { staff?: StaffProfile }) {
    const slipCode = `SLIP-${item.id.slice(0, 8).toUpperCase()}`;
    const staffName = item.staff?.full_name || 'Staff Member';
    const month = formatDate(showItems?.pay_month || new Date().toISOString());
    const printWin = window.open('', '_blank');
    if (!printWin) return;
    printWin.document.write(`
      <html><head><title>Salary Slip - ${staffName}</title>
      <style>
        body { font-family: Georgia, serif; padding: 40px; color: #101820; max-width: 800px; margin: auto; }
        .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #C9A44D; padding-bottom: 16px; margin-bottom: 24px; }
        .brand { font-size: 24px; font-weight: bold; color: #172536; }
        .subtitle { font-size: 12px; color: #C9A44D; text-transform: uppercase; }
        .slip-code { font-size: 14px; color: #6B7E96; }
        .info { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 24px; }
        .info div { font-size: 14px; }
        .info .label { color: #6B7E96; font-size: 11px; text-transform: uppercase; }
        table { width: 100%; border-collapse: collapse; margin: 16px 0; }
        th { background: #172536; color: white; padding: 10px; text-align: left; font-size: 13px; }
        td { padding: 10px; border-bottom: 1px solid #EDF0F4; font-size: 14px; }
        .net { font-size: 20px; font-weight: bold; color: #C9A44D; text-align: right; margin-top: 16px; }
        .sign { margin-top: 60px; display: flex; justify-content: space-between; }
        .sign div { border-top: 1px solid #101820; padding-top: 8px; width: 200px; text-align: center; font-size: 12px; color: #6B7E96; }
      </style></head><body>
      <div class="header">
        <div><div class="brand">4 Bricks Marketing</div><div class="subtitle">Property Management</div></div>
        <div class="slip-code">Slip: ${slipCode}</div>
      </div>
      <h2 style="text-align:center; color:#172536;">Salary Slip</h2>
      <div class="info">
        <div><div class="label">Employee Name</div><div>${staffName}</div></div>
        <div><div class="label">Pay Period</div><div>${month}</div></div>
        <div><div class="label">Designation</div><div>${item.staff?.designation || '-'}</div></div>
        <div><div class="label">Payment Status</div><div>${item.payment_status}</div></div>
      </div>
      <table>
        <tr><th>Earnings</th><th style="text-align:right;">Amount (PKR)</th></tr>
        <tr><td>Basic Salary</td><td style="text-align:right;">${formatPKR(item.basic_salary)}</td></tr>
        <tr><td>Allowances</td><td style="text-align:right;">${formatPKR(item.allowances)}</td></tr>
      </table>
      <table>
        <tr><th>Deductions</th><th style="text-align:right;">Amount (PKR)</th></tr>
        <tr><td>Deductions</td><td style="text-align:right;">${formatPKR(item.deductions)}</td></tr>
        <tr><td>Advances</td><td style="text-align:right;">${formatPKR(item.advances)}</td></tr>
      </table>
      <div class="net">Net Payable: ${formatPKR(item.net_payable)}</div>
      <div class="sign"><div>Employee Signature</div><div>Authorized Signature</div></div>
      <p style="text-align:center; margin-top:40px; font-size:11px; color:#6B7E96;">Generated on ${formatDate(new Date().toISOString())} | 4 Bricks Marketing - Your Property, Our Priority!</p>
      </body></html>
    `);
    printWin.document.close();
    setTimeout(() => printWin.print(), 500);
  }

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader title="Payroll" subtitle="Monthly payroll runs and salary slips" actions={isCeo && <button onClick={() => setShowCreate(true)} className="btn-gold"><Plus size={18} /> New Payroll</button>} />

      {runs.length === 0 ? (
        <EmptyState icon={Receipt} title="No payroll runs" message="Create a monthly payroll run to get started." />
      ) : (
        <div className="space-y-3">
          {runs.map((run) => (
            <div key={run.id} className="card p-4 flex items-center justify-between flex-wrap gap-3">
              <div>
                <p className="font-medium text-brand-800">{formatDate(run.pay_month)}</p>
                <p className="text-xs text-brand-400">Status: {run.status}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className={getStatusBadgeClass(run.status)}>{run.status}</span>
                <button onClick={() => openItems(run)} className="btn-secondary text-sm">View Items</button>
                {isCeo && run.status === 'Draft' && <button onClick={() => handleApprove(run)} className="btn-gold text-sm"><Check size={14} /> Approve</button>}
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreate && <CreatePayrollModal staffList={staffList} onClose={() => setShowCreate(false)} onCreate={handleCreate} />}
      {showItems && (
        <Modal open onClose={() => setShowItems(null)} title={`Payroll — ${formatDate(showItems.pay_month)}`} size="xl">
          <div className="space-y-3">
            {items.length === 0 ? <p className="text-sm text-brand-400">No items in this run.</p> : (
              <table className="w-full text-sm">
                <thead className="bg-brand-50 text-brand-600 text-left">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Staff</th>
                    <th className="px-3 py-2 font-semibold text-right">Basic</th>
                    <th className="px-3 py-2 font-semibold text-right">Allow.</th>
                    <th className="px-3 py-2 font-semibold text-right">Deduct.</th>
                    <th className="px-3 py-2 font-semibold text-right">Advance</th>
                    <th className="px-3 py-2 font-semibold text-right">Net</th>
                    <th className="px-3 py-2 font-semibold">Status</th>
                    <th className="px-3 py-2 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-50">
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-2 font-medium text-brand-800">{item.staff?.full_name || 'Staff'}</td>
                      <td className="px-3 py-2 text-right">{formatPKR(item.basic_salary)}</td>
                      <td className="px-3 py-2 text-right">{formatPKR(item.allowances)}</td>
                      <td className="px-3 py-2 text-right">{formatPKR(item.deductions)}</td>
                      <td className="px-3 py-2 text-right">{formatPKR(item.advances)}</td>
                      <td className="px-3 py-2 text-right font-bold text-brand-800">{formatPKR(item.net_payable)}</td>
                      <td className="px-3 py-2"><span className={getStatusBadgeClass(item.payment_status)}>{item.payment_status}</span></td>
                      <td className="px-3 py-2 text-right">
                        {(isCeo || item.user_id === profile?.id) && showItems.status === 'Approved' && (
                          <button onClick={() => { setShowSlip(item); if (isCeo) generateSlip(item); }} className="btn-ghost p-1.5" title="View/Print Slip"><FileText size={16} /></button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Modal>
      )}
      {showSlip && (() => {
        const itemWithStaff = items.find((i) => i.id === showSlip.id);
        if (!itemWithStaff) return null;
        return (
          <Modal open onClose={() => setShowSlip(null)} title="Salary Slip" size="md">
            <div className="space-y-4">
              <div className="bg-brand-50 rounded-lg p-4 text-sm space-y-2">
                <div className="flex justify-between"><span className="text-brand-400">Employee</span><span className="font-medium">{itemWithStaff.staff?.full_name || 'Staff'}</span></div>
                <div className="flex justify-between"><span className="text-brand-400">Pay period</span><span>{formatDate(showItems?.pay_month)}</span></div>
                <div className="flex justify-between"><span className="text-brand-400">Basic salary</span><span>{formatPKR(itemWithStaff.basic_salary)}</span></div>
                <div className="flex justify-between"><span className="text-brand-400">Allowances</span><span>{formatPKR(itemWithStaff.allowances)}</span></div>
                <div className="flex justify-between"><span className="text-brand-400">Deductions</span><span>-{formatPKR(itemWithStaff.deductions)}</span></div>
                <div className="flex justify-between"><span className="text-brand-400">Advances</span><span>-{formatPKR(itemWithStaff.advances)}</span></div>
                <div className="flex justify-between border-t border-brand-200 pt-2"><span className="font-semibold text-brand-700">Net payable</span><span className="font-bold text-gold-600">{formatPKR(itemWithStaff.net_payable)}</span></div>
              </div>
              <button onClick={() => printSlip(itemWithStaff)} className="btn-primary w-full"><Printer size={18} /> Print / Download PDF</button>
            </div>
          </Modal>
        );
      })()}
    </div>
  );
}

function CreatePayrollModal({ staffList, onClose, onCreate }: {
  staffList: StaffProfile[];
  onClose: () => void;
  onCreate: (month: string, items: { user_id: string; basic_salary: number; allowances: number; deductions: number; advances: number }[]) => void;
}) {
  const [month, setMonth] = useState(todayInKarachi().slice(0, 7));
  const [items, setItems] = useState<Record<string, { basic_salary: string; allowances: string; deductions: string; advances: string }>>({});

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const payrollItems = staffList.map((s) => {
      const vals = items[s.id] || { basic_salary: '0', allowances: '0', deductions: '0', advances: '0' };
      return {
        user_id: s.id,
        basic_salary: parseFloat(vals.basic_salary) || 0,
        allowances: parseFloat(vals.allowances) || 0,
        deductions: parseFloat(vals.deductions) || 0,
        advances: parseFloat(vals.advances) || 0,
      };
    });
    onCreate(month, payrollItems);
  }

  return (
    <Modal open onClose={onClose} title="New Payroll Run" size="xl">
      <form onSubmit={submit} className="space-y-4">
        <div><label className="label">Pay month</label><input className="input" type="month" required value={month} onChange={(e) => setMonth(e.target.value)} /></div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[600px]">
            <thead className="bg-brand-50 text-brand-600 text-left">
              <tr>
                <th className="px-3 py-2 font-semibold">Staff</th>
                <th className="px-3 py-2 font-semibold">Basic</th>
                <th className="px-3 py-2 font-semibold">Allowances</th>
                <th className="px-3 py-2 font-semibold">Deductions</th>
                <th className="px-3 py-2 font-semibold">Advances</th>
                <th className="px-3 py-2 font-semibold">Net</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-50">
              {staffList.map((s) => {
                const vals = items[s.id] || { basic_salary: '0', allowances: '0', deductions: '0', advances: '0' };
                const net = (parseFloat(vals.basic_salary) || 0) + (parseFloat(vals.allowances) || 0) - (parseFloat(vals.deductions) || 0) - (parseFloat(vals.advances) || 0);
                return (
                  <tr key={s.id}>
                    <td className="px-3 py-2 font-medium text-brand-800">{s.full_name}</td>
                    <td className="px-3 py-2"><input className="input py-1.5 text-xs" type="number" value={vals.basic_salary} onChange={(e) => setItems({ ...items, [s.id]: { ...vals, basic_salary: e.target.value } })} /></td>
                    <td className="px-3 py-2"><input className="input py-1.5 text-xs" type="number" value={vals.allowances} onChange={(e) => setItems({ ...items, [s.id]: { ...vals, allowances: e.target.value } })} /></td>
                    <td className="px-3 py-2"><input className="input py-1.5 text-xs" type="number" value={vals.deductions} onChange={(e) => setItems({ ...items, [s.id]: { ...vals, deductions: e.target.value } })} /></td>
                    <td className="px-3 py-2"><input className="input py-1.5 text-xs" type="number" value={vals.advances} onChange={(e) => setItems({ ...items, [s.id]: { ...vals, advances: e.target.value } })} /></td>
                    <td className="px-3 py-2 font-bold text-brand-800">{formatPKR(net)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex gap-3 justify-end">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" className="btn-primary">Create Payroll</button>
        </div>
      </form>
    </Modal>
  );
}
