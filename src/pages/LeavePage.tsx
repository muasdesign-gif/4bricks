import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/context/ToastContext';
import { PageHeader, LoadingState, EmptyState } from '@/components/ui';
import { Modal } from '@/components/Modal';
import { formatDate, getStatusBadgeClass, todayInKarachi } from '@/lib/format';
import { CalendarOff, Plus, Check, X } from 'lucide-react';
import type { LeaveRequest, StaffProfile } from '@/types';

const LEAVE_TYPES = ['Casual', 'Sick', 'Annual', 'Unpaid', 'Other'];

export function LeavePage() {
  const { profile } = useAuth();
  const isCeo = profile?.role === 'ceo';
  const { toast } = useToast();
  const [requests, setRequests] = useState<(LeaveRequest & { staff?: StaffProfile })[]>([]);
  const [staffList, setStaffList] = useState<StaffProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [reviewItem, setReviewItem] = useState<LeaveRequest | null>(null);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewAction, setReviewAction] = useState<'Approved' | 'Rejected'>('Approved');

  const load = useCallback(async () => {
    let query = supabase.from('leave_requests').select('*').order('created_at', { ascending: false });
    if (!isCeo) query = query.eq('user_id', profile!.id);
    const { data } = await query;
    let reqs = (data || []) as LeaveRequest[];
    if (isCeo) {
      const { data: staff } = await supabase.from('staff_profiles').select('*');
      const staffMap = new Map(((staff || []) as StaffProfile[]).map((s) => [s.id, s]));
      reqs = reqs.map((r) => ({ ...r, staff: staffMap.get(r.user_id) }));
      setStaffList((staff || []) as StaffProfile[]);
    }
    setRequests(reqs);
    setLoading(false);
  }, [profile, isCeo]);

  useEffect(() => { load(); }, [load]);

  async function handleSubmit(data: { leave_type: string; start_date: string; end_date: string; reason: string }) {
    if (data.start_date > data.end_date) { toast('End date must be after start date', 'error'); return; }
    const { error } = await supabase.from('leave_requests').insert({ ...data, user_id: profile!.id });
    if (error) { toast(error.message, 'error'); return; }
    toast('Leave request submitted', 'success');
    setShowForm(false);
    load();
  }

  async function handleReview() {
    if (!reviewItem) return;
    const { error } = await supabase.from('leave_requests').update({
      status: reviewAction,
      review_comment: reviewComment,
      reviewed_by: profile?.id,
      reviewed_at: new Date().toISOString(),
    }).eq('id', reviewItem.id);
    if (error) { toast(error.message, 'error'); return; }
    toast(`Leave ${reviewAction.toLowerCase()}`, 'success');
    setReviewItem(null);
    setReviewComment('');
    load();
  }

  async function handleCancel(req: LeaveRequest) {
    await supabase.from('leave_requests').update({ status: 'Cancelled' }).eq('id', req.id);
    load();
  }

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader title={isCeo ? 'Leave' : 'My Leave'} subtitle="Leave requests and approvals" actions={!isCeo && <button onClick={() => setShowForm(true)} className="btn-gold"><Plus size={18} /> Request Leave</button>} />

      {requests.length === 0 ? (
        <EmptyState icon={CalendarOff} title="No leave requests" />
      ) : (
        <div className="space-y-3">
          {requests.map((req) => (
            <div key={req.id} className="card p-4 flex items-center justify-between flex-wrap gap-3">
              <div>
                <p className="font-medium text-brand-800">{isCeo ? req.staff?.full_name || 'Unknown' : req.leave_type} · {req.leave_type}</p>
                <p className="text-sm text-brand-500">{formatDate(req.start_date)} — {formatDate(req.end_date)}</p>
                {req.reason && <p className="text-sm text-brand-400 mt-1">{req.reason}</p>}
                {req.review_comment && <p className="text-sm text-brand-500 mt-1 italic">Review: {req.review_comment}</p>}
              </div>
              <div className="flex items-center gap-3">
                <span className={getStatusBadgeClass(req.status)}>{req.status}</span>
                {isCeo && req.status === 'Pending' && (
                  <button onClick={() => { setReviewItem(req); setReviewAction('Approved'); setReviewComment(''); }} className="btn-gold text-sm"><Check size={14} /> Review</button>
                )}
                {!isCeo && req.status === 'Pending' && (
                  <button onClick={() => handleCancel(req)} className="btn-ghost text-sm text-error-500"><X size={14} /> Cancel</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && <LeaveFormModal onClose={() => setShowForm(false)} onSave={handleSubmit} />}
      {reviewItem && (
        <Modal open onClose={() => setReviewItem(null)} title="Review Leave Request" size="sm">
          <div className="space-y-4">
            <div className="text-sm text-brand-600">
              <p><strong>{reviewItem.leave_type}</strong>: {formatDate(reviewItem.start_date)} — {formatDate(reviewItem.end_date)}</p>
              {reviewItem.reason && <p className="mt-2">{reviewItem.reason}</p>}
            </div>
            <div>
              <label className="label">Comment</label>
              <textarea className="input min-h-[60px]" value={reviewComment} onChange={(e) => setReviewComment(e.target.value)} />
            </div>
            <div className="flex gap-2 justify-end">
              <button onClick={() => { setReviewAction('Rejected'); }} className="btn-danger text-sm"><X size={14} /> Reject</button>
              <button onClick={() => { setReviewAction('Approved'); handleReview(); }} className="btn-gold text-sm"><Check size={14} /> Approve</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function LeaveFormModal({ onClose, onSave }: { onClose: () => void; onSave: (data: { leave_type: string; start_date: string; end_date: string; reason: string }) => void }) {
  const [form, setForm] = useState({ leave_type: 'Casual', start_date: todayInKarachi(), end_date: todayInKarachi(), reason: '' });
  return (
    <Modal open onClose={onClose} title="Request Leave" size="md">
      <form onSubmit={(e) => { e.preventDefault(); onSave(form); }} className="space-y-4">
        <div>
          <label className="label">Leave type</label>
          <select className="input" value={form.leave_type} onChange={(e) => setForm({ ...form, leave_type: e.target.value })}>
            {LEAVE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label className="label">Start date</label><input className="input" type="date" required value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></div>
          <div><label className="label">End date</label><input className="input" type="date" required value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></div>
        </div>
        <div><label className="label">Reason</label><textarea className="input min-h-[60px]" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></div>
        <div className="flex gap-3 justify-end">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" className="btn-primary">Submit Request</button>
        </div>
      </form>
    </Modal>
  );
}
