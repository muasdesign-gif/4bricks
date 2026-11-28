import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/context/ToastContext';
import { PageHeader, LoadingState, EmptyState } from '@/components/ui';
import { formatDate, todayInKarachi } from '@/lib/format';
import { ClipboardList, Plus, Edit } from 'lucide-react';
import type { DailyWorkLog, StaffProfile, Lead } from '@/types';

export function WorkPage() {
  const { profile } = useAuth();
  const isCeo = profile?.role === 'ceo';
  const { toast } = useToast();
  const [logs, setLogs] = useState<(DailyWorkLog & { staff?: StaffProfile })[]>([]);
  const [staffList, setStaffList] = useState<StaffProfile[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<DailyWorkLog | null>(null);
  const [selectedUser, setSelectedUser] = useState('');

  const load = useCallback(async () => {
    let query = supabase.from('daily_work_logs').select('*').order('log_date', { ascending: false });
    if (!isCeo) query = query.eq('user_id', profile!.id);
    const { data } = await query;
    let workLogs = (data || []) as DailyWorkLog[];
    if (isCeo) {
      const [staffRes, leadsRes] = await Promise.all([
        supabase.from('staff_profiles').select('*').eq('is_active', true),
        supabase.from('leads').select('id, name, lead_code').is('deleted_at', null),
      ]);
      setStaffList((staffRes.data || []) as StaffProfile[]);
      setLeads((leadsRes.data || []) as Lead[]);
      const staffMap = new Map(((staffRes.data || []) as StaffProfile[]).map((s) => [s.id, s]));
      workLogs = workLogs.map((l) => ({ ...l, staff: staffMap.get(l.user_id) }));
    } else {
      const leadsRes = await supabase.from('leads').select('id, name, lead_code').eq('assignee_id', profile!.id).is('deleted_at', null);
      setLeads((leadsRes.data || []) as Lead[]);
    }
    setLogs(workLogs);
    setLoading(false);
  }, [profile, isCeo]);

  useEffect(() => { load(); }, [load]);

  async function handleSave(data: { log_date: string; completed_tasks: string; pending_actions: string; notes: string; linked_lead_ids: string[] }) {
    try {
      if (editing) {
        await supabase.from('daily_work_logs').update({ ...data, updated_at: new Date().toISOString() }).eq('id', editing.id);
        toast('Work log updated', 'success');
      } else {
        const { data: existing } = await supabase.from('daily_work_logs').select('id').eq('user_id', profile!.id).eq('log_date', data.log_date).maybeSingle();
        if (existing) { toast('A log already exists for this date. Edit it instead.', 'error'); return; }
        await supabase.from('daily_work_logs').insert({ ...data, user_id: profile!.id });
        toast('Work log submitted', 'success');
      }
      setShowForm(false);
      setEditing(null);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  if (loading) return <LoadingState />;
  const filtered = isCeo && selectedUser ? logs.filter((l) => l.user_id === selectedUser) : logs;
  const today = todayInKarachi();

  return (
    <div className="space-y-6">
      <PageHeader title={isCeo ? 'Daily Work' : 'My Daily Work'} subtitle="Daily work submissions and tasks" actions={!isCeo && <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-gold"><Plus size={18} /> New Log</button>} />

      {isCeo && (
        <div className="card p-4">
          <select className="input sm:w-52" value={selectedUser} onChange={(e) => setSelectedUser(e.target.value)}>
            <option value="">All staff</option>
            {staffList.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </select>
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No work logs" />
      ) : (
        <div className="space-y-3">
          {filtered.map((log) => (
            <div key={log.id} className="card p-5">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <p className="font-medium text-brand-800">{isCeo ? log.staff?.full_name || 'Unknown' : 'My log'} — {formatDate(log.log_date)}</p>
                  {log.linked_lead_ids.length > 0 && (
                    <p className="text-xs text-gold-600 mt-0.5">Linked leads: {log.linked_lead_ids.length}</p>
                  )}
                </div>
                {!isCeo && log.user_id === profile?.id && (
                  <button onClick={() => { setEditing(log); setShowForm(true); }} className="btn-ghost p-2"><Edit size={16} /></button>
                )}
              </div>
              {log.completed_tasks && <div className="text-sm text-brand-600 mb-2"><strong>Completed:</strong> {log.completed_tasks}</div>}
              {log.pending_actions && <div className="text-sm text-brand-600 mb-2"><strong>Pending:</strong> {log.pending_actions}</div>}
              {log.notes && <div className="text-sm text-brand-400"><strong>Notes:</strong> {log.notes}</div>}
            </div>
          ))}
        </div>
      )}

      {showForm && <WorkFormModal log={editing} leads={leads} onClose={() => { setShowForm(false); setEditing(null); }} onSave={handleSave} />}
    </div>
  );
}

function WorkFormModal({ log, leads, onClose, onSave }: { log: DailyWorkLog | null; leads: Lead[]; onClose: () => void; onSave: (data: { log_date: string; completed_tasks: string; pending_actions: string; notes: string; linked_lead_ids: string[] }) => void }) {
  const [form, setForm] = useState({
    log_date: log?.log_date || todayInKarachi(),
    completed_tasks: log?.completed_tasks || '',
    pending_actions: log?.pending_actions || '',
    notes: log?.notes || '',
    linked_lead_ids: log?.linked_lead_ids || [],
  });

  function toggleLead(id: string) {
    setForm((prev) => ({
      ...prev,
      linked_lead_ids: prev.linked_lead_ids.includes(id)
        ? prev.linked_lead_ids.filter((l) => l !== id)
        : [...prev.linked_lead_ids, id],
    }));
  }

  return (
    <Modal open onClose={onClose} title={log ? 'Edit Work Log' : 'New Work Log'} size="lg">
      <form onSubmit={(e) => { e.preventDefault(); onSave(form); }} className="space-y-4">
        <div><label className="label">Date</label><input className="input" type="date" required value={form.log_date} onChange={(e) => setForm({ ...form, log_date: e.target.value })} /></div>
        <div><label className="label">Completed tasks</label><textarea className="input min-h-[80px]" value={form.completed_tasks} onChange={(e) => setForm({ ...form, completed_tasks: e.target.value })} /></div>
        <div><label className="label">Pending actions</label><textarea className="input min-h-[60px]" value={form.pending_actions} onChange={(e) => setForm({ ...form, pending_actions: e.target.value })} /></div>
        <div><label className="label">Notes</label><textarea className="input min-h-[60px]" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
        {leads.length > 0 && (
          <div>
            <label className="label">Link leads</label>
            <div className="max-h-40 overflow-y-auto space-y-1 rounded-lg border border-brand-100 p-3">
              {leads.map((lead) => (
                <label key={lead.id} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={form.linked_lead_ids.includes(lead.id)} onChange={() => toggleLead(lead.id)} className="w-4 h-4 accent-gold-500" />
                  <span className="text-brand-700">{lead.name} ({lead.lead_code})</span>
                </label>
              ))}
            </div>
          </div>
        )}
        <div className="flex gap-3 justify-end">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" className="btn-primary">{log ? 'Save' : 'Submit'}</button>
        </div>
      </form>
    </Modal>
  );
}
