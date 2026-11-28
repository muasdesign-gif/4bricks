import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { PageHeader, KpiCard, LoadingState, ErrorState } from '@/components/ui';
import { formatPKR, formatDate, todayInKarachi, timeAgo } from '@/lib/format';
import {
  Users, CalendarClock, Building2, CheckSquare, TrendingUp, TrendingDown,
  Wallet, Banknote, UserCircle, CalendarOff, ClipboardList, Bell, Activity,
} from 'lucide-react';
import type { Lead, Notification } from '@/types';

type DashboardData = {
  activeStaff: number;
  incomingLeads: number;
  assignedLeads: number;
  overdueFollowups: number;
  plannedVisits: number;
  completedVisits: number;
  closedWon: number;
  closedLost: number;
  approvedProperties: number;
  pendingProperties: number;
  onLeaveToday: number;
  missingWorkUpdates: number;
  totalIncome: number;
  totalExpense: number;
  netAmount: number;
  outstandingPayments: number;
};

export function CeoDashboard({ onNavigate }: { onNavigate: (v: string) => void }) {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [recentLeads, setRecentLeads] = useState<Lead[]>([]);
  const [recentNotifs, setRecentNotifs] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const today = todayInKarachi();
      const [
        staffRes, incomingRes, assignedRes, overdueRes, plannedRes, completedRes,
        wonRes, lostRes, approvedPropRes, pendingPropRes, leaveRes, workRes,
        incomeRes, expenseRes, outstandingRes, leadsRes, notifRes,
      ] = await Promise.all([
        supabase.from('staff_profiles').select('id', { count: 'exact', head: true }).eq('is_active', true).eq('role', 'staff'),
        supabase.from('leads').select('id', { count: 'exact', head: true }).is('assignee_id', null).is('deleted_at', null),
        supabase.from('leads').select('id', { count: 'exact', head: true }).not('assignee_id', 'is', null).is('deleted_at', null),
        supabase.from('leads').select('id', { count: 'exact', head: true }).lt('next_follow_up', today).is('deleted_at', null).not('status', 'in', '("Closed Won","Closed Lost")'),
        supabase.from('leads').select('id', { count: 'exact', head: true }).eq('status', 'Visit Planned').is('deleted_at', null),
        supabase.from('leads').select('id', { count: 'exact', head: true }).eq('status', 'Visit Completed').is('deleted_at', null),
        supabase.from('leads').select('id', { count: 'exact', head: true }).eq('status', 'Closed Won').is('deleted_at', null),
        supabase.from('leads').select('id', { count: 'exact', head: true }).eq('status', 'Closed Lost').is('deleted_at', null),
        supabase.from('properties').select('id', { count: 'exact', head: true }).eq('approval_status', 'Approved').is('deleted_at', null),
        supabase.from('properties').select('id', { count: 'exact', head: true }).eq('approval_status', 'Pending Review').is('deleted_at', null),
        supabase.from('leave_requests').select('id', { count: 'exact', head: true }).eq('status', 'Approved').lte('start_date', today).gte('end_date', today),
        supabase.from('daily_work_logs').select('user_id', { count: 'exact', head: true }).eq('log_date', today),
        supabase.from('finance_entries').select('amount', { count: 'exact', head: true }).eq('type', 'Income').eq('status', 'Posted'),
        supabase.from('finance_entries').select('amount', { count: 'exact', head: true }).eq('type', 'Expense').eq('status', 'Posted'),
        supabase.from('payments').select('amount', { count: 'exact', head: true }).eq('status', 'Pending'),
        supabase.from('leads').select('lead_code, name, status, created_at, phone').is('deleted_at', null).order('created_at', { ascending: false }).limit(5),
        supabase.from('notifications').select('*').eq('user_id', user!.id).order('created_at', { ascending: false }).limit(5),
      ]);

      const incomeTotal = (incomeRes.data as unknown as { amount: number }[] | null)?.reduce((s, r) => s + (r.amount || 0), 0) || 0;
      const expenseTotal = (expenseRes.data as unknown as { amount: number }[] | null)?.reduce((s, r) => s + (r.amount || 0), 0) || 0;
      const outstandingTotal = (outstandingRes.data as unknown as { amount: number }[] | null)?.reduce((s, r) => s + (r.amount || 0), 0) || 0;

      setData({
        activeStaff: staffRes.count || 0,
        incomingLeads: incomingRes.count || 0,
        assignedLeads: assignedRes.count || 0,
        overdueFollowups: overdueRes.count || 0,
        plannedVisits: plannedRes.count || 0,
        completedVisits: completedRes.count || 0,
        closedWon: wonRes.count || 0,
        closedLost: lostRes.count || 0,
        approvedProperties: approvedPropRes.count || 0,
        pendingProperties: pendingPropRes.count || 0,
        onLeaveToday: leaveRes.count || 0,
        missingWorkUpdates: workRes.count || 0,
        totalIncome: incomeTotal,
        totalExpense: expenseTotal,
        netAmount: incomeTotal - expenseTotal,
        outstandingPayments: outstandingTotal,
      });
      setRecentLeads((leadsRes.data || []) as unknown as Lead[]);
      setRecentNotifs((notifRes.data || []) as Notification[]);
    } catch (err) {
      setError((err as Error).message);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState />;
  if (error || !data) return <ErrorState message={error || 'Failed to load dashboard'} />;

  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" subtitle="Company-wide overview and quick actions" />

      {/* Quick stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        <KpiCard label="Active Staff" value={data.activeStaff} icon={UserCircle} accent="brand" onClick={() => onNavigate('staff')} />
        <KpiCard label="Incoming Leads" value={data.incomingLeads} icon={Users} accent="info" onClick={() => onNavigate('clients')} />
        <KpiCard label="Assigned Leads" value={data.assignedLeads} icon={Users} accent="success" onClick={() => onNavigate('clients')} />
        <KpiCard label="Overdue Follow-ups" value={data.overdueFollowups} icon={CalendarClock} accent="error" onClick={() => onNavigate('followups')} />
        <KpiCard label="Planned Visits" value={data.plannedVisits} icon={CalendarClock} accent="info" onClick={() => onNavigate('followups')} />
        <KpiCard label="Completed Visits" value={data.completedVisits} icon={CheckSquare} accent="success" />
        <KpiCard label="Closed Won" value={data.closedWon} icon={TrendingUp} accent="success" />
        <KpiCard label="Closed Lost" value={data.closedLost} icon={TrendingDown} accent="error" />
        <KpiCard label="Approved Properties" value={data.approvedProperties} icon={Building2} accent="success" onClick={() => onNavigate('properties')} />
        <KpiCard label="Pending Approvals" value={data.pendingProperties} icon={CheckSquare} accent="warning" onClick={() => onNavigate('approvals')} />
        <KpiCard label="On Leave Today" value={data.onLeaveToday} icon={CalendarOff} accent="warning" onClick={() => onNavigate('leave')} />
        <KpiCard label="Work Updates Today" value={data.missingWorkUpdates} icon={ClipboardList} accent="brand" onClick={() => onNavigate('work')} />
      </div>

      {/* Finance summary */}
      <div className="card p-6">
        <h2 className="text-lg font-serif font-semibold text-brand-800 mb-4">Financial Summary</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-lg bg-success-50 p-4">
            <p className="text-2xs font-semibold uppercase tracking-wide text-success-700">Total Income</p>
            <p className="text-xl font-serif font-bold text-success-700 mt-1">{formatPKR(data.totalIncome)}</p>
          </div>
          <div className="rounded-lg bg-error-50 p-4">
            <p className="text-2xs font-semibold uppercase tracking-wide text-error-700">Total Expense</p>
            <p className="text-xl font-serif font-bold text-error-700 mt-1">{formatPKR(data.totalExpense)}</p>
          </div>
          <div className="rounded-lg bg-brand-100 p-4">
            <p className="text-2xs font-semibold uppercase tracking-wide text-brand-600">Net</p>
            <p className={`text-xl font-serif font-bold mt-1 ${data.netAmount >= 0 ? 'text-success-700' : 'text-error-700'}`}>{formatPKR(data.netAmount)}</p>
          </div>
          <div className="rounded-lg bg-warning-50 p-4">
            <p className="text-2xs font-semibold uppercase tracking-wide text-warning-700">Outstanding</p>
            <p className="text-xl font-serif font-bold text-warning-700 mt-1">{formatPKR(data.outstandingPayments)}</p>
          </div>
        </div>
        <div className="flex gap-2 mt-4">
          <button onClick={() => onNavigate('accounts')} className="btn-secondary text-sm">View Accounts</button>
          <button onClick={() => onNavigate('payments')} className="btn-secondary text-sm">View Payments</button>
        </div>
      </div>

      {/* Recent leads + notifications */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-serif font-semibold text-brand-800">Recent Leads</h2>
            <button onClick={() => onNavigate('clients')} className="text-sm text-gold-600 hover:text-gold-700 font-medium">View all</button>
          </div>
          <div className="space-y-3">
            {recentLeads.length === 0 ? (
              <p className="text-sm text-brand-400">No leads yet.</p>
            ) : (
              recentLeads.map((lead) => (
                <div key={lead.id} className="flex items-center justify-between py-2 border-b border-brand-50 last:border-0">
                  <div>
                    <p className="text-sm font-medium text-brand-800">{lead.name}</p>
                    <p className="text-xs text-brand-400">{lead.lead_code} · {formatDate(lead.created_at)}</p>
                  </div>
                  <span className={`badge ${lead.status === 'Closed Won' ? 'badge-success' : lead.status === 'Closed Lost' ? 'badge-error' : 'badge-neutral'}`}>
                    {lead.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-serif font-semibold text-brand-800">Recent Notifications</h2>
            <button onClick={() => onNavigate('notifications')} className="text-sm text-gold-600 hover:text-gold-700 font-medium">View all</button>
          </div>
          <div className="space-y-3">
            {recentNotifs.length === 0 ? (
              <p className="text-sm text-brand-400">No notifications.</p>
            ) : (
              recentNotifs.map((notif) => (
                <div key={notif.id} className="flex items-start gap-3 py-2 border-b border-brand-50 last:border-0">
                  <Bell size={16} className="text-gold-500 mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-brand-800">{notif.title}</p>
                    <p className="text-xs text-brand-400">{timeAgo(notif.created_at)}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Quick actions */}
      <div className="card p-6">
        <h2 className="text-lg font-serif font-semibold text-brand-800 mb-4">Quick Actions</h2>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => onNavigate('clients')} className="btn-secondary text-sm">View Clients</button>
          <button onClick={() => onNavigate('properties')} className="btn-secondary text-sm">Properties</button>
          <button onClick={() => onNavigate('approvals')} className="btn-secondary text-sm">Review Approvals</button>
          <button onClick={() => onNavigate('staff')} className="btn-secondary text-sm">Manage Staff</button>
          <button onClick={() => onNavigate('accounts')} className="btn-secondary text-sm">Add Transaction</button>
          <button onClick={() => onNavigate('payroll')} className="btn-secondary text-sm">Payroll</button>
          <button onClick={() => onNavigate('activity')} className="btn-secondary text-sm">Activity Log</button>
        </div>
      </div>
    </div>
  );
}
