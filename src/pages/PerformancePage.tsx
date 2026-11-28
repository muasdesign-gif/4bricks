import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { PageHeader, LoadingState, EmptyState } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { BarChart3, Users, Phone, Calendar, CheckSquare, TrendingUp, TrendingDown, Clock } from 'lucide-react';
import type { Lead, AttendanceSession, DailyWorkLog, StaffProfile } from '@/types';

export function PerformancePage() {
  const { profile } = useAuth();
  const isCeo = profile?.role === 'ceo';
  const [loading, setLoading] = useState(true);
  const [staffList, setStaffList] = useState<StaffProfile[]>([]);
  const [selectedUser, setSelectedUser] = useState('');
  const [metrics, setMetrics] = useState<Record<string, number>>({});
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const load = useCallback(async () => {
    if (isCeo) {
      const { data: staff } = await supabase.from('staff_profiles').select('*').eq('is_active', true).eq('role', 'staff');
      setStaffList((staff || []) as StaffProfile[]);
    }
    setLoading(false);
  }, [isCeo]);

  useEffect(() => { load(); }, [load]);

  const loadMetrics = useCallback(async () => {
    const userId = isCeo ? selectedUser : profile!.id;
    if (!userId) return;
    let leadQuery = supabase.from('leads').select('*').eq('assignee_id', userId).is('deleted_at', null);
    if (dateFrom) leadQuery = leadQuery.gte('created_at', dateFrom);
    if (dateTo) leadQuery = leadQuery.lte('created_at', dateTo + 'T23:59:59');
    const { data: leadsData } = await leadQuery;
    const leads = (leadsData || []) as Lead[];

    let attQuery = supabase.from('attendance_sessions').select('*').eq('user_id', userId);
    if (dateFrom) attQuery = attQuery.gte('check_in', dateFrom);
    if (dateTo) attQuery = attQuery.lte('check_in', dateTo + 'T23:59:59');
    const { data: attData } = await attQuery;

    let workQuery = supabase.from('daily_work_logs').select('*').eq('user_id', userId);
    if (dateFrom) workQuery = workQuery.gte('log_date', dateFrom);
    if (dateTo) workQuery = workQuery.lte('log_date', dateTo);
    const { data: workData } = await workQuery;

    const eventsRes = await supabase.from('lead_events').select('event_type, lead_id').in('lead_id', leads.map((l) => l.id));

    const contacted = (eventsRes.data || []).filter((e) => e.event_type === 'contacted').length;
    const followUps = (eventsRes.data || []).filter((e) => e.event_type === 'follow_up' || e.event_type === 'status_change').length;
    const visits = (eventsRes.data || []).filter((e) => e.event_type === 'visit_completed').length;
    const overdue = leads.filter((l) => l.next_follow_up && l.next_follow_up < new Date().toISOString().slice(0, 10) && !['Closed Won', 'Closed Lost'].includes(l.status)).length;

    setMetrics({
      assignedLeads: leads.length,
      contacted,
      contactEvents: contacted,
      followUps,
      visitsCompleted: visits,
      closedWon: leads.filter((l) => l.status === 'Closed Won').length,
      closedLost: leads.filter((l) => l.status === 'Closed Lost').length,
      overdue,
      attendanceDays: (attData || []).length,
      workSubmissions: (workData || []).length,
    });
  }, [isCeo, selectedUser, profile, dateFrom, dateTo]);

  useEffect(() => { if (!loading) loadMetrics(); }, [loading, loadMetrics]);

  if (loading) return <LoadingState />;

  const cards = [
    { label: 'Assigned Leads', value: metrics.assignedLeads || 0, icon: Users, accent: 'brand' as const },
    { label: 'Contacted Leads', value: metrics.contacted || 0, icon: Phone, accent: 'info' as const },
    { label: 'Contact Events', value: metrics.contactEvents || 0, icon: Phone, accent: 'info' as const },
    { label: 'Follow-ups', value: metrics.followUps || 0, icon: Clock, accent: 'warning' as const },
    { label: 'Visits Completed', value: metrics.visitsCompleted || 0, icon: CheckSquare, accent: 'success' as const },
    { label: 'Closed Won', value: metrics.closedWon || 0, icon: TrendingUp, accent: 'success' as const },
    { label: 'Closed Lost', value: metrics.closedLost || 0, icon: TrendingDown, accent: 'error' as const },
    { label: 'Overdue Leads', value: metrics.overdue || 0, icon: Clock, accent: 'error' as const },
    { label: 'Attendance Days', value: metrics.attendanceDays || 0, icon: Calendar, accent: 'brand' as const },
    { label: 'Work Submissions', value: metrics.workSubmissions || 0, icon: CheckSquare, accent: 'brand' as const },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={isCeo ? 'Performance' : 'My Performance'} subtitle="Metrics calculated from actual records" />

      <div className="card p-4 flex flex-col sm:flex-row gap-3 flex-wrap">
        {isCeo && (
          <select className="input sm:w-48" value={selectedUser} onChange={(e) => setSelectedUser(e.target.value)}>
            <option value="">Select staff...</option>
            {staffList.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </select>
        )}
        <div><label className="label">From date</label><input className="input" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} /></div>
        <div><label className="label">To date</label><input className="input" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} /></div>
      </div>

      {(!isCeo || selectedUser) ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {cards.map((c) => {
            const Icon = c.icon;
            const accentMap: Record<string, string> = { brand: 'bg-brand-100 text-brand-700', info: 'bg-info-50 text-info-700', success: 'bg-success-50 text-success-700', warning: 'bg-warning-50 text-warning-700', error: 'bg-error-50 text-error-700' };
            return (
              <div key={c.label} className="card p-4">
                <div className={`p-2 rounded-lg ${accentMap[c.accent]} inline-flex mb-2`}><Icon size={18} /></div>
                <p className="text-2xl font-serif font-bold text-brand-800">{c.value}</p>
                <p className="text-2xs uppercase tracking-wide text-brand-400 font-semibold mt-1">{c.label}</p>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState icon={BarChart3} title="Select a staff member" message="Choose a staff member to view their performance metrics." />
      )}

      <div className="card p-4">
        <h3 className="text-sm font-semibold text-brand-700 mb-2">Metric Definitions</h3>
        <ul className="text-xs text-brand-500 space-y-1">
          <li><strong>Assigned Leads:</strong> Total leads currently assigned to the staff member</li>
          <li><strong>Contacted Leads:</strong> Distinct leads with at least one "contacted" event</li>
          <li><strong>Visits Completed:</strong> Leads with a "visit completed" event</li>
          <li><strong>Overdue:</strong> Active leads past their follow-up date (closed leads excluded)</li>
          <li><strong>Attendance Days:</strong> Total check-in sessions in the date range</li>
          <li><strong>Work Submissions:</strong> Daily work logs submitted in the date range</li>
        </ul>
      </div>
    </div>
  );
}
