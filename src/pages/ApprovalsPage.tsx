import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/context/ToastContext';
import { PageHeader, LoadingState, EmptyState } from '@/components/ui';
import { formatDate, getStatusBadgeClass } from '@/lib/format';
import { CheckSquare, Check, X, AlertCircle } from 'lucide-react';
import type { Property } from '@/types';

export function ApprovalsPage({ onNavigate }: { onNavigate: (v: string) => void }) {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [pending, setPending] = useState<Property[]>([]);
  const [revisions, setRevisions] = useState<{ id: string; property_id: string; revision_data: Record<string, unknown>; status: string; created_at: string; properties: { title: string; reference: string } | null }[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const [propRes, revRes] = await Promise.all([
      supabase.from('properties').select('*').eq('approval_status', 'Pending Review').is('deleted_at', null).order('created_at', { ascending: false }),
      supabase.from('property_revisions').select('id, property_id, revision_data, status, created_at, properties (title, reference)').eq('status', 'Pending').order('created_at', { ascending: false }),
    ]);
    setPending((propRes.data || []) as Property[]);
    setRevisions((revRes.data || []) as typeof revisions);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleAction(prop: Property, action: 'approved' | 'rejected' | 'changes_requested') {
    const reason = action === 'approved' ? '' : prompt('Enter reason:') || '';
    await supabase.from('property_approvals').insert({ property_id: prop.id, action, reason: reason || null, actor_id: profile?.id });
    const statusMap = { approved: 'Approved', rejected: 'Rejected', 'changes_requested': 'Changes Requested' };
    await supabase.from('properties').update({ approval_status: statusMap[action], updated_at: new Date().toISOString() }).eq('id', prop.id);
    toast(`Property ${action.replace(/_/g, ' ')}`, 'success');
    load();
  }

  async function handleRevision(revId: string, propertyId: string, action: 'Approved' | 'Rejected', revisionData: Record<string, unknown>) {
    const { data: prop } = await supabase.from('properties').select('*').eq('id', propertyId).maybeSingle();
    if (action === 'Approved' && prop) {
      await supabase.from('properties').update({ ...revisionData, updated_at: new Date().toISOString() }).eq('id', propertyId);
    }
    await supabase.from('property_revisions').update({ status: action, reviewed_by: profile?.id, reviewed_at: new Date().toISOString() }).eq('id', revId);
    toast(`Revision ${action.toLowerCase()}`, 'success');
    load();
  }

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader title="Approvals" subtitle="Review pending property submissions and revisions" />

      {pending.length === 0 && revisions.length === 0 ? (
        <EmptyState icon={CheckSquare} title="No pending approvals" message="All submissions have been reviewed." />
      ) : (
        <>
          {pending.length > 0 && (
            <div>
              <h2 className="text-lg font-serif font-semibold text-brand-800 mb-3">Pending Submissions ({pending.length})</h2>
              <div className="space-y-3">
                {pending.map((prop) => (
                  <div key={prop.id} className="card p-4 flex items-center justify-between flex-wrap gap-3">
                    <div>
                      <p className="font-medium text-brand-800">{prop.title}</p>
                      <p className="text-xs text-brand-400 font-mono">{prop.reference} · {formatDate(prop.created_at)}</p>
                    </div>
                    <span className="badge-warning badge">{prop.approval_status}</span>
                    <div className="flex gap-2">
                      <button onClick={() => handleAction(prop, 'changes_requested')} className="btn-secondary text-sm"><AlertCircle size={14} /> Changes</button>
                      <button onClick={() => handleAction(prop, 'rejected')} className="btn-danger text-sm"><X size={14} /> Reject</button>
                      <button onClick={() => handleAction(prop, 'approved')} className="btn-gold text-sm"><Check size={14} /> Approve</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {revisions.length > 0 && (
            <div>
              <h2 className="text-lg font-serif font-semibold text-brand-800 mb-3">Pending Revisions ({revisions.length})</h2>
              <div className="space-y-3">
                {revisions.map((rev) => (
                  <div key={rev.id} className="card p-4 flex items-center justify-between flex-wrap gap-3">
                    <div>
                      <p className="font-medium text-brand-800">{rev.properties?.title || 'Unknown'}</p>
                      <p className="text-xs text-brand-400 font-mono">{rev.properties?.reference} · {formatDate(rev.created_at)}</p>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => handleRevision(rev.id, rev.property_id, 'Rejected', rev.revision_data)} className="btn-danger text-sm"><X size={14} /> Reject</button>
                      <button onClick={() => handleRevision(rev.id, rev.property_id, 'Approved', rev.revision_data)} className="btn-gold text-sm"><Check size={14} /> Approve</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
