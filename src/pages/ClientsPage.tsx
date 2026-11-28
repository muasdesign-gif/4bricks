import { useEffect, useState, useMemo } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useLeads } from '@/hooks/useLeads';
import { useToast } from '@/context/ToastContext';
import { supabase } from '@/lib/supabase';
import { callAdminFunction } from '@/lib/supabase';
import { PageHeader, KpiCard, LoadingState, ErrorState, EmptyState } from '@/components/ui';
import { Modal, ConfirmDialog } from '@/components/Modal';
import { formatPKR, formatDate, formatDateTime, getStatusBadgeClass, normalizePhone, isValidPhone, todayInKarachi } from '@/lib/format';
import { Users, Plus, Search, Phone, Trash2, Edit, X, Clock, ChevronRight, Upload, Play, Download } from 'lucide-react';
import type { Lead, LeadEvent, StaffProfile, LeadStatus, LeadIntent, MediaFile } from '@/types';

const STATUSES: LeadStatus[] = ['Incoming', 'Assigned', 'Contacted', 'Follow-up Required', 'Visit Planned', 'Visit Completed', 'Negotiation', 'Closed Won', 'Closed Lost'];
const INTENTS: LeadIntent[] = ['rent', 'purchase', 'sell'];
const SOURCES = ['Public Form', 'Walk-in', 'Phone', 'Referral', 'Social Media', 'Other'];

export function ClientsPage({ leadId, onNavigate }: { leadId?: string; onNavigate: (v: string) => void }) {
  const { profile } = useAuth();
  const isCeo = profile?.role === 'ceo';
  const { leads, loading, error, createLead, updateLead, assignLead, softDeleteLead, addEvent, getEvents, updateStatus, reload } = useLeads();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [showForm, setShowForm] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [detailLead, setDetailLead] = useState<Lead | null>(null);
  const [events, setEvents] = useState<LeadEvent[]>([]);
  const [staffList, setStaffList] = useState<StaffProfile[]>([]);
  const [showAssign, setShowAssign] = useState<Lead | null>(null);
  const [showStatus, setShowStatus] = useState<Lead | null>(null);
  const [showDelete, setShowDelete] = useState<Lead | null>(null);
  const [audioFiles, setAudioFiles] = useState<MediaFile[]>([]);

  useEffect(() => {
    if (isCeo) {
      supabase.from('staff_profiles').select('*').eq('is_active', true).order('full_name').then(({ data }) => {
        setStaffList((data || []) as StaffProfile[]);
      });
    }
  }, [isCeo]);

  useEffect(() => {
    if (leadId && leads.length > 0) {
      const lead = leads.find((l) => l.id === leadId);
      if (lead) openDetail(lead);
    }
  }, [leadId, leads]);

  const filtered = useMemo(() => {
    return leads.filter((l) => {
      const matchSearch = !search ||
        l.name.toLowerCase().includes(search.toLowerCase()) ||
        l.phone.includes(search) ||
        l.lead_code.toLowerCase().includes(search.toLowerCase()) ||
        (l.area || '').toLowerCase().includes(search.toLowerCase());
      const matchStatus = !statusFilter || l.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [leads, search, statusFilter]);

  async function openDetail(lead: Lead) {
    setDetailLead(lead);
    const [evs, media] = await Promise.all([
      getEvents(lead.id),
      supabase.from('media_files').select('*').eq('parent_type', 'lead').eq('parent_id', lead.id).order('created_at', { ascending: false }),
    ]);
    setEvents(evs);
    setAudioFiles((media.data || []) as MediaFile[]);
  }

  async function handleSave(formData: Partial<Lead>) {
    try {
      if (editingLead) {
        await updateLead(editingLead.id, formData);
        toast('Lead updated successfully', 'success');
      } else {
        const { data: codeData } = await supabase.rpc('generate_lead_code');
        const leadData = {
          ...formData,
          lead_code: codeData || `LEAD-${Date.now()}`,
          phone: normalizePhone(formData.phone || ''),
          created_by: profile?.id,
        };
        const result = await createLead(leadData);
        if (result) {
          await addEvent(result.id, 'created', 'Lead created');
          if (isCeo) {
            const ceos = await supabase.from('staff_profiles').select('id').eq('role', 'ceo').eq('is_active', true);
            if (ceos.data) {
              await supabase.from('notifications').insert(
                ceos.data.map((c) => ({
                  user_id: c.id,
                  type: 'new_requirement',
                  title: 'New requirement submitted',
                  body: `Lead from ${formData.name} (${formData.phone})`,
                  lead_id: result.id,
                }))
              );
            }
          }
        }
        toast('Lead created successfully', 'success');
      }
      setShowForm(false);
      setEditingLead(null);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  async function handleAssign(lead: Lead, assigneeId: string | null) {
    try {
      await assignLead(lead.id, assigneeId);
      toast(assigneeId ? 'Lead assigned' : 'Lead unassigned', 'success');
      setShowAssign(null);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  async function handleStatusUpdate(lead: Lead, status: LeadStatus, nextFollowUp?: string) {
    try {
      await updateStatus(lead.id, status, nextFollowUp || null);
      toast('Status updated', 'success');
      setShowStatus(null);
      if (detailLead?.id === lead.id) {
        openDetail({ ...lead, status, next_follow_up: nextFollowUp || null });
      }
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  async function handleDelete(lead: Lead) {
    try {
      await softDeleteLead(lead.id, 'Deleted by ' + profile?.role);
      toast('Lead moved to trash', 'success');
      setShowDelete(null);
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  async function handleAudioUpload(lead: Lead, files: FileList) {
    const validTypes = ['audio/ogg', 'audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/m4a', 'audio/wav', 'audio/webm'];
    for (const file of Array.from(files)) {
      if (file.size > 25 * 1024 * 1024) {
        toast(`${file.name} exceeds 25MB limit`, 'error');
        continue;
      }
      const ext = file.name.split('.').pop()?.toLowerCase();
      const allowed = ['ogg', 'mp3', 'm4a', 'wav', 'webm', 'opus', 'm4b'];
      if (!validTypes.includes(file.type) && !allowed.includes(ext || '')) {
        toast(`${file.name} is not a supported audio format`, 'error');
        continue;
      }
      const filePath = `leads/${lead.id}/${Date.now()}-${file.name}`;
      const { error: upErr } = await supabase.storage.from('media').upload(filePath, file);
      if (upErr) { toast(`Upload failed: ${upErr.message}`, 'error'); continue; }
      const { error: dbErr } = await supabase.from('media_files').insert({
        parent_type: 'lead',
        parent_id: lead.id,
        file_path: filePath,
        file_name: file.name,
        mime_type: file.type,
        size_bytes: file.size,
        media_kind: 'audio',
        uploaded_by: profile?.id,
      });
      if (dbErr) toast(`Metadata save failed: ${dbErr.message}`, 'error');
    }
    toast('Audio files uploaded', 'success');
    if (detailLead) openDetail(detailLead);
  }

  async function handleDeleteAudio(media: MediaFile) {
    await supabase.storage.from('media').remove([media.file_path]);
    await supabase.from('media_files').delete().eq('id', media.id);
    if (detailLead) openDetail(detailLead);
    toast('Audio file deleted', 'success');
  }

  async function getSignedUrl(path: string) {
    const { data } = await supabase.storage.from('media').createSignedUrl(path, 3600);
    return data?.signedUrl || '';
  }

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={isCeo ? 'Clients' : 'My Clients'}
        subtitle="Manage leads and client requirements"
        actions={
          <button onClick={() => { setEditingLead(null); setShowForm(true); }} className="btn-gold">
            <Plus size={18} /> New Lead
          </button>
        }
      />

      {/* Filters */}
      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-400" size={18} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-10"
            placeholder="Search by name, phone, ID, or area..."
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input sm:w-52">
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Users} title="No leads found" message="Try adjusting your filters or create a new lead." />
      ) : (
        <>
          {/* Desktop table */}
          <div className="card overflow-hidden hidden md:block">
            <table className="w-full text-sm">
              <thead className="bg-brand-50 text-brand-600 text-left">
                <tr>
                  <th className="px-4 py-3 font-semibold">Lead ID</th>
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Phone</th>
                  <th className="px-4 py-3 font-semibold">Intent</th>
                  <th className="px-4 py-3 font-semibold">Area</th>
                  <th className="px-4 py-3 font-semibold">Budget</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Follow-up</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-50">
                {filtered.map((lead) => (
                  <tr key={lead.id} className="table-row-hover">
                    <td className="px-4 py-3 font-mono text-xs text-brand-500">{lead.lead_code}</td>
                    <td className="px-4 py-3 font-medium text-brand-800">{lead.name}</td>
                    <td className="px-4 py-3 text-brand-600">{lead.phone}</td>
                    <td className="px-4 py-3 capitalize text-brand-600">{lead.intent}</td>
                    <td className="px-4 py-3 text-brand-600">{lead.area || '-'}</td>
                    <td className="px-4 py-3 text-brand-600">{lead.budget_max ? formatPKR(lead.budget_max) : '-'}</td>
                    <td className="px-4 py-3"><span className={getStatusBadgeClass(lead.status)}>{lead.status}</span></td>
                    <td className="px-4 py-3 text-brand-600">{lead.next_follow_up ? formatDate(lead.next_follow_up) : '-'}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => openDetail(lead)} className="btn-ghost p-1.5" title="View"><ChevronRight size={18} /></button>
                        {isCeo && <button onClick={() => setShowAssign(lead)} className="btn-ghost p-1.5" title="Assign"><Users size={16} /></button>}
                        <button onClick={() => setShowStatus(lead)} className="btn-ghost p-1.5" title="Update status"><Clock size={16} /></button>
                        {(isCeo || lead.assignee_id === profile?.id) && <button onClick={() => { setEditingLead(lead); setShowForm(true); }} className="btn-ghost p-1.5" title="Edit"><Edit size={16} /></button>}
                        {(isCeo || (profile?.permissions?.can_delete && lead.assignee_id === profile?.id)) && <button onClick={() => setShowDelete(lead)} className="btn-ghost p-1.5 text-error-500" title="Delete"><Trash2 size={16} /></button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-3">
            {filtered.map((lead) => (
              <div key={lead.id} className="card p-4" onClick={() => openDetail(lead)}>
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <p className="font-medium text-brand-800">{lead.name}</p>
                    <p className="text-xs text-brand-400 font-mono">{lead.lead_code}</p>
                  </div>
                  <span className={getStatusBadgeClass(lead.status)}>{lead.status}</span>
                </div>
                <div className="text-sm text-brand-600 space-y-1">
                  <p><Phone size={14} className="inline mr-1" />{lead.phone}</p>
                  <p className="capitalize">{lead.intent} · {lead.area || 'No area'}</p>
                  {lead.budget_max && <p>Budget: {formatPKR(lead.budget_max)}</p>}
                  {lead.next_follow_up && <p>Follow-up: {formatDate(lead.next_follow_up)}</p>}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Lead Form Modal */}
      {showForm && (
        <LeadFormModal
          lead={editingLead}
          isCeo={isCeo}
          staffList={staffList}
          onClose={() => { setShowForm(false); setEditingLead(null); }}
          onSave={handleSave}
        />
      )}

      {/* Detail Panel */}
      {detailLead && (
        <LeadDetailModal
          lead={detailLead}
          events={events}
          audioFiles={audioFiles}
          isCeo={isCeo}
          canEdit={isCeo || detailLead.assignee_id === profile?.id}
          onClose={() => setDetailLead(null)}
          onEdit={() => { setEditingLead(detailLead); setShowForm(true); setDetailLead(null); }}
          onStatusUpdate={() => setShowStatus(detailLead)}
          onAssign={() => setShowAssign(detailLead)}
          onAudioUpload={(files) => handleAudioUpload(detailLead, files)}
          onDeleteAudio={handleDeleteAudio}
          getSignedUrl={getSignedUrl}
          onAddNote={async (note) => {
            await addEvent(detailLead.id, 'note', note);
            openDetail(detailLead);
          }}
        />
      )}

      {/* Assign Modal */}
      {showAssign && (
        <AssignModal
          lead={showAssign}
          staffList={staffList}
          currentAssignee={showAssign.assignee_id}
          onClose={() => setShowAssign(null)}
          onAssign={(id) => handleAssign(showAssign, id)}
        />
      )}

      {/* Status Update Modal */}
      {showStatus && (
        <StatusModal
          lead={showStatus}
          onClose={() => setShowStatus(null)}
          onUpdate={(status, followUp) => handleStatusUpdate(showStatus, status, followUp)}
        />
      )}

      {/* Delete Confirm */}
      <ConfirmDialog
        open={!!showDelete}
        title="Move lead to trash?"
        message={`"${showDelete?.name}" will be moved to trash. You can restore it later from the Trash section.`}
        confirmLabel="Move to Trash"
        danger
        onConfirm={() => showDelete && handleDelete(showDelete)}
        onCancel={() => setShowDelete(null)}
      />
    </div>
  );
}

function LeadFormModal({ lead, isCeo, staffList, onClose, onSave }: {
  lead: Lead | null;
  isCeo: boolean;
  staffList: StaffProfile[];
  onClose: () => void;
  onSave: (data: Partial<Lead>) => void;
}) {
  const [form, setForm] = useState({
    name: lead?.name || '',
    phone: lead?.phone || '',
    alt_phone: lead?.alt_phone || '',
    source: lead?.source || 'Public Form',
    intent: lead?.intent || 'rent' as LeadIntent,
    area: lead?.area || '',
    property_type: lead?.property_type || '',
    budget_min: lead?.budget_min?.toString() || '',
    budget_max: lead?.budget_max?.toString() || '',
    bedrooms: lead?.bedrooms?.toString() || '',
    notes: lead?.notes || '',
    assignee_id: lead?.assignee_id || '',
    next_follow_up: lead?.next_follow_up || '',
    status: lead?.status || 'Incoming' as LeadStatus,
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValidPhone(form.phone)) { alert('Please enter a valid phone number'); return; }
    onSave({
      ...form,
      phone: normalizePhone(form.phone),
      alt_phone: form.alt_phone || null,
      area: form.area || null,
      property_type: form.property_type || null,
      budget_min: form.budget_min ? parseFloat(form.budget_min) : null,
      budget_max: form.budget_max ? parseFloat(form.budget_max) : null,
      bedrooms: form.bedrooms ? parseInt(form.bedrooms) : null,
      notes: form.notes || null,
      assignee_id: form.assignee_id || null,
      next_follow_up: form.next_follow_up || null,
    });
  }

  return (
    <Modal open onClose={onClose} title={lead ? 'Edit Lead' : 'New Lead'} size="lg">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="label">Name *</label>
            <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="label">Phone *</label>
            <input className="input" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="03XX-XXXXXXX" />
          </div>
          <div>
            <label className="label">Alternate phone</label>
            <input className="input" value={form.alt_phone} onChange={(e) => setForm({ ...form, alt_phone: e.target.value })} />
          </div>
          <div>
            <label className="label">Source</label>
            <select className="input" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
              {SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Intent *</label>
            <select className="input" value={form.intent} onChange={(e) => setForm({ ...form, intent: e.target.value as LeadIntent })}>
              {INTENTS.map((i) => <option key={i} value={i} className="capitalize">{i}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Property type</label>
            <input className="input" value={form.property_type} onChange={(e) => setForm({ ...form, property_type: e.target.value })} placeholder="Flat, House, Plot..." />
          </div>
          <div>
            <label className="label">Area</label>
            <input className="input" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} placeholder="DHA, Gulshan..." />
          </div>
          <div>
            <label className="label">Bedrooms</label>
            <input className="input" type="number" value={form.bedrooms} onChange={(e) => setForm({ ...form, bedrooms: e.target.value })} />
          </div>
          <div>
            <label className="label">Budget min (PKR)</label>
            <input className="input" type="number" value={form.budget_min} onChange={(e) => setForm({ ...form, budget_min: e.target.value })} />
          </div>
          <div>
            <label className="label">Budget max (PKR)</label>
            <input className="input" type="number" value={form.budget_max} onChange={(e) => setForm({ ...form, budget_max: e.target.value })} />
          </div>
          {isCeo && (
            <div>
              <label className="label">Assign to</label>
              <select className="input" value={form.assignee_id} onChange={(e) => setForm({ ...form, assignee_id: e.target.value })}>
                <option value="">Unassigned</option>
                {staffList.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="label">Next follow-up</label>
            <input className="input" type="date" value={form.next_follow_up} onChange={(e) => setForm({ ...form, next_follow_up: e.target.value })} />
          </div>
          <div>
            <label className="label">Status</label>
            <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as LeadStatus })}>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="label">Notes</label>
          <textarea className="input min-h-[80px]" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </div>
        <div className="flex gap-3 justify-end">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" className="btn-primary">{lead ? 'Save Changes' : 'Create Lead'}</button>
        </div>
      </form>
    </Modal>
  );
}

function LeadDetailModal({ lead, events, audioFiles, isCeo, canEdit, onClose, onEdit, onStatusUpdate, onAssign, onAudioUpload, onDeleteAudio, getSignedUrl, onAddNote }: {
  lead: Lead;
  events: LeadEvent[];
  audioFiles: MediaFile[];
  isCeo: boolean;
  canEdit: boolean;
  onClose: () => void;
  onEdit: () => void;
  onStatusUpdate: () => void;
  onAssign: () => void;
  onAudioUpload: (files: FileList) => void;
  onDeleteAudio: (media: MediaFile) => void;
  getSignedUrl: (path: string) => Promise<string>;
  onAddNote: (note: string) => void;
}) {
  const [note, setNote] = useState('');
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    audioFiles.forEach(async (m) => {
      const url = await getSignedUrl(m.file_path);
      setSignedUrls((prev) => ({ ...prev, [m.id]: url }));
    });
  }, [audioFiles]);

  return (
    <Modal open onClose={onClose} title={`${lead.lead_code} — ${lead.name}`} size="xl">
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left: lead info */}
        <div className="lg:col-span-1 space-y-4">
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-brand-400">Phone</span><span className="text-brand-800 font-medium">{lead.phone}</span></div>
            {lead.alt_phone && <div className="flex justify-between"><span className="text-brand-400">Alt phone</span><span className="text-brand-800">{lead.alt_phone}</span></div>}
            <div className="flex justify-between"><span className="text-brand-400">Intent</span><span className="text-brand-800 capitalize">{lead.intent}</span></div>
            <div className="flex justify-between"><span className="text-brand-400">Source</span><span className="text-brand-800">{lead.source || '-'}</span></div>
            <div className="flex justify-between"><span className="text-brand-400">Area</span><span className="text-brand-800">{lead.area || '-'}</span></div>
            <div className="flex justify-between"><span className="text-brand-400">Type</span><span className="text-brand-800">{lead.property_type || '-'}</span></div>
            <div className="flex justify-between"><span className="text-brand-400">Bedrooms</span><span className="text-brand-800">{lead.bedrooms || '-'}</span></div>
            <div className="flex justify-between"><span className="text-brand-400">Budget</span><span className="text-brand-800">{lead.budget_min || lead.budget_max ? `${lead.budget_min ? formatPKR(lead.budget_min) : ''} - ${lead.budget_max ? formatPKR(lead.budget_max) : ''}` : '-'}</span></div>
            <div className="flex justify-between"><span className="text-brand-400">Status</span><span className={getStatusBadgeClass(lead.status)}>{lead.status}</span></div>
            <div className="flex justify-between"><span className="text-brand-400">Follow-up</span><span className="text-brand-800">{lead.next_follow_up ? formatDate(lead.next_follow_up) : '-'}</span></div>
            <div className="flex justify-between"><span className="text-brand-400">Created</span><span className="text-brand-800">{formatDate(lead.created_at)}</span></div>
          </div>
          {lead.notes && <div className="rounded-lg bg-brand-50 p-3 text-sm text-brand-600">{lead.notes}</div>}
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              <button onClick={onEdit} className="btn-secondary text-sm"><Edit size={14} /> Edit</button>
              <button onClick={onStatusUpdate} className="btn-secondary text-sm"><Clock size={14} /> Status</button>
              {isCeo && <button onClick={onAssign} className="btn-secondary text-sm"><Users size={14} /> Assign</button>}
            </div>
          )}
        </div>

        {/* Right: timeline + audio */}
        <div className="lg:col-span-2 space-y-6">
          {/* Voice notes */}
          <div>
            <h3 className="text-sm font-semibold text-brand-700 mb-3">Voice Notes & Audio</h3>
            {canEdit && (
              <label className="btn-secondary text-sm cursor-pointer mb-3 inline-flex">
                <Upload size={14} /> Upload Audio
                <input type="file" accept="audio/*,.ogg,.opus,.m4a,.mp3,.wav" multiple className="hidden" onChange={(e) => e.target.files && onAudioUpload(e.target.files)} />
              </label>
            )}
            {audioFiles.length === 0 ? (
              <p className="text-sm text-brand-400">No audio files.</p>
            ) : (
              <div className="space-y-2">
                {audioFiles.map((m) => (
                  <div key={m.id} className="flex items-center gap-3 rounded-lg bg-brand-50 p-3">
                    <Play size={18} className="text-gold-600 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-brand-800 truncate">{m.file_name}</p>
                      <p className="text-xs text-brand-400">{formatDate(m.created_at)}</p>
                    </div>
                    {signedUrls[m.id] && (
                      <audio controls src={signedUrls[m.id]} className="h-8 max-w-[200px]" />
                    )}
                    {signedUrls[m.id] && (
                      <a href={signedUrls[m.id]} download={m.file_name} className="btn-ghost p-1.5" title="Download"><Download size={16} /></a>
                    )}
                    {canEdit && (
                      <button onClick={() => onDeleteAudio(m)} className="btn-ghost p-1.5 text-error-500" title="Delete"><Trash2 size={16} /></button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Timeline */}
          <div>
            <h3 className="text-sm font-semibold text-brand-700 mb-3">Activity Timeline</h3>
            <div className="space-y-3">
              {events.length === 0 ? (
                <p className="text-sm text-brand-400">No activity yet.</p>
              ) : (
                events.map((ev) => (
                  <div key={ev.id} className="flex gap-3">
                    <div className="w-2 h-2 rounded-full bg-gold-500 mt-2 shrink-0" />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-brand-800 capitalize">{ev.event_type.replace(/_/g, ' ')}</p>
                      {ev.notes && <p className="text-sm text-brand-500">{ev.notes}</p>}
                      <p className="text-xs text-brand-400">{formatDateTime(ev.created_at)}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Add note */}
          {canEdit && (
            <div>
              <h3 className="text-sm font-semibold text-brand-700 mb-2">Add Note</h3>
              <div className="flex gap-2">
                <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note to timeline..." onKeyDown={(e) => { if (e.key === 'Enter' && note.trim()) { onAddNote(note); setNote(''); } }} />
                <button onClick={() => { if (note.trim()) { onAddNote(note); setNote(''); } }} className="btn-primary">Add</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

function AssignModal({ lead, staffList, currentAssignee, onClose, onAssign }: {
  lead: Lead;
  staffList: StaffProfile[];
  currentAssignee: string | null;
  onClose: () => void;
  onAssign: (id: string | null) => void;
}) {
  return (
    <Modal open onClose={onClose} title={`Assign Lead — ${lead.name}`} size="sm">
      <div className="space-y-2">
        <button onClick={() => onAssign(null)} className={`w-full text-left px-4 py-3 rounded-lg transition-colors ${!currentAssignee ? 'bg-brand-700 text-white' : 'bg-brand-50 text-brand-700 hover:bg-brand-100'}`}>
          Unassigned
        </button>
        {staffList.map((s) => (
          <button key={s.id} onClick={() => onAssign(s.id)} className={`w-full text-left px-4 py-3 rounded-lg transition-colors ${currentAssignee === s.id ? 'bg-brand-700 text-white' : 'bg-brand-50 text-brand-700 hover:bg-brand-100'}`}>
            {s.full_name}
            <span className="block text-xs opacity-70">{s.email}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}

function StatusModal({ lead, onClose, onUpdate }: {
  lead: Lead;
  onClose: () => void;
  onUpdate: (status: LeadStatus, followUp?: string) => void;
}) {
  const [status, setStatus] = useState<LeadStatus>(lead.status);
  const [followUp, setFollowUp] = useState(lead.next_follow_up || '');

  return (
    <Modal open onClose={onClose} title="Update Status" size="sm">
      <div className="space-y-4">
        <div>
          <label className="label">Status</label>
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value as LeadStatus)}>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Next follow-up date</label>
          <input className="input" type="date" value={followUp} onChange={(e) => setFollowUp(e.target.value)} />
        </div>
        <div className="flex gap-3 justify-end">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button onClick={() => onUpdate(status, followUp)} className="btn-primary">Update</button>
        </div>
      </div>
    </Modal>
  );
}
