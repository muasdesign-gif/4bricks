import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Banknote, CalendarDays, Check, CheckCircle2, Clock3, Download, FileText,
  HandCoins, Printer, Receipt, Settings2, Trash2, UsersRound,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useProfiles } from '@/lib/hooks';
import { supabase } from '@/lib/supabase';
import { todayInKarachi } from '@/lib/format';
import type { Profile } from '@/types';

type PayrollTab = 'setup' | 'monthly' | 'payments' | 'reports';
type SalarySetting = { user_id: string; basic_salary: number; allowances: number };
type PayrollRun = { id: string; pay_month: string; status: 'Draft' | 'Approved' };
type PayrollItem = {
  id: string;
  run_id: string;
  user_id: string;
  basic_salary: number;
  allowances: number;
  deductions: number;
  advances: number;
  net_payable: number;
  payment_status: 'Unpaid' | 'Partially Paid' | 'Paid';
  paid_amount: number;
  payment_date: string | null;
};
type SalarySlip = {
  id: string;
  slip_code: string;
  pay_month: string;
  item_id: string;
  item?: PayrollItem;
};

const TABS: { id: PayrollTab; label: string }[] = [
  { id: 'setup', label: 'Set Salaries' },
  { id: 'monthly', label: 'Monthly Payroll' },
  { id: 'payments', label: 'Salary Payments' },
  { id: 'reports', label: 'Salary Reports' },
];

function currentMonth() {
  return todayInKarachi().slice(0, 7);
}

function formatMoney(value: number) {
  return `Rs. ${new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 }).format(value || 0)}`;
}

function formatMonth(value: string) {
  return new Date(`${value.slice(0, 7)}-01T00:00:00`).toLocaleDateString('en-PK', { month: 'long', year: 'numeric' });
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char] || char);
}

function printSalarySlip(name: string, designation: string, month: string, item: PayrollItem, slipCode: string) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    window.alert('Allow pop-ups in your browser to print the salary slip.');
    return;
  }
  printWindow.document.write(`
    <!doctype html><html><head><title>Salary Slip - ${escapeHtml(name)}</title>
    <style>
      body{font:14px Arial,sans-serif;color:#14243d;max-width:760px;margin:40px auto;padding:24px}
      header{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #12376c;padding-bottom:16px}
      h1{font-size:23px;margin:0;color:#12376c}small{color:#64748b}
      .info{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:26px 0}
      table{width:100%;border-collapse:collapse;margin:16px 0}
      th{background:#12376c;color:white;text-align:left;padding:10px}
      td{padding:10px;border-bottom:1px solid #dbe3ee}
      .amount{text-align:right}.net{margin-top:20px;text-align:right;font-size:20px;font-weight:bold}
      footer{margin-top:60px;display:flex;justify-content:space-between}
      footer span{border-top:1px solid #64748b;padding-top:8px;width:200px;text-align:center}
      @media print{body{margin:0;padding:20px}}
    </style></head><body>
    <header><div><h1>4 Bricks Marketing</h1><small>Salary Slip</small></div><div>${escapeHtml(slipCode)}</div></header>
    <section class="info"><div><small>Employee</small><br>${escapeHtml(name)}</div>
    <div><small>Pay period</small><br>${escapeHtml(formatMonth(month))}</div>
    <div><small>Designation</small><br>${escapeHtml(designation || '-')}</div>
    <div><small>Payment status</small><br>${escapeHtml(item.payment_status)}</div></section>
    <table><thead><tr><th>Earnings</th><th class="amount">Amount (PKR)</th></tr></thead><tbody>
    <tr><td>Basic salary</td><td class="amount">${formatMoney(item.basic_salary)}</td></tr>
    <tr><td>Allowances & bonuses</td><td class="amount">${formatMoney(item.allowances)}</td></tr>
    </tbody></table>
    <table><thead><tr><th>Deductions</th><th class="amount">Amount (PKR)</th></tr></thead><tbody>
    <tr><td>Deductions</td><td class="amount">${formatMoney(item.deductions)}</td></tr>
    <tr><td>Salary advances</td><td class="amount">${formatMoney(item.advances)}</td></tr>
    </tbody></table>
    <div class="net">Net salary: ${formatMoney(item.net_payable)}</div>
    <footer><span>Employee signature</span><span>Authorized signature</span></footer>
    </body></html>`);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
}

export function PayrollWorkspacePage() {
  const { user } = useAuth();
  const isOwner = !!user?.isOwner;
  const { profiles, loading: profilesLoading } = useProfiles();
  const [tab, setTab] = useState<PayrollTab>('setup');
  const [month, setMonth] = useState(currentMonth);
  const [settings, setSettings] = useState<SalarySetting[]>([]);
  const [run, setRun] = useState<PayrollRun | null>(null);
  const [items, setItems] = useState<PayrollItem[]>([]);
  const [slips, setSlips] = useState<SalarySlip[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState<Profile | null>(null);
  const [salaryForm, setSalaryForm] = useState({ basic_salary: '', allowances: '' });
  const [editingItem, setEditingItem] = useState<PayrollItem | null>(null);
  const [adjustmentForm, setAdjustmentForm] = useState({ deductions: '', advances: '' });
  const [previewItem, setPreviewItem] = useState<PayrollItem | null>(null);
  const [previewSlipCode, setPreviewSlipCode] = useState('');

  const staffProfiles = useMemo(() => profiles.filter((profile) => profile.role !== 'owner' && profile.is_active !== false), [profiles]);
  const profileById = useMemo(() => new Map(profiles.map((profile) => [profile.id, profile])), [profiles]);
  const settingsById = useMemo(() => new Map(settings.map((setting) => [setting.user_id, setting])), [settings]);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    if (isOwner) {
      const [settingsResult, runResult] = await Promise.all([
        supabase.from('staff_salary_settings').select('*'),
        supabase.from('payroll_runs').select('*').eq('pay_month', `${month}-01`).maybeSingle(),
      ]);
      if (settingsResult.error || runResult.error) {
        setError(settingsResult.error?.message || runResult.error?.message || 'Could not load payroll data.');
        setLoading(false);
        return;
      }
      setSettings((settingsResult.data || []) as SalarySetting[]);
      const selectedRun = (runResult.data || null) as PayrollRun | null;
      setRun(selectedRun);
      if (selectedRun) {
        const { data, error: itemError } = await supabase.from('payroll_items').select('*').eq('run_id', selectedRun.id);
        if (itemError) setError(itemError.message);
        setItems((data || []) as PayrollItem[]);
      } else {
        setItems([]);
      }
    } else {
      const { data, error: slipError } = await supabase
        .from('salary_slips')
        .select('*')
        .eq('user_id', user.id)
        .order('pay_month', { ascending: false });
      if (slipError) {
        setError(slipError.message);
        setSlips([]);
      } else {
        const salarySlips = (data || []) as SalarySlip[];
        const itemIds = salarySlips.map((slip) => slip.item_id);
        if (itemIds.length) {
          const { data: slipItems, error: itemError } = await supabase.from('payroll_items').select('*').in('id', itemIds);
          if (itemError) setError(itemError.message);
          const itemById = new Map(((slipItems || []) as PayrollItem[]).map((item) => [item.id, item]));
          setSlips(salarySlips.map((slip) => ({ ...slip, item: itemById.get(slip.item_id) })));
        } else {
          setSlips(salarySlips);
        }
      }
    }
    setLoading(false);
  }, [isOwner, month, user]);

  useEffect(() => { void loadData(); }, [loadData]);

  async function saveSalary(e: React.FormEvent) {
    e.preventDefault();
    if (!editing || !user) return;
    const basicSalary = Number(salaryForm.basic_salary);
    const allowances = Number(salaryForm.allowances);
    if (!Number.isFinite(basicSalary) || !Number.isFinite(allowances) || basicSalary < 0 || allowances < 0) {
      setError('Salary amounts must be valid non-negative numbers.');
      return;
    }
    setBusy(true);
    setError('');
    const { error: saveError } = await supabase.from('staff_salary_settings').upsert({
      user_id: editing.id,
      basic_salary: basicSalary,
      allowances,
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });
    setBusy(false);
    if (saveError) { setError(saveError.message); return; }
    setNotice(`Salary settings saved for ${editing.full_name || 'staff member'}.`);
    setEditing(null);
    await loadData();
  }

  async function deleteSalary(profile: Profile) {
    if (!settingsById.has(profile.id)) return;
    const name = profile.full_name || 'this staff member';
    if (!window.confirm(`Remove salary settings for ${name}? Existing payroll records will not be deleted.`)) return;

    setBusy(true);
    setError('');
    setNotice('');
    const { error: deleteError } = await supabase
      .from('staff_salary_settings')
      .delete()
      .eq('user_id', profile.id);
    setBusy(false);
    if (deleteError) { setError(deleteError.message); return; }
    setNotice(`Salary settings removed for ${name}. Existing payroll records are unchanged.`);
    await loadData();
  }

  async function calculatePayroll() {
    if (!user) return;
    const unconfigured = staffProfiles.filter((profile) => !settingsById.has(profile.id));
    if (!staffProfiles.length || unconfigured.length) {
      setError(unconfigured.length
        ? `Set salary for all employees before calculating payroll. Missing: ${unconfigured.map((profile) => profile.full_name || profile.email).join(', ')}.`
        : 'Add employees before calculating payroll.');
      setTab('setup');
      return;
    }
    const configuredStaff = staffProfiles;
    setBusy(true);
    setError('');
    setNotice('');
    let targetRun = run;
    if (!targetRun) {
      const { data, error: createError } = await supabase
        .from('payroll_runs')
        .insert({ pay_month: `${month}-01`, status: 'Draft' })
        .select('*')
        .single();
      if (createError) { setError(createError.message); setBusy(false); return; }
      targetRun = data as PayrollRun;
    } else if (items.length) {
      setError('Payroll already exists for this month.');
      setBusy(false);
      return;
    }
    const payrollItems = configuredStaff.map((profile) => {
      const setting = settingsById.get(profile.id)!;
      const basic = Number(setting.basic_salary) || 0;
      const allowance = Number(setting.allowances) || 0;
      return {
        run_id: targetRun!.id,
        user_id: profile.id,
        basic_salary: basic,
        allowances: allowance,
        deductions: 0,
        advances: 0,
        net_payable: basic + allowance,
      };
    });
    const { error: itemError } = await supabase.from('payroll_items').insert(payrollItems);
    setBusy(false);
    if (itemError) { setError(itemError.message); await loadData(); return; }
    setNotice(`Payroll calculated for ${formatMonth(month)}. Review deductions and advances before approval.`);
    await loadData();
  }

  async function approvePayroll() {
    if (!run || !user) return;
    setBusy(true);
    setError('');
    const { error: approveError } = await supabase.from('payroll_runs').update({
      status: 'Approved',
      approved_by: user.id,
      approved_at: new Date().toISOString(),
    }).eq('id', run.id);
    setBusy(false);
    if (approveError) { setError(approveError.message); return; }
    setNotice('Payroll approved. Salary payments can now be recorded.');
    await loadData();
  }

  async function markPaid(item: PayrollItem) {
    const employeeName = profileById.get(item.user_id)?.full_name || 'this employee';
    if (!window.confirm(`Record ${formatMoney(item.net_payable)} as paid to ${employeeName}?`)) return;
    setBusy(true);
    setError('');
    const { error: paymentError } = await supabase.from('payroll_items').update({
      payment_status: 'Paid',
      paid_amount: item.net_payable,
      payment_date: todayInKarachi(),
    }).eq('id', item.id);
    setBusy(false);
    if (paymentError) { setError(paymentError.message); return; }
    setNotice(`Payment recorded for ${profileById.get(item.user_id)?.full_name || 'staff member'}.`);
    await loadData();
  }

  async function saveAdjustments(e: React.FormEvent) {
    e.preventDefault();
    if (!editingItem) return;
    const deductions = Number(adjustmentForm.deductions);
    const advances = Number(adjustmentForm.advances);
    const gross = Number(editingItem.basic_salary) + Number(editingItem.allowances);
    if (!Number.isFinite(deductions) || !Number.isFinite(advances) || deductions < 0 || advances < 0 || deductions + advances > gross) {
      setError('Deductions and advances must be valid amounts and cannot exceed gross salary.');
      return;
    }
    setBusy(true);
    setError('');
    const { error: updateError } = await supabase.from('payroll_items').update({
      deductions,
      advances,
      net_payable: gross - deductions - advances,
    }).eq('id', editingItem.id);
    setBusy(false);
    if (updateError) { setError(updateError.message); return; }
    setEditingItem(null);
    setNotice('Payroll adjustments saved.');
    await loadData();
  }

  async function showSlip(item: PayrollItem) {
    if (!run) return;
    setError('');
    const { data: existing, error: lookupError } = await supabase.from('salary_slips').select('*').eq('item_id', item.id).maybeSingle();
    if (lookupError) { setError(lookupError.message); return; }
    if (existing) { setPreviewSlipCode(existing.slip_code); setPreviewItem(item); return; }
    const { data: code, error: codeError } = await supabase.rpc('generate_slip_code');
    if (codeError) { setError(codeError.message); return; }
    const { error: insertError } = await supabase.from('salary_slips').insert({
      item_id: item.id,
      user_id: item.user_id,
      slip_code: code,
      pay_month: run.pay_month,
      generated_by: user?.id,
    });
    if (insertError) { setError(insertError.message); return; }
    setPreviewSlipCode(code);
    setPreviewItem(item);
    setNotice('Salary slip generated and is now available to the employee.');
  }

  function exportReport() {
    const rows = [
      ['Employee', 'Basic Salary', 'Allowances', 'Deductions', 'Advances', 'Net Salary', 'Status'],
      ...items.map((item) => [
        profileById.get(item.user_id)?.full_name || 'Staff',
        String(item.basic_salary),
        String(item.allowances),
        String(item.deductions),
        String(item.advances),
        String(item.net_payable),
        item.payment_status,
      ]),
    ];
    const csv = rows.map((row) => row.map((value) => `"${value.replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `salary-report-${month}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  if (!isOwner) {
    return (
      <div className="space-y-5">
        <PageTitle title="My Salary Slips" subtitle="Your approved monthly salary statements" />
        {error && <Message tone="error">{error}</Message>}
        {loading ? <LoadingCard /> : slips.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">No salary slips have been issued yet.</div>
        ) : (
          <div className="space-y-3">{slips.map((slip) => (
            <div key={slip.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3"><span className="rounded-xl bg-blue-50 p-3 text-blue-700"><FileText size={20} /></span>
                <div><p className="font-semibold text-slate-800">{slip.slip_code}</p><p className="text-sm text-slate-500">{formatMonth(slip.pay_month)}</p></div>
              </div>
              <div className="flex items-center gap-3">
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${slip.item?.payment_status === 'Paid' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{slip.item?.payment_status || 'Pending'}</span>
                {slip.item && <><strong className="text-slate-800">{formatMoney(slip.item.net_payable)}</strong>
                  <button onClick={() => printSalarySlip(user?.name || 'Employee', '', slip.pay_month, slip.item!, slip.slip_code)} className="rounded-xl bg-[#0b2f68] px-3 py-2 text-xs font-semibold text-white"><Printer className="mr-1 inline" size={14} />Print</button></>}
              </div>
            </div>
          ))}</div>
        )}
      </div>
    );
  }

  const totalSalary = staffProfiles.reduce((sum, profile) => {
    const setting = settingsById.get(profile.id);
    return sum + (Number(setting?.basic_salary) || 0) + (Number(setting?.allowances) || 0);
  }, 0);
  const paidTotal = items.reduce((sum, item) => sum + (Number(item.paid_amount) || 0), 0);
  const pendingTotal = items.reduce((sum, item) => sum + Math.max(0, Number(item.net_payable) - Number(item.paid_amount)), 0);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#0b2f68] to-[#1559a7] px-5 py-5 text-white shadow-sm">
        <div className="flex items-center gap-3"><span className="rounded-xl bg-white/15 p-3"><Banknote size={25} /></span><div>
          <h1 className="text-xl font-bold">Salary Management</h1>
          <p className="text-xs text-blue-100">Manage staff salaries, monthly payroll and salary slips</p>
        </div></div>
        <span className="rounded-full bg-emerald-500/90 px-3 py-1.5 text-xs font-semibold"><CheckCircle2 className="mr-1 inline" size={14} />Owner access</span>
      </header>

      {error && <Message tone="error">{error}</Message>}
      {notice && <Message tone="success">{notice}</Message>}

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <SummaryCard icon={UsersRound} label="Total Employees" value={staffProfiles.length} tone="blue" />
        <SummaryCard icon={Banknote} label="Monthly Salary" value={formatMoney(totalSalary)} tone="green" />
        <SummaryCard icon={CheckCircle2} label="Paid Salaries" value={formatMoney(paidTotal)} tone="green" />
        <SummaryCard icon={Clock3} label="Pending Salaries" value={formatMoney(pendingTotal)} tone="red" />
      </section>

      <nav className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-2 lg:grid-cols-4">
        {TABS.map(({ id, label }) => <button key={id} onClick={() => { setTab(id); setNotice(''); }}
          className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${tab === id ? 'bg-[#0b2f68] text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'}`}>
          {id === 'setup' ? <Settings2 size={15} /> : id === 'monthly' ? <CalendarDays size={15} /> : id === 'payments' ? <HandCoins size={15} /> : <Download size={15} />}{label}
        </button>)}
      </nav>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-lg font-bold text-slate-900">{tab === 'setup' ? 'Employee Salary Setup' : tab === 'monthly' ? 'Monthly Payroll' : tab === 'payments' ? 'Salary Payments' : 'Payroll Reports'}</h2>
          <p className="text-xs text-slate-500">{tab === 'setup' ? 'Save basic salary and recurring allowances for each employee.' : 'Review and manage payroll for the selected month.'}</p>
        </div>
        <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600"><CalendarDays size={15} />
          <input aria-label="Payroll month" type="month" value={month} onChange={(event) => setMonth(event.target.value)} className="bg-transparent outline-none" />
        </label>
      </div>

      {loading || profilesLoading ? <LoadingCard /> : tab === 'setup' ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {staffProfiles.length === 0 ? <EmptyCard message="Add team members first, then set their salaries here." /> : (
            <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500"><tr>
                <th className="px-4 py-3">Employee</th><th className="px-4 py-3">Designation</th><th className="px-4 py-3 text-right">Basic salary</th><th className="px-4 py-3 text-right">Allowances</th><th className="px-4 py-3 text-right">Monthly total</th><th className="px-4 py-3 text-right">Action</th>
              </tr></thead><tbody className="divide-y divide-slate-100">{staffProfiles.map((profile) => {
                const setting = settingsById.get(profile.id);
                const basic = Number(setting?.basic_salary) || 0;
                const allowances = Number(setting?.allowances) || 0;
                return <tr key={profile.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-semibold text-slate-800">{profile.full_name || 'Staff member'}<div className="text-xs font-normal text-slate-400">{profile.email}</div></td>
                  <td className="px-4 py-3 text-slate-500">{profile.role === 'owner' ? 'Owner' : 'Team member'}</td>
                  <td className="px-4 py-3 text-right">{formatMoney(basic)}</td><td className="px-4 py-3 text-right">{formatMoney(allowances)}</td>
                  <td className="px-4 py-3 text-right font-bold text-slate-800">{formatMoney(basic + allowances)}</td>
                  <td className="px-4 py-3 text-right"><div className="flex justify-end gap-2">
                    <button disabled={busy} onClick={() => { setEditing(profile); setSalaryForm({ basic_salary: String(basic), allowances: String(allowances) }); }}
                      className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50">{setting ? 'Edit salary' : 'Set salary'}</button>
                    {setting && <button disabled={busy} onClick={() => { void deleteSalary(profile); }}
                      aria-label={`Delete salary settings for ${profile.full_name || 'staff member'}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"><Trash2 size={14} />Delete</button>}
                  </div></td>
                </tr>;
              })}</tbody>
            </table></div>
          )}
        </div>
      ) : tab === 'monthly' ? (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
            <div><p className="font-semibold text-slate-800">{formatMonth(month)}</p><p className="text-xs text-slate-500">Status: {run?.status || 'Not calculated'}</p></div>
            {!run || !items.length ? <button disabled={busy} onClick={calculatePayroll} className="rounded-xl bg-[#0b2f68] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50"><CalendarDays className="mr-1 inline" size={15} />{busy ? 'Calculating...' : 'Calculate Payroll'}</button>
              : run.status === 'Draft' ? <button disabled={busy} onClick={approvePayroll} className="rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50"><Check size={15} className="mr-1 inline" />Approve payroll</button> : <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">Approved</span>}
          </div>
          {items.length ? <PayrollTable items={items} profileById={profileById} runStatus={run?.status || 'Draft'} onSlip={showSlip} onAdjust={(item) => { setEditingItem(item); setAdjustmentForm({ deductions: String(item.deductions), advances: String(item.advances) }); }} busy={busy} /> : <EmptyCard message="No payroll items for this month. Set salaries and calculate payroll to start." />}
        </section>
      ) : tab === 'payments' ? (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          {run?.status !== 'Approved' ? <EmptyCard message="Approve this month's payroll before recording salary payments." /> : items.length ? (
            <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase text-slate-500"><tr><th className="px-4 py-3">Employee</th><th className="px-4 py-3 text-right">Net salary</th><th className="px-4 py-3">Payment status</th><th className="px-4 py-3 text-right">Action</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{items.map((item) => <tr key={item.id}>
                <td className="px-4 py-3 font-medium text-slate-800">{profileById.get(item.user_id)?.full_name || 'Staff'}</td>
                <td className="px-4 py-3 text-right font-semibold">{formatMoney(item.net_payable)}</td>
                <td className="px-4 py-3"><StatusBadge status={item.payment_status} /></td>
                <td className="px-4 py-3 text-right">{item.payment_status === 'Paid' ? <span className="text-xs text-slate-400">Paid {item.payment_date || ''}</span> :
                  <button disabled={busy} onClick={() => markPaid(item)} className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 disabled:opacity-50">Mark paid</button>}</td>
              </tr>)}</tbody>
            </table></div>
          ) : <EmptyCard message="No payroll items are available for this month." />}
        </section>
      ) : (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4"><div><p className="font-semibold text-slate-800">{formatMonth(month)} report</p><p className="text-xs text-slate-500">{items.length} employee records</p></div>
            <button disabled={!items.length} onClick={exportReport} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40"><Download className="mr-1 inline" size={14} />Export CSV</button>
          </div>
          <div className="grid gap-3 p-4 sm:grid-cols-3"><ReportCard label="Gross salary" value={formatMoney(items.reduce((sum, item) => sum + Number(item.basic_salary) + Number(item.allowances), 0))} />
            <ReportCard label="Deductions & advances" value={formatMoney(items.reduce((sum, item) => sum + Number(item.deductions) + Number(item.advances), 0))} />
            <ReportCard label="Net payable" value={formatMoney(items.reduce((sum, item) => sum + Number(item.net_payable), 0))} /></div>
          {items.length ? <PayrollTable items={items} profileById={profileById} runStatus={run?.status || 'Draft'} onSlip={showSlip} onAdjust={(item) => { setEditingItem(item); setAdjustmentForm({ deductions: String(item.deductions), advances: String(item.advances) }); }} busy={busy} /> : <EmptyCard message="Calculate payroll to create this month's report." />}
        </section>
      )}

      {editing && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4" role="dialog" aria-modal="true" aria-labelledby="salary-dialog-title">
        <form onSubmit={saveSalary} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-2xl">
          <div><h3 id="salary-dialog-title" className="text-lg font-bold text-slate-900">Set employee salary</h3><p className="text-sm text-slate-500">{editing.full_name}</p></div>
          <label className="block text-xs font-semibold text-slate-600">Basic salary (PKR)<input required min="0" step="0.01" type="number" value={salaryForm.basic_salary} onChange={(event) => setSalaryForm({ ...salaryForm, basic_salary: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /></label>
          <label className="block text-xs font-semibold text-slate-600">Monthly allowances / bonuses (PKR)<input required min="0" step="0.01" type="number" value={salaryForm.allowances} onChange={(event) => setSalaryForm({ ...salaryForm, allowances: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /></label>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setEditing(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-600">Cancel</button><button disabled={busy} className="rounded-xl bg-[#0b2f68] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Saving...' : 'Save salary'}</button></div>
        </form>
      </div>}

      {editingItem && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4" role="dialog" aria-modal="true" aria-labelledby="adjustment-dialog-title">
        <form onSubmit={saveAdjustments} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-2xl">
          <div><h3 id="adjustment-dialog-title" className="text-lg font-bold text-slate-900">Payroll adjustments</h3><p className="text-sm text-slate-500">{profileById.get(editingItem.user_id)?.full_name}</p></div>
          <label className="block text-xs font-semibold text-slate-600">Deductions (PKR)<input required min="0" step="0.01" type="number" value={adjustmentForm.deductions} onChange={(event) => setAdjustmentForm({ ...adjustmentForm, deductions: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /></label>
          <label className="block text-xs font-semibold text-slate-600">Salary advance (PKR)<input required min="0" step="0.01" type="number" value={adjustmentForm.advances} onChange={(event) => setAdjustmentForm({ ...adjustmentForm, advances: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /></label>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setEditingItem(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-600">Cancel</button><button disabled={busy} className="rounded-xl bg-[#0b2f68] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Saving...' : 'Save adjustments'}</button></div>
        </form>
      </div>}

      {previewItem && run && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4" role="dialog" aria-modal="true" aria-labelledby="slip-title">
        <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
          <div className="mb-4 flex items-start justify-between"><div><h3 id="slip-title" className="text-lg font-bold text-slate-900">Salary Slip Preview</h3><p className="text-xs text-slate-500">{profileById.get(previewItem.user_id)?.full_name}</p></div>
            <button aria-label="Close preview" onClick={() => setPreviewItem(null)} className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100">×</button></div>
          <div className="space-y-2 rounded-xl bg-slate-50 p-4 text-sm">
            <SlipLine label="Pay period" value={formatMonth(run.pay_month)} /><SlipLine label="Basic salary" value={formatMoney(previewItem.basic_salary)} />
            <SlipLine label="Allowances & bonuses" value={formatMoney(previewItem.allowances)} /><SlipLine label="Deductions" value={`-${formatMoney(previewItem.deductions)}`} />
            <SlipLine label="Salary advances" value={`-${formatMoney(previewItem.advances)}`} />
            <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-[#0b2f68]"><span>Net salary</span><span>{formatMoney(previewItem.net_payable)}</span></div>
          </div>
          <button onClick={() => printSalarySlip(profileById.get(previewItem.user_id)?.full_name || 'Employee', '', run.pay_month, previewItem, previewSlipCode)}
            className="mt-4 w-full rounded-xl bg-[#0b2f68] px-4 py-2.5 text-sm font-semibold text-white"><Printer className="mr-2 inline" size={16} />Print / Download PDF</button>
        </div>
      </div>}
    </div>
  );
}

function PageTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return <div><h1 className="text-2xl font-bold text-slate-900">{title}</h1><p className="mt-1 text-sm text-slate-500">{subtitle}</p></div>;
}

function SummaryCard({ icon: Icon, label, value, tone }: { icon: typeof Receipt; label: string; value: string | number; tone: 'blue' | 'green' | 'red' }) {
  const style = tone === 'blue' ? 'bg-blue-50 text-blue-700' : tone === 'green' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700';
  return <div className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"><span className={`rounded-xl p-3 ${style}`}><Icon size={20} /></span><div className="min-w-0"><p className="text-[11px] text-slate-500">{label}</p><p className="truncate text-base font-bold text-slate-900">{value}</p></div></div>;
}

function PayrollTable({ items, profileById, runStatus, onSlip, onAdjust, busy }: { items: PayrollItem[]; profileById: Map<string, Profile>; runStatus: string; onSlip: (item: PayrollItem) => void; onAdjust: (item: PayrollItem) => void; busy: boolean }) {
  return <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm">
    <thead className="bg-slate-50 text-[11px] uppercase text-slate-500"><tr><th className="px-4 py-3">Employee</th><th className="px-3 py-3 text-right">Basic</th><th className="px-3 py-3 text-right">Allowances</th><th className="px-3 py-3 text-right">Deductions</th><th className="px-3 py-3 text-right">Advances</th><th className="px-3 py-3 text-right">Net salary</th><th className="px-3 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr></thead>
    <tbody className="divide-y divide-slate-100">{items.map((item) => <tr key={item.id} className="hover:bg-slate-50/70">
      <td className="px-4 py-3 font-semibold text-slate-800">{profileById.get(item.user_id)?.full_name || 'Staff member'}</td>
      <td className="px-3 py-3 text-right">{formatMoney(item.basic_salary)}</td><td className="px-3 py-3 text-right">{formatMoney(item.allowances)}</td>
      <td className="px-3 py-3 text-right">{formatMoney(item.deductions)}</td><td className="px-3 py-3 text-right">{formatMoney(item.advances)}</td>
      <td className="px-3 py-3 text-right font-bold text-slate-900">{formatMoney(item.net_payable)}</td><td className="px-3 py-3"><StatusBadge status={item.payment_status} /></td>
      <td className="px-4 py-3 text-right">{runStatus === 'Approved' ? <button disabled={busy} onClick={() => onSlip(item)} title="Generate or preview salary slip" className="rounded-lg p-2 text-blue-700 hover:bg-blue-50 disabled:opacity-50"><FileText size={16} /></button> : <button disabled={busy} onClick={() => onAdjust(item)} title="Edit deductions and advances" className="rounded-lg px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50">Adjust</button>}</td>
    </tr>)}</tbody>
  </table></div>;
}

function StatusBadge({ status }: { status: PayrollItem['payment_status'] }) {
  const style = status === 'Paid' ? 'bg-emerald-50 text-emerald-700' : status === 'Partially Paid' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600';
  return <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${style}`}>{status}</span>;
}

function Message({ children, tone }: { children: string; tone: 'error' | 'success' }) {
  return <p role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl px-4 py-3 text-sm ${tone === 'error' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>{children}</p>;
}

function LoadingCard() {
  return <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Loading salary data...</div>;
}

function EmptyCard({ message }: { message: string }) {
  return <div className="p-8 text-center text-sm text-slate-500">{message}</div>;
}

function ReportCard({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-lg font-bold text-slate-900">{value}</p></div>;
}

function SlipLine({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-4"><span className="text-slate-500">{label}</span><span className="font-medium text-slate-800">{value}</span></div>;
}
