import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { PageHeader, KpiCard, LoadingState, ErrorState } from '@/components/ui';
import { formatPKR, formatDate, todayInKarachi, timeAgo, getGreeting } from '@/lib/format';
import { Users, CalendarClock, CheckSquare, TrendingUp, CalendarCheck, ClipboardList, Bell } from 'lucide-react';
import type { Lead, Notification } from '@/types';

export function StaffDashboard({ onNavigate }: { onNavigate: (v: string) => void }) {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stats, setStats] = useState({ myLeads: 0, overdue: 0, plannedVisits: 0, closedWon: 0 });
  const [checkedIn, setCheckedIn] = useState(false);
  const [recentLeads, setRecentLeads] = useState<Lead[]>([]);
  const [notifs, setNotifs] = useState<Notification[]>([]);

  const load = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const today = todayInKarachi();
      const [leadsRes, overdueRes, plannedRes, wonRes, attRes, leadsList, notifRes] = await Promise.all([
        supabase.from('leads').select('id', { count: 'exact', head: true }).eq('assignee_id', profile.id).is('deleted_at', null),
        supabase.from('leads').select('id', { count: 'exact', head: true }).eq('assignee_id', profile.id).lt('next_follow_up', today).is('deleted_at', null).not('status', 'in', '("Closed Won","Closed Lost")'),
        supabase.from('leads').select('id', { count: 'exact', head: true }).eq('assignee_id', profile.id).eq('status', 'Visit Planned').is('deleted_at', null),
        supabase.from('leads').select('id', { count: 'exact', head: true }).eq('assignee_id', profile.id).eq('status', 'Closed Won').is('deleted_at', null),
        supabase.from('attendance_sessions').select('id').eq('user_id', profile.id).is('check_out', null).order('check_in', { ascending: false }).limit(1).maybeSingle(),
        supabase.from('leads').select('lead_code, name, status, next_follow_up').eq('assignee_id', profile.id).is('deleted_at', null).order('created_at', { ascending: false }).limit(5),
        supabase.from('notifications').select('*').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(5),
      ]);
      setStats({
        myLeads: leadsRes.count || 0,
        overdue: overdueRes.count || 0,
        plannedVisits: plannedRes.count || 0,
        closedWon: wonRes.count || 0,
      });
      setCheckedIn(!!attRes.data);
      setRecentLeads((leadsList.data || []) as unknown as Lead[]);
      setNotifs((notifRes.data || []) as Notification[]);
    } catch (err) {
      setError((err as Error).message);
    }
    setLoading(false);
  }, [profile]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCheckIn() {
    if (!profile) return;
    const { error } = await supabase.from('attendance_sessions').insert({ user_id: profile.id });
    if (error) { setError(error.message); return; }
    load();
  }

  async function handleCheckOut() {
    if (!profile) return;
    const { data } = await supabase
      .from('attendance_sessions')
      .select('id')
      .eq('user_id', profile.id)
      .is('check_out', null)
      .order('check_in', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (data) {
      await supabase.from('attendance_sessions').update({ check_out: new Date().toISOString() }).eq('id', data.id);
      load();
    }
  }

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="space-y-6">
      <PageHeader title={`${getGreeting()}, ${profile?.full_name}`} subtitle="Your work overview and quick actions" />

      {/* Attendance check-in/out */}
      <div className="card p-5 flex items-center justify-between flex-wrap gap-4">
        <div>
          <p className="text-sm text-brand-400">{todayInKarachi() === new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' }) ? 'Today' : formatDate(new Date().toISOString())}</p>
          <p className="text-lg font-serif font-semibold text-brand-800">
            {checkedIn ? 'You are checked in' : 'You have not checked in today'}
          </p>
        </div>
        {checkedIn ? (
          <button onClick={handleCheckOut} className="btn-secondary">Check Out</button>
        ) : (
          <button onClick={handleCheckIn} className="btn-gold">Check In</button>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard label="My Leads" value={stats.myLeads} icon={Users} accent="brand" onClick={() => onNavigate('clients')} />
        <KpiCard label="Overdue Follow-ups" value={stats.overdue} icon={CalendarClock} accent="error" onClick={() => onNavigate('followups')} />
        <KpiCard label="Planned Visits" value={stats.plannedVisits} icon={CheckSquare} accent="info" onClick={() => onNavigate('followups')} />
        <KpiCard label="Closed Won" value={stats.closedWon} icon={TrendingUp} accent="success" />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-serif font-semibold text-brand-800">My Recent Leads</h2>
            <button onClick={() => onNavigate('clients')} className="text-sm text-gold-600 hover:text-gold-700 font-medium">View all</button>
          </div>
          <div className="space-y-3">
            {recentLeads.length === 0 ? (
              <p className="text-sm text-brand-400">No leads assigned to you yet.</p>
            ) : (
              recentLeads.map((lead) => (
                <div key={lead.id} className="flex items-center justify-between py-2 border-b border-brand-50 last:border-0">
                  <div>
                    <p className="text-sm font-medium text-brand-800">{lead.name}</p>
                    <p className="text-xs text-brand-400">{lead.lead_code} · {lead.next_follow_up ? `Follow-up: ${formatDate(lead.next_follow_up)}` : 'No follow-up'}</p>
                  </div>
                  <span className="badge-neutral badge">{lead.status}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-serif font-semibold text-brand-800">Notifications</h2>
            <button onClick={() => onNavigate('notifications')} className="text-sm text-gold-600 hover:text-gold-700 font-medium">View all</button>
          </div>
          <div className="space-y-3">
            {notifs.length === 0 ? (
              <p className="text-sm text-brand-400">No notifications.</p>
            ) : (
              notifs.map((notif) => (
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

      <div className="card p-6">
        <h2 className="text-lg font-serif font-semibold text-brand-800 mb-4">Quick Actions</h2>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => onNavigate('work')} className="btn-secondary text-sm">Submit Daily Work</button>
          <button onClick={() => onNavigate('leave')} className="btn-secondary text-sm">Request Leave</button>
          <button onClick={() => onNavigate('attendance')} className="btn-secondary text-sm">My Attendance</button>
          <button onClick={() => onNavigate('properties')} className="btn-secondary text-sm">Browse Properties</button>
          <button onClick={() => onNavigate('salary')} className="btn-secondary text-sm">My Salary Slips</button>
        </div>
      </div>
    </div>
  );
}
