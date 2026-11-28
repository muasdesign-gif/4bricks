import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { PageHeader, LoadingState, EmptyState } from '@/components/ui';
import { formatDate, formatPKR } from '@/lib/format';
import { Receipt, Printer, FileText } from 'lucide-react';
import type { SalarySlip, PayrollItem, StaffProfile } from '@/types';

export function SalarySlipsPage() {
  const { profile } = useAuth();
  const [slips, setSlips] = useState<(SalarySlip & { item?: PayrollItem })[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data } = await supabase.from('salary_slips').select('*').eq('user_id', profile!.id).order('created_at', { ascending: false });
    let salarySlips = (data || []) as SalarySlip[];
    if (salarySlips.length > 0) {
      const itemIds = salarySlips.map((s) => s.item_id);
      const { data: items } = await supabase.from('payroll_items').select('*').in('id', itemIds);
      const itemMap = new Map(((items || []) as PayrollItem[]).map((i) => [i.id, i]));
      salarySlips = salarySlips.map((s) => ({ ...s, item: itemMap.get(s.item_id) }));
    }
    setSlips(salarySlips);
    setLoading(false);
  }, [profile]);

  useEffect(() => { load(); }, [load]);

  function printSlip(slip: SalarySlip & { item?: PayrollItem }) {
    const item = slip.item;
    if (!item) return;
    const printWin = window.open('', '_blank');
    if (!printWin) return;
    printWin.document.write(`
      <html><head><title>Salary Slip - ${slip.slip_code}</title>
      <style>
        body { font-family: Georgia, serif; padding: 40px; color: #101820; max-width: 800px; margin: auto; }
        .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #C9A44D; padding-bottom: 16px; margin-bottom: 24px; }
        .brand { font-size: 24px; font-weight: bold; color: #172536; }
        .subtitle { font-size: 12px; color: #C9A44D; text-transform: uppercase; }
        .slip-code { font-size: 14px; color: #6B7E96; }
        .info { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 24px; font-size: 14px; }
        .info .label { color: #6B7E96; font-size: 11px; text-transform: uppercase; }
        table { width: 100%; border-collapse: collapse; margin: 16px 0; }
        th { background: #172536; color: white; padding: 10px; text-align: left; font-size: 13px; }
        td { padding: 10px; border-bottom: 1px solid #EDF0F4; font-size: 14px; }
        .net { font-size: 20px; font-weight: bold; color: #C9A44D; text-align: right; margin-top: 16px; }
        .sign { margin-top: 60px; display: flex; justify-content: space-between; }
        .sign div { border-top: 1px solid #101820; padding-top: 8px; width: 200px; text-align: center; font-size: 12px; color: #6B7E96; }
      </style></head><body>
      <div class="header"><div><div class="brand">4 Bricks Marketing</div><div class="subtitle">Property Management</div></div><div class="slip-code">${slip.slip_code}</div></div>
      <h2 style="text-align:center; color:#172536;">Salary Slip</h2>
      <div class="info">
        <div><div class="label">Employee</div><div>${profile?.full_name}</div></div>
        <div><div class="label">Pay Period</div><div>${formatDate(slip.pay_month)}</div></div>
        <div><div class="label">Status</div><div>${item.payment_status}</div></div>
        <div><div class="label">Issue Date</div><div>${formatDate(slip.created_at)}</div></div>
      </div>
      <table><tr><th>Earnings</th><th style="text-align:right;">PKR</th></tr><tr><td>Basic Salary</td><td style="text-align:right;">${formatPKR(item.basic_salary)}</td></tr><tr><td>Allowances</td><td style="text-align:right;">${formatPKR(item.allowances)}</td></tr></table>
      <table><tr><th>Deductions</th><th style="text-align:right;">PKR</th></tr><tr><td>Deductions</td><td style="text-align:right;">${formatPKR(item.deductions)}</td></tr><tr><td>Advances</td><td style="text-align:right;">${formatPKR(item.advances)}</td></tr></table>
      <div class="net">Net Payable: ${formatPKR(item.net_payable)}</div>
      <div class="sign"><div>Employee Signature</div><div>Authorized Signature</div></div>
      </body></html>
    `);
    printWin.document.close();
    setTimeout(() => printWin.print(), 500);
  }

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader title="My Salary Slips" subtitle="Your approved salary slips" />

      {slips.length === 0 ? (
        <EmptyState icon={Receipt} title="No salary slips" message="Your approved salary slips will appear here." />
      ) : (
        <div className="space-y-3">
          {slips.map((slip) => (
            <div key={slip.id} className="card p-5 flex items-center justify-between flex-wrap gap-4">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-lg bg-gold-100 text-gold-700"><FileText size={24} /></div>
                <div>
                  <p className="font-medium text-brand-800">{slip.slip_code}</p>
                  <p className="text-sm text-brand-400">{formatDate(slip.pay_month)}</p>
                  {slip.item && <p className="text-sm font-medium text-gold-600 mt-1">{formatPKR(slip.item.net_payable)}</p>}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className={slip.item?.payment_status === 'Paid' ? 'badge-success badge' : 'badge-warning badge'}>{slip.item?.payment_status || '-'}</span>
                <button onClick={() => printSlip(slip)} className="btn-secondary text-sm"><Printer size={14} /> Print</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
