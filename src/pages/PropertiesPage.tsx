import { useEffect, useState, useMemo, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/context/ToastContext';
import { PageHeader, LoadingState, ErrorState, EmptyState } from '@/components/ui';
import { Modal, ConfirmDialog } from '@/components/Modal';
import { formatPKR, formatDate, getStatusBadgeClass } from '@/lib/format';
import { matchesSearchFieldsInSameField } from '@/lib/search';
import { Building2, Plus, Search, Edit, CheckSquare, XCircle, AlertCircle, Trash2, Upload, Printer } from 'lucide-react';
import type { Property, MediaFile } from '@/types';

const PROPERTY_TYPES = ['Flat', 'House', 'Portion', 'Plot', 'Shop', 'Office', 'Other'];
const PURPOSES = ['Rent', 'Sale'];
const AVAILABILITY = ['Available', 'On Hold', 'Sold', 'Rented', 'Archived'];

export function PropertiesPage() {
  const { profile } = useAuth();
  const isCeo = profile?.role === 'ceo';
  const canSubmit = isCeo || profile?.permissions?.can_submit_properties;
  const { toast } = useToast();

  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [purposeFilter, setPurposeFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [approvalFilter, setApprovalFilter] = useState(isCeo ? '' : 'Approved');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Property | null>(null);
  const [detail, setDetail] = useState<Property | null>(null);
  const [detailMedia, setDetailMedia] = useState<MediaFile[]>([]);
  const [approvals, setApprovals] = useState<{ id: string; action: string; reason: string | null; created_at: string }[]>([]);
  const [showApprove, setShowApprove] = useState<Property | null>(null);
  const [showDelete, setShowDelete] = useState<Property | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    let query = supabase.from('properties').select('*').is('deleted_at', null);
    if (!isCeo) {
      query = query.or(`approval_status.eq.Approved,uploader_id.eq.${profile?.id}`);
    }
    query = query.order('created_at', { ascending: false });
    const { data, error } = await query;
    if (error) setError(error.message);
    else setProperties((data || []) as Property[]);
    setLoading(false);
  }, [isCeo, profile]);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    return properties.filter((p) => {
      const matchSearch = matchesSearchFieldsInSameField(
        [
          p.id,
          p.reference,
          p.title,
          p.area,
          p.city,
          p.location,
          p.address,
          p.property_type,
          p.purpose,
          p.status,
          p.approval_status,
          p.owner_name,
          p.owner_phone,
          p.demand,
          p.beds,
          p.baths,
        ],
        search,
      );
      const matchPurpose = !purposeFilter || p.purpose === purposeFilter;
      const matchType = !typeFilter || p.property_type === typeFilter;
      const matchApproval = !approvalFilter || p.approval_status === approvalFilter;
      return matchSearch && matchPurpose && matchType && matchApproval;
    });
  }, [properties, search, purposeFilter, typeFilter, approvalFilter]);

  async function openDetail(prop: Property) {
    setDetail(prop);
    const [mediaRes, appRes] = await Promise.all([
      supabase.from('media_files').select('*').eq('parent_type', 'property').eq('parent_id', prop.id).order('created_at'),
      supabase.from('property_approvals').select('*').eq('property_id', prop.id).order('created_at', { ascending: false }),
    ]);
    setDetailMedia((mediaRes.data || []) as MediaFile[]);
    setApprovals((appRes.data || []) as { id: string; action: string; reason: string | null; created_at: string }[]);
  }

  async function handleSave(formData: Partial<Property>) {
    try {
      if (editing) {
        if (editing.approval_status === 'Approved' && !isCeo) {
          await supabase.from('property_revisions').insert({
            property_id: editing.id,
            revision_data: formData,
            submitted_by: profile?.id,
          });
          toast('Revision submitted for CEO review. The approved version remains active.', 'success');
        } else {
          await supabase.from('properties').update({ ...formData, updated_at: new Date().toISOString() }).eq('id', editing.id);
          toast('Property updated', 'success');
        }
      } else {
        const { data: refData } = await supabase.rpc('generate_property_ref');
        await supabase.from('properties').insert({
          ...formData,
          reference: refData || `PROP-${Date.now()}`,
          uploader_id: profile?.id,
          created_by: profile?.id,
          approval_status: isCeo ? 'Approved' : 'Pending Review',
        });
        toast(isCeo ? 'Property created and approved' : 'Property submitted for review', 'success');
      }
      setShowForm(false);
      setEditing(null);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  async function handleApprove(prop: Property, action: 'approved' | 'rejected' | 'changes_requested', reason: string) {
    try {
      await supabase.from('property_approvals').insert({
        property_id: prop.id,
        action,
        reason: reason || null,
        actor_id: profile?.id,
      });
      const statusMap = { approved: 'Approved', rejected: 'Rejected', 'changes_requested': 'Changes Requested' };
      await supabase.from('properties').update({
        approval_status: statusMap[action],
        updated_at: new Date().toISOString(),
      }).eq('id', prop.id);
      toast(`Property ${action.replace(/_/g, ' ')}`, 'success');
      setShowApprove(null);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  async function handleDelete(prop: Property) {
    await supabase.from('properties').update({
      deleted_at: new Date().toISOString(),
      deleted_by: profile?.id,
    }).eq('id', prop.id);
    await supabase.from('trash_items').insert({
      record_type: 'property',
      record_id: prop.id,
      record_name: prop.title,
      deleted_by: profile?.id,
    });
    toast('Property moved to trash', 'success');
    setShowDelete(null);
    load();
  }

  async function handleUploadMedia(prop: Property, files: FileList) {
    for (const file of Array.from(files)) {
      if (file.size > 10 * 1024 * 1024) { toast(`${file.name} exceeds 10MB`, 'error'); continue; }
      const filePath = `properties/${prop.id}/${Date.now()}-${file.name}`;
      const { error: upErr } = await supabase.storage.from('media').upload(filePath, file);
      if (upErr) { toast(`Upload failed: ${upErr.message}`, 'error'); continue; }
      const kind = file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : 'document';
      await supabase.from('media_files').insert({
        parent_type: 'property',
        parent_id: prop.id,
        file_path: filePath,
        file_name: file.name,
        mime_type: file.type,
        size_bytes: file.size,
        media_kind: kind,
        uploaded_by: profile?.id,
      });
    }
    toast('Files uploaded', 'success');
    if (detail) openDetail(detail);
  }

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Properties"
        subtitle="Inventory and listings"
        actions={canSubmit && <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-gold"><Plus size={18} /> New Property</button>}
      />

      <div className="card p-4 flex flex-col sm:flex-row gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-400" size={18} />
          <input className="input pl-10" placeholder="Search by title, ID, area..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input sm:w-36" value={purposeFilter} onChange={(e) => setPurposeFilter(e.target.value)}>
          <option value="">All purposes</option>
          {PURPOSES.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <select className="input sm:w-36" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="">All types</option>
          {PROPERTY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        {isCeo && (
          <select className="input sm:w-40" value={approvalFilter} onChange={(e) => setApprovalFilter(e.target.value)}>
            <option value="">All approvals</option>
            <option value="Approved">Approved</option>
            <option value="Pending Review">Pending Review</option>
            <option value="Rejected">Rejected</option>
            <option value="Changes Requested">Changes Requested</option>
            <option value="Draft">Draft</option>
          </select>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Building2} title="No properties found" message="Try adjusting filters or add a new property." />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((prop) => (
            <div key={prop.id} className="card-hover p-5 cursor-pointer" onClick={() => openDetail(prop)}>
              <div className="flex justify-between items-start mb-3">
                <div>
                  <p className="font-mono text-xs text-brand-400">{prop.reference}</p>
                  <h3 className="font-serif font-semibold text-brand-800 mt-0.5">{prop.title}</h3>
                </div>
                <span className={getStatusBadgeClass(prop.approval_status)}>{prop.approval_status}</span>
              </div>
              <div className="text-sm text-brand-500 space-y-1">
                <p>{prop.purpose} · {prop.property_type}</p>
                <p>{prop.area || prop.city || '-'}</p>
                <p className="font-medium text-brand-700">{formatPKR(prop.demand)}</p>
                <p>{prop.beds || 0} beds · {prop.baths || 0} baths</p>
              </div>
              <div className="flex items-center justify-between mt-3 pt-3 border-t border-brand-50">
                <span className={getStatusBadgeClass(prop.availability_status)}>{prop.availability_status}</span>
                <span className="text-xs text-brand-400">{formatDate(prop.created_at)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <PropertyFormModal
          property={editing}
          onClose={() => { setShowForm(false); setEditing(null); }}
          onSave={handleSave}
        />
      )}

      {detail && (
        <PropertyDetailModal
          property={detail}
          media={detailMedia}
          approvals={approvals}
          isCeo={isCeo}
          canEdit={isCeo || detail.uploader_id === profile?.id}
          onClose={() => setDetail(null)}
          onEdit={() => { setEditing(detail); setShowForm(true); setDetail(null); }}
          onApprove={() => setShowApprove(detail)}
          onUploadMedia={(files) => handleUploadMedia(detail, files)}
          onDelete={isCeo ? () => setShowDelete(detail) : undefined}
        />
      )}

      {showApprove && (
        <ApproveModal
          property={showApprove}
          onClose={() => setShowApprove(null)}
          onApprove={(action, reason) => handleApprove(showApprove, action, reason)}
        />
      )}

      <ConfirmDialog
        open={!!showDelete}
        title="Move property to trash?"
        message={`"${showDelete?.title}" will be moved to trash.`}
        confirmLabel="Move to Trash"
        danger
        onConfirm={() => showDelete && handleDelete(showDelete)}
        onCancel={() => setShowDelete(null)}
      />
    </div>
  );
}

function PropertyFormModal({ property, onClose, onSave }: {
  property: Property | null;
  onClose: () => void;
  onSave: (data: Partial<Property>) => void;
}) {
  const [form, setForm] = useState({
    title: property?.title || '',
    purpose: property?.purpose || 'Rent',
    property_type: property?.property_type || 'Flat',
    city: property?.city || 'Karachi',
    area: property?.area || '',
    block_sector: property?.block_sector || '',
    address_landmark: property?.address_landmark || '',
    size_value: property?.size_value?.toString() || '',
    size_unit: property?.size_unit || 'sq yd',
    floor: property?.floor || '',
    beds: property?.beds?.toString() || '',
    baths: property?.baths?.toString() || '',
    demand: property?.demand?.toString() || '',
    lease_transfer: property?.lease_transfer || '',
    bank_loan: property?.bank_loan || false,
    utilities: property?.utilities || '',
    amenities: property?.amenities || '',
    description: property?.description || '',
    owner_contact: property?.owner_contact || '',
    source: property?.source || '',
    availability_status: property?.availability_status || 'Available',
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    onSave({
      ...form,
      size_value: form.size_value ? parseFloat(form.size_value) : null,
      size_unit: form.size_unit as 'sq ft' | 'sq yd',
      beds: form.beds ? parseInt(form.beds) : null,
      baths: form.baths ? parseInt(form.baths) : null,
      demand: parseFloat(form.demand) || 0,
      bank_loan: form.bank_loan,
    });
  }

  return (
    <Modal open onClose={onClose} title={property ? 'Edit Property' : 'New Property'} size="xl">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="label">Title *</label>
            <input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div>
            <label className="label">Purpose *</label>
            <select className="input" value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value as 'Rent' | 'Sale' })}>
              {PURPOSES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Property type *</label>
            <select className="input" value={form.property_type} onChange={(e) => setForm({ ...form, property_type: e.target.value })}>
              {PROPERTY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="label">City</label>
            <input className="input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          </div>
          <div>
            <label className="label">Area / Locality</label>
            <input className="input" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} />
          </div>
          <div>
            <label className="label">Block / Sector</label>
            <input className="input" value={form.block_sector} onChange={(e) => setForm({ ...form, block_sector: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Address / Landmark</label>
            <input className="input" value={form.address_landmark} onChange={(e) => setForm({ ...form, address_landmark: e.target.value })} />
          </div>
          <div>
            <label className="label">Size</label>
            <div className="flex gap-2">
              <input className="input" type="number" value={form.size_value} onChange={(e) => setForm({ ...form, size_value: e.target.value })} />
              <select className="input w-24" value={form.size_unit} onChange={(e) => setForm({ ...form, size_unit: e.target.value })}>
                <option value="sq yd">sq yd</option>
                <option value="sq ft">sq ft</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label">Floor</label>
            <input className="input" value={form.floor} onChange={(e) => setForm({ ...form, floor: e.target.value })} />
          </div>
          <div>
            <label className="label">Bedrooms</label>
            <input className="input" type="number" value={form.beds} onChange={(e) => setForm({ ...form, beds: e.target.value })} />
          </div>
          <div>
            <label className="label">Bathrooms</label>
            <input className="input" type="number" value={form.baths} onChange={(e) => setForm({ ...form, baths: e.target.value })} />
          </div>
          <div>
            <label className="label">Demand (PKR) *</label>
            <input className="input" type="number" required value={form.demand} onChange={(e) => setForm({ ...form, demand: e.target.value })} />
          </div>
          <div>
            <label className="label">Lease / Transfer</label>
            <input className="input" value={form.lease_transfer} onChange={(e) => setForm({ ...form, lease_transfer: e.target.value })} />
          </div>
          <div>
            <label className="label">Owner / Contact</label>
            <input className="input" value={form.owner_contact} onChange={(e) => setForm({ ...form, owner_contact: e.target.value })} />
          </div>
          <div>
            <label className="label">Source</label>
            <input className="input" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} />
          </div>
          <div>
            <label className="label">Availability</label>
            <select className="input" value={form.availability_status} onChange={(e) => setForm({ ...form, availability_status: e.target.value })}>
              {AVAILABILITY.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Utilities</label>
            <input className="input" value={form.utilities} onChange={(e) => setForm({ ...form, utilities: e.target.value })} />
          </div>
          <div>
            <label className="label">Amenities</label>
            <input className="input" value={form.amenities} onChange={(e) => setForm({ ...form, amenities: e.target.value })} />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="label">Description</label>
            <textarea className="input min-h-[80px]" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 text-sm text-brand-600">
            <input type="checkbox" checked={form.bank_loan} onChange={(e) => setForm({ ...form, bank_loan: e.target.checked })} className="w-4 h-4 accent-gold-500" />
            Bank loan eligible
          </label>
        </div>
        <div className="flex gap-3 justify-end">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" className="btn-primary">{property ? 'Save Changes' : 'Submit Property'}</button>
        </div>
      </form>
    </Modal>
  );
}

function PropertyDetailModal({ property, media, approvals, isCeo, canEdit, onClose, onEdit, onApprove, onUploadMedia, onDelete }: {
  property: Property;
  media: MediaFile[];
  approvals: { id: string; action: string; reason: string | null; created_at: string }[];
  isCeo: boolean;
  canEdit: boolean;
  onClose: () => void;
  onEdit: () => void;
  onApprove: () => void;
  onUploadMedia: (files: FileList) => void;
  onDelete?: () => void;
}) {
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    media.filter((m) => m.media_kind === 'image' || m.media_kind === 'video').forEach(async (m) => {
      const { data } = await supabase.storage.from('media').createSignedUrl(m.file_path, 3600);
      if (data) setSignedUrls((prev) => ({ ...prev, [m.id]: data.signedUrl }));
    });
  }, [media]);

  function handlePrint() {
    const printWin = window.open('', '_blank');
    if (!printWin) return;
    const images = media.filter((m) => m.media_kind === 'image').map((m) => signedUrls[m.id]).filter(Boolean);
    printWin.document.write(`
      <html><head><title>${property.title} - Print Sheet</title>
      <style>
        body { font-family: Georgia, serif; padding: 40px; color: #101820; }
        h1 { color: #172536; margin-bottom: 4px; }
        .ref { color: #C9A44D; font-weight: bold; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 40px; margin: 20px 0; }
        .label { color: #6B7E96; font-size: 12px; text-transform: uppercase; }
        .value { font-size: 16px; font-weight: 500; }
        .images { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 20px; }
        .images img { width: 100%; border-radius: 8px; }
        .price { font-size: 24px; color: #C9A44D; font-weight: bold; margin: 16px 0; }
        .desc { line-height: 1.6; color: #3F5468; }
        .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #C9A44D; padding-bottom: 12px; }
        .brand { font-size: 20px; font-weight: bold; }
      </style></head><body>
      <div class="header">
        <div class="brand">4 Bricks Marketing - Property Management</div>
        <div class="ref">${property.reference}</div>
      </div>
      <h1>${property.title}</h1>
      <p class="price">${formatPKR(property.demand)} · ${property.purpose}</p>
      <div class="grid">
        <div><div class="label">Type</div><div class="value">${property.property_type}</div></div>
        <div><div class="label">Area</div><div class="value">${property.area || '-'}, ${property.city || ''}</div></div>
        <div><div class="label">Size</div><div class="value">${property.size_value || '-'} ${property.size_unit || ''}</div></div>
        <div><div class="label">Bedrooms</div><div class="value">${property.beds || '-'}</div></div>
        <div><div class="label">Bathrooms</div><div class="value">${property.baths || '-'}</div></div>
        <div><div class="label">Floor</div><div class="value">${property.floor || '-'}</div></div>
        <div><div class="label">Availability</div><div class="value">${property.availability_status}</div></div>
        <div><div class="label">Lease/Transfer</div><div class="value">${property.lease_transfer || '-'}</div></div>
      </div>
      ${property.description ? `<p class="desc">${property.description}</p>` : ''}
      ${images.length > 0 ? `<div class="images">${images.map((u) => `<img src="${u}" />`).join('')}</div>` : ''}
      <p style="margin-top: 40px; font-size: 12px; color: #6B7E96;">Generated on ${formatDate(new Date().toISOString())} | 4 Bricks Marketing - Your Property, Our Priority!</p>
      </body></html>
    `);
    printWin.document.close();
    setTimeout(() => printWin.print(), 500);
  }

  return (
    <Modal open onClose={onClose} title={`${property.reference} — ${property.title}`} size="xl">
      <div className="space-y-6">
        <div className="flex flex-wrap gap-2">
          <span className={getStatusBadgeClass(property.approval_status)}>{property.approval_status}</span>
          <span className={getStatusBadgeClass(property.availability_status)}>{property.availability_status}</span>
        </div>

        {/* Image gallery */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-brand-700">Gallery</h3>
            {canEdit && (
              <label className="btn-secondary text-sm cursor-pointer inline-flex">
                <Upload size={14} /> Upload
                <input type="file" accept="image/*,video/*" multiple className="hidden" onChange={(e) => e.target.files && onUploadMedia(e.target.files)} />
              </label>
            )}
          </div>
          {media.filter((m) => m.media_kind === 'image').length === 0 ? (
            <p className="text-sm text-brand-400">No images uploaded.</p>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {media.filter((m) => m.media_kind === 'image').map((m) => (
                signedUrls[m.id] ? (
                  <img key={m.id} src={signedUrls[m.id]} alt={m.file_name} className="w-full h-24 object-cover rounded-lg" />
                ) : <div key={m.id} className="w-full h-24 bg-brand-100 rounded-lg animate-pulse" />
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
          {[
            ['Purpose', property.purpose], ['Type', property.property_type], ['City', property.city],
            ['Area', property.area], ['Block/Sector', property.block_sector], ['Address', property.address_landmark],
            ['Size', `${property.size_value || '-'} ${property.size_unit || ''}`], ['Floor', property.floor],
            ['Bedrooms', property.beds?.toString() || '-'], ['Bathrooms', property.baths?.toString() || '-'],
            ['Demand', formatPKR(property.demand)], ['Lease/Transfer', property.lease_transfer],
            ['Utilities', property.utilities], ['Amenities', property.amenities], ['Bank Loan', property.bank_loan ? 'Yes' : 'No'],
          ].map(([label, value]) => (
            <div key={label}>
              <p className="text-2xs uppercase tracking-wide text-brand-400 font-semibold">{label}</p>
              <p className="text-brand-800 mt-0.5">{value || '-'}</p>
            </div>
          ))}
        </div>

        {property.description && <div className="rounded-lg bg-brand-50 p-4 text-sm text-brand-600">{property.description}</div>}

        {/* Approval history */}
        {approvals.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold text-brand-700 mb-3">Approval History</h3>
            <div className="space-y-2">
              {approvals.map((a) => (
                <div key={a.id} className="flex items-center gap-3 text-sm">
                  <span className={getStatusBadgeClass(a.action === 'approved' ? 'Approved' : a.action === 'rejected' ? 'Rejected' : 'Changes Requested')}>
                    {a.action.replace(/_/g, ' ')}
                  </span>
                  <span className="text-brand-600">{a.reason || '-'}</span>
                  <span className="text-xs text-brand-400 ml-auto">{formatDate(a.created_at)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap gap-2 pt-4 border-t border-brand-100">
          {canEdit && <button onClick={onEdit} className="btn-secondary text-sm"><Edit size={14} /> Edit</button>}
          {isCeo && property.approval_status === 'Pending Review' && <button onClick={onApprove} className="btn-gold text-sm"><CheckSquare size={14} /> Review</button>}
          <button onClick={handlePrint} className="btn-secondary text-sm"><Printer size={14} /> Print Sheet</button>
          {onDelete && <button onClick={onDelete} className="btn-ghost text-sm text-error-500 ml-auto"><Trash2 size={14} /> Delete</button>}
        </div>
      </div>
    </Modal>
  );
}

function ApproveModal({ property, onClose, onApprove }: {
  property: Property;
  onClose: () => void;
  onApprove: (action: 'approved' | 'rejected' | 'changes_requested', reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  return (
    <Modal open onClose={onClose} title={`Review — ${property.title}`} size="sm">
      <div className="space-y-4">
        <div>
          <label className="label">Reason / Comment</label>
          <textarea className="input min-h-[80px]" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Optional for approval, required for rejection or changes..." />
        </div>
        <div className="flex gap-2 justify-end">
          <button onClick={() => onApprove('changes_requested', reason)} className="btn-secondary text-sm"><AlertCircle size={14} /> Request Changes</button>
          <button onClick={() => onApprove('rejected', reason)} className="btn-danger text-sm"><XCircle size={14} /> Reject</button>
          <button onClick={() => onApprove('approved', reason)} className="btn-gold text-sm"><CheckSquare size={14} /> Approve</button>
        </div>
      </div>
    </Modal>
  );
}
