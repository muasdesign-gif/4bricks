import { useState, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/context/ToastContext';
import { PageHeader, LoadingState } from '@/components/ui';
import { formatPKR, formatDate } from '@/lib/format';
import { FileText, Download, FileSpreadsheet, Printer } from 'lucide-react';

const REPORTS = [
  { id: 'clients', label: 'Clients', table: 'leads', isCeoOnly: false },
  { id: 'properties', label: 'Properties', table: 'properties', isCeoOnly: false },
  { id: 'agents', label: 'Agents', table: 'agents', isCeoOnly: true },
  { id: 'attendance', label: 'Attendance', table: 'attendance_sessions', isCeoOnly: true },
  { id: 'leave', label: 'Leave', table: 'leave_requests', isCeoOnly: false },
  { id: 'work', label: 'Daily Work', table: 'daily_work_logs', isCeoOnly: false },
  { id: 'finance', label: 'Income/Expense', table: 'finance_entries', isCeoOnly: true },
  { id: 'payments', label: 'Payments', table: 'payments', isCeoOnly: true },
  { id: 'payroll', label: 'Payroll', table: 'payroll_items', isCeoOnly: true },
  { id: 'commissions', label: 'Commissions', table: 'commissions', isCeoOnly: true },
];

export function ReportsPage() {
  const { profile } = useAuth();
  const isCeo = profile?.role === 'ceo';
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [preview, setPreview] = useState<Record<string, unknown>[]>([]);
  const [selectedReport, setSelectedReport] = useState('');

  const availableReports = REPORTS.filter((r) => r.isCeo ? isCeo : true);

  async function runReport(reportId: string) {
    setLoading(true);
    setSelectedReport(reportId);
    const report = REPORTS.find((r) => r.id === reportId);
    if (!report) return;
    let query = supabase.from(report.table).select('*');
    if (!isCeo) {
      if (report.table === 'leads') query = query.eq('assignee_id', profile!.id);
      if (report.table === 'attendance_sessions' || report.table === 'leave_requests' || report.table === 'daily_work_logs') query = query.eq('user_id', profile!.id);
      if (report.table === 'payroll_items' || report.table === 'commissions' || report.table === 'salary_slips') query = query.eq('user_id', profile!.id);
    }
    if (report.table === 'leads' || report.table === 'properties' || report.table === 'agents') query = query.is('deleted_at', null);
    if (dateFrom) {
      const dateCol = report.table === 'finance_entries' ? 'txn_date' : report.table === 'payments' ? 'payment_date' : report.table === 'attendance_sessions' ? 'check_in' : 'created_at';
      query = query.gte(dateCol, dateFrom);
    }
    if (dateTo) {
      const dateCol = report.table === 'finance_entries' ? 'txn_date' : report.table === 'payments' ? 'payment_date' : report.table === 'attendance_sessions' ? 'check_in' : 'created_at';
      query = query.lte(dateCol, dateTo + 'T23:59:59');
    }
    const { data, error } = await query.limit(500);
    if (error) { toast(error.message, 'error'); setLoading(false); return; }
    setPreview((data || []) as Record<string, unknown>[]);
    setLoading(false);
  }

  function exportCSV() {
    if (preview.length === 0) return;
    const headers = Object.keys(preview[0]);
    const csvRows = [
      headers.join(','),
      ...preview.map((row) =>
        headers.map((h) => {
          const val = row[h];
          if (val === null || val === undefined) return '';
          const str = typeof val === 'object' ? JSON.stringify(val) : String(val);
          return `"${str.replace(/"/g, '""').replace(/^[@=+\-]/, ' $&')}"`;
        }).join(',')
      ),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedReport}_report_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast('CSV exported', 'success');
  }

  function exportPDF() {
    if (preview.length === 0) return;
    const printWin = window.open('', '_blank');
    if (!printWin) return;
    const headers = Object.keys(preview[0]).slice(0, 8);
    printWin.document.write(`
      <html><head><title>${selectedReport} Report</title>
      <style>
        body { font-family: Georgia, serif; padding: 30px; color: #101820; }
        h1 { color: #172536; border-bottom: 2px solid #C9A44D; padding-bottom: 8px; }
        .meta { color: #6B7E96; font-size: 12px; margin-bottom: 20px; }
        table { width: 100%; border-collapse: collapse; font-size: 11px; }
        th { background: #172536; color: white; padding: 6px; text-align: left; }
        td { padding: 6px; border-bottom: 1px solid #EDF0F4; }
        .footer { margin-top: 30px; font-size: 10px; color: #6B7E96; text-align: center; }
      </style></head><body>
      <h1>4 Bricks Marketing - ${selectedReport.charAt(0).toUpperCase() + selectedReport.slice(1)} Report</h1>
      <div class="meta">Generated: ${formatDate(new Date().toISOString())} | Records: ${preview.length}${dateFrom ? ` | From: ${formatDate(dateFrom)}` : ''}${dateTo ? ` | To: ${formatDate(dateTo)}` : ''}</div>
      <table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
      <tbody>${preview.slice(0, 100).map((row) => `<tr>${headers.map((h) => `<td>${row[h] !== null && row[h] !== undefined ? String(row[h]).slice(0, 50) : '-'}</td>`).join('')}</tr>`).join('')}</tbody></table>
      <div class="footer">4 Bricks Marketing - Property Management | Your Property, Our Priority!</div>
      </body></html>
    `);
    printWin.document.close();
    setTimeout(() => printWin.print(), 500);
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Reports" subtitle="Export data as Excel/CSV or PDF" />

      <div className="card p-4 flex flex-col sm:flex-row gap-3 flex-wrap">
        <div><label className="label">From date</label><input className="input" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} /></div>
        <div><label className="label">To date</label><input className="input" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} /></div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {availableReports.map((r) => (
          <button key={r.id} onClick={() => runReport(r.id)} className={`card p-4 text-center transition-shadow hover:shadow-card-hover ${selectedReport === r.id ? 'border-gold-500 bg-gold-50/30' : ''}`}>
            <FileText className="mx-auto text-brand-400 mb-2" size={24} />
            <p className="text-sm font-medium text-brand-700">{r.label}</p>
          </button>
        ))}
      </div>

      {loading && <LoadingState message="Running report..." />}

      {!loading && preview.length > 0 && (
        <div className="space-y-4">
          <div className="flex gap-2">
            <button onClick={exportCSV} className="btn-secondary"><Download size={18} /> Export CSV</button>
            <button onClick={exportPDF} className="btn-secondary"><Printer size={18} /> Export PDF</button>
            <span className="text-sm text-brand-400 self-center ml-2">{preview.length} records</span>
          </div>
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-brand-50 text-brand-600 text-left">
                  <tr>{Object.keys(preview[0]).slice(0, 8).map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-brand-50">
                  {preview.slice(0, 50).map((row, i) => (
                    <tr key={i}>
                      {Object.keys(preview[0]).slice(0, 8).map((h) => <td key={h} className="px-3 py-2 text-brand-600">{row[h] !== null && row[h] !== undefined ? String(row[h]).slice(0, 40) : '-'}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          {preview.length > 50 && <p className="text-sm text-brand-400 text-center">Showing first 50 of {preview.length} records. Export for full data.</p>}
        </div>
      )}
    </div>
  );
}
