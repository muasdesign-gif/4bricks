import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/context/ToastContext';
import { PageHeader, LoadingState, ErrorState, EmptyState } from '@/components/ui';
import { Modal } from '@/components/Modal';
import { formatDateTime, formatDate, todayInKarachi } from '@/lib/format';
import { CalendarCheck, LogIn, LogOut, Clock, AlertCircle } from 'lucide-react';
import type { AttendanceSession, StaffProfile } from '@/types';

export function AttendancePage() {
  const { profile } = useAuth();
  const isCeo = profile?.role === 'ceo';
  const { toast } = useToast();
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [staffList, setStaffList] = useState<StaffProfile[]>([]);
  const [selectedUser, setSelectedUser] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openSession, setOpenSession] = useState<AttendanceSession | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    let query = supabase.from('attendance_sessions').select('*').order('check_in', { ascending: false }).limit(100);
    if (!isCeo) {
      query = query.eq('user_id', profile!.id);
    }
    const { data, error } = await query;
    if (error) setError(error.message);
    else {
      setSessions((data || []) as AttendanceSession[]);
      const open = (data || []).find((s) => !s.check_out);
      setOpenSession((open as AttendanceSession) || null);
    }
    if (isCeo) {
      const { data: staff } = await supabase.from('staff_profiles').select('*').eq('is_active', true).order('full_name');
      setStaffList((staff || []) as StaffProfile[]);
    }
    setLoading(false);
  }, [profile, isCeo]);

  useEffect(() => { load(); }, [load]);

  async function handleCheckIn() {
    const { error } = await supabase.from('attendance_sessions').insert({ user_id: profile!.id });
    if (error) { toast(error.message, 'error'); return; }
    toast('Checked in', 'success');
    load();
  }

  async function handleCheckOut() {
    if (!openSession) return;
    const { error } = await supabase.from('attendance_sessions').update({ check_out: new Date().toISOString() }).eq('id', openSession.id);
    if (error) { toast(error.message, 'error'); return; }
    toast('Checked out', 'success');
    load();
  }

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;

  const filteredSessions = isCeo && selectedUser ? sessions.filter((s) => s.user_id === selectedUser) : sessions;
  const today = todayInKarachi();

  return (
    <div className="space-y-6">
      <PageHeader title={isCeo ? 'Attendance' : 'My Attendance'} subtitle="Check-in and check-out records" />

      {!isCeo && (
        <div className="card p-5 flex items-center justify-between flex-wrap gap-4">
          <div>
            <p className="text-lg font-serif font-semibold text-brand-800">{openSession ? 'Currently checked in' : 'Not checked in'}</p>
            {openSession && <p className="text-sm text-brand-400">Since {formatDateTime(openSession.check_in)}</p>}
          </div>
          {openSession ? (
            <button onClick={handleCheckOut} className="btn-secondary"><LogOut size={18} /> Check Out</button>
          ) : (
            <button onClick={handleCheckIn} className="btn-gold"><LogIn size={18} /> Check In</button>
          )}
        </div>
      )}

      {isCeo && (
        <div className="card p-4 flex gap-3 flex-wrap">
          <select className="input sm:w-52" value={selectedUser} onChange={(e) => setSelectedUser(e.target.value)}>
            <option value="">All staff</option>
            {staffList.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </select>
        </div>
      )}

      {filteredSessions.length === 0 ? (
        <EmptyState icon={CalendarCheck} title="No attendance records" />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[600px]">
              <thead className="bg-brand-50 text-brand-600 text-left">
                <tr>
                  {isCeo && <th className="px-4 py-3 font-semibold">Staff</th>}
                  <th className="px-4 py-3 font-semibold">Check In</th>
                  <th className="px-4 py-3 font-semibold">Check Out</th>
                  <th className="px-4 py-3 font-semibold">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-50">
                {filteredSessions.map((s) => {
                  const duration = s.check_out ? Math.round((new Date(s.check_out).getTime() - new Date(s.check_in).getTime()) / 60000) : null;
                  const staffMember = staffList.find((st) => st.id === s.user_id);
                  return (
                    <tr key={s.id} className="table-row-hover">
                      {isCeo && <td className="px-4 py-3 font-medium text-brand-800">{staffMember?.full_name || s.user_id.slice(0, 8)}</td>}
                      <td className="px-4 py-3 text-brand-600">{formatDateTime(s.check_in)}</td>
                      <td className="px-4 py-3 text-brand-600">{s.check_out ? formatDateTime(s.check_out) : <span className="badge-info badge">Active</span>}</td>
                      <td className="px-4 py-3 text-brand-600">
                        {duration ? `${Math.floor(duration / 60)}h ${duration % 60}m` : '-'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
