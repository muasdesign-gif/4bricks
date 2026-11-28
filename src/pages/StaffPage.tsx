import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { callAdminFunction } from '@/lib/supabase';
import { useToast } from '@/context/ToastContext';
import { supabase } from '@/lib/supabase';
import { PageHeader, LoadingState, EmptyState } from '@/components/ui';
import { Modal, ConfirmDialog } from '@/components/Modal';
import { formatDate } from '@/lib/format';
import { Plus, Edit, KeyRound, UserCheck, UserX, Shield } from 'lucide-react';
import type { StaffProfile, StaffPermissions } from '@/types';

const PERMISSION_KEYS: { key: keyof StaffPermissions; label: string }[] = [
  { key: 'can_submit_properties', label: 'Submit Properties' },
  { key: 'can_edit_own_pending', label: 'Edit Own Pending Submissions' },
  { key: 'can_delete', label: 'Delete Records' },
  { key: 'can_import', label: 'Bulk Import' },
  { key: 'can_export', label: 'Export Data' },
  { key: 'can_view_agents', label: 'View Agents' },
];

export function StaffPage() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [staff, setStaff] = useState<StaffProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState<StaffProfile | null>(null);
  const [showPerms, setShowPerms] = useState<StaffProfile | null>(null);
  const [showReset, setShowReset] = useState<StaffProfile | null>(null);
  const [showToggle, setShowToggle] = useState<StaffProfile | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from('staff_profiles').select('*').order('created_at', { ascending: false });
    setStaff((data || []) as StaffProfile[]);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleCreate(data: { email: string; password: string; full_name: string; phone?: string; designation?: string; role?: 'ceo' | 'staff'; permissions?: StaffPermissions }) {
    try {
      await callAdminFunction({ action: 'create_staff', ...data });
      toast('Staff account created', 'success');
      setShowCreate(false);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  async function handleReset(staff: StaffProfile, password: string) {
    try {
      await callAdminFunction({ action: 'reset_password', user_id: staff.id, password });
      toast('Password reset', 'success');
      setShowReset(null);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  async function handleToggle(staff: StaffProfile) {
    try {
      await callAdminFunction({ action: 'toggle_active', user_id: staff.id, is_active: !staff.is_active });
      toast(staff.is_active ? 'Staff deactivated' : 'Staff activated', 'success');
      setShowToggle(null);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  async function handlePerms(staff: StaffProfile, perms: StaffPermissions) {
    try {
      await callAdminFunction({ action: 'update_permissions', user_id: staff.id, permissions: perms });
      toast('Permissions updated', 'success');
      setShowPerms(null);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff"
        subtitle="Manage staff accounts and permissions"
        actions={<button onClick={() => setShowCreate(true)} className="btn-gold"><Plus size={18} /> Add Staff</button>}
      />

      {staff.length === 0 ? (
        <EmptyState icon={UserCheck} title="No staff accounts" message="Create staff accounts to assign leads and work." />
      ) : (
        <div className="card overflow-hidden hidden md:block">
          <table className="w-full text-sm">
            <thead className="bg-brand-50 text-brand-600 text-left">
              <tr>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Designation</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Created</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-50">
              {staff.map((s) => (
                <tr key={s.id} className="table-row-hover">
                  <td className="px-4 py-3 font-medium text-brand-800">
                    {s.full_name}
                    {s.id === profile?.id && <span className="text-xs text-gold-600 ml-2">(You)</span>}
                  </td>
                  <td className="px-4 py-3 text-brand-600">{s.email}</td>
                  <td className="px-4 py-3">
                    <span className={`badge ${s.role === 'ceo' ? 'badge-info' : 'badge-neutral'}`}>{s.role === 'ceo' ? 'CEO' : 'Staff'}</span>
                  </td>
                  <td className="px-4 py-3 text-brand-600">{s.designation || '-'}</td>
                  <td className="px-4 py-3">
                    {s.is_active ? <span className="badge-success badge">Active</span> : <span className="badge-error badge">Inactive</span>}
                  </td>
                  <td className="px-4 py-3 text-brand-400 text-xs">{formatDate(s.created_at)}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1">
                      {s.role !== 'ceo' && (
                        <>
                          <button onClick={() => setShowPerms(s)} className="btn-ghost p-1.5" title="Permissions"><Shield size={16} /></button>
                          <button onClick={() => setShowReset(s)} className="btn-ghost p-1.5" title="Reset password"><KeyRound size={16} /></button>
                          <button onClick={() => setShowToggle(s)} className="btn-ghost p-1.5" title={s.is_active ? 'Deactivate' : 'Activate'}>
                            {s.is_active ? <UserX size={16} /> : <UserCheck size={16} />}
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Mobile cards */}
      <div className="md:hidden space-y-3">
        {staff.map((s) => (
          <div key={s.id} className="card p-4">
            <div className="flex justify-between items-start mb-2">
              <div>
                <p className="font-medium text-brand-800">{s.full_name}{s.id === profile?.id && ' (You)'}</p>
                <p className="text-xs text-brand-400">{s.email}</p>
              </div>
              {s.is_active ? <span className="badge-success badge">Active</span> : <span className="badge-error badge">Inactive</span>}
            </div>
            <p className="text-sm text-brand-600">{s.role === 'ceo' ? 'CEO' : s.designation || 'Staff'}</p>
            {s.role !== 'ceo' && (
              <div className="flex gap-2 mt-3 flex-wrap">
                <button onClick={() => setShowPerms(s)} className="btn-secondary text-sm"><Shield size={14} /> Permissions</button>
                <button onClick={() => setShowReset(s)} className="btn-secondary text-sm"><KeyRound size={14} /> Reset</button>
                <button onClick={() => setShowToggle(s)} className="btn-secondary text-sm">{s.is_active ? 'Deactivate' : 'Activate'}</button>
              </div>
            )}
          </div>
        ))}
      </div>

      {showCreate && <CreateStaffModal onClose={() => setShowCreate(false)} onSave={handleCreate} />}
      {showPerms && <PermissionsModal staff={showPerms} onClose={() => setShowPerms(null)} onSave={(perms) => handlePerms(showPerms, perms)} />}
      {showReset && <ResetPasswordModal staff={showReset} onClose={() => setShowReset(null)} onReset={(pwd) => handleReset(showReset, pwd)} />}
      <ConfirmDialog
        open={!!showToggle}
        title={showToggle?.is_active ? 'Deactivate staff?' : 'Activate staff?'}
        message={showToggle?.is_active ? `${showToggle.full_name} will lose access immediately.` : `${showToggle?.full_name} will regain access.`}
        confirmLabel={showToggle?.is_active ? 'Deactivate' : 'Activate'}
        danger={showToggle?.is_active}
        onConfirm={() => showToggle && handleToggle(showToggle)}
        onCancel={() => setShowToggle(null)}
      />
    </div>
  );
}

function CreateStaffModal({ onClose, onSave }: { onClose: () => void; onSave: (data: { email: string; password: string; full_name: string; phone?: string; designation?: string; role?: 'ceo' | 'staff'; permissions?: StaffPermissions }) => void }) {
  const [form, setForm] = useState({ full_name: '', email: '', password: '', phone: '', designation: '', role: 'staff' as 'ceo' | 'staff' });
  return (
    <Modal open onClose={onClose} title="Create Staff Account" size="md">
      <form onSubmit={(e) => { e.preventDefault(); onSave(form); }} className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label className="label">Full name *</label><input className="input" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></div>
          <div><label className="label">Email *</label><input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div><label className="label">Password (min 8) *</label><input className="input" type="password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
          <div><label className="label">Phone</label><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div><label className="label">Designation</label><input className="input" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} /></div>
          <div>
            <label className="label">Role</label>
            <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as 'ceo' | 'staff' })}>
              <option value="staff">Staff</option>
              <option value="ceo">CEO / Admin</option>
            </select>
          </div>
        </div>
        <div className="flex gap-3 justify-end">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" className="btn-primary">Create Account</button>
        </div>
      </form>
    </Modal>
  );
}

function PermissionsModal({ staff, onClose, onSave }: { staff: StaffProfile; onClose: () => void; onSave: (perms: StaffPermissions) => void }) {
  const [perms, setPerms] = useState<StaffPermissions>(staff.permissions);
  return (
    <Modal open onClose={onClose} title={`Permissions — ${staff.full_name}`} size="md">
      <div className="space-y-3">
        {PERMISSION_KEYS.map(({ key, label }) => (
          <label key={key} className="flex items-center gap-3 cursor-pointer p-3 rounded-lg hover:bg-brand-50">
            <input type="checkbox" checked={!!perms[key]} onChange={(e) => setPerms({ ...perms, [key]: e.target.checked })} className="w-4 h-4 accent-gold-500" />
            <span className="text-sm text-brand-700">{label}</span>
          </label>
        ))}
      </div>
      <div className="flex gap-3 justify-end mt-6">
        <button onClick={onClose} className="btn-secondary">Cancel</button>
        <button onClick={() => onSave(perms)} className="btn-primary">Save Permissions</button>
      </div>
    </Modal>
  );
}

function ResetPasswordModal({ staff, onClose, onReset }: { staff: StaffProfile; onClose: () => void; onReset: (password: string) => void }) {
  const [password, setPassword] = useState('');
  return (
    <Modal open onClose={onClose} title={`Reset Password — ${staff.full_name}`} size="sm">
      <div className="space-y-4">
        <div>
          <label className="label">New password (min 8 characters)</label>
          <input className="input" type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <div className="flex gap-3 justify-end">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button onClick={() => password.length >= 8 && onReset(password)} className="btn-primary">Reset Password</button>
        </div>
      </div>
    </Modal>
  );
}
