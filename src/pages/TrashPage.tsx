import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/context/ToastContext';
import { PageHeader, LoadingState, EmptyState } from '@/components/ui';
import { Modal, ConfirmDialog } from '@/components/Modal';
import { formatDate } from '@/lib/format';
import { Trash2, RotateCcw, X } from 'lucide-react';
import type { TrashItem } from '@/types';

export function TrashPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<TrashItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showRestore, setShowRestore] = useState<TrashItem | null>(null);
  const [showPurge, setShowPurge] = useState<TrashItem | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from('trash_items').select('*').order('deleted_at', { ascending: false });
    setItems((data || []) as TrashItem[]);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleRestore(item: TrashItem) {
    const table = item.record_type === 'lead' ? 'leads' : item.record_type === 'property' ? 'properties' : 'agents';
    await supabase.from(table).update({ deleted_at: null, deleted_by: null, delete_reason: null }).eq('id', item.record_id);
    await supabase.from('trash_items').delete().eq('id', item.id);
    toast(`${item.record_type} restored`, 'success');
    setShowRestore(null);
    load();
  }

  async function handlePurge(item: TrashItem) {
    const table = item.record_type === 'lead' ? 'leads' : item.record_type === 'property' ? 'properties' : 'agents';
    await supabase.from(table).delete().eq('id', item.record_id);
    await supabase.from('trash_items').delete().eq('id', item.id);
    toast(`${item.record_type} permanently deleted`, 'success');
    setShowPurge(null);
    load();
  }

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader title="Trash" subtitle="Soft-deleted records — restore or permanently delete" />

      {items.length === 0 ? (
        <EmptyState icon={Trash2} title="Trash is empty" message="Deleted records will appear here for recovery." />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.id} className="card p-4 flex items-center justify-between flex-wrap gap-3">
              <div>
                <p className="font-medium text-brand-800">{item.record_name || item.record_id.slice(0, 8)}</p>
                <p className="text-xs text-brand-400 capitalize">{item.record_type} · Deleted {formatDate(item.deleted_at)}</p>
                {item.delete_reason && <p className="text-xs text-brand-400 mt-0.5">{item.delete_reason}</p>}
              </div>
              <div className="flex gap-2">
                <button onClick={() => setShowRestore(item)} className="btn-secondary text-sm"><RotateCcw size={14} /> Restore</button>
                <button onClick={() => setShowPurge(item)} className="btn-ghost text-sm text-error-500"><X size={14} /> Permanently Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog open={!!showRestore} title="Restore record?" message={`"${showRestore?.record_name || showRestore?.record_id.slice(0, 8)}" will be restored to active records.`} confirmLabel="Restore" onConfirm={() => showRestore && handleRestore(showRestore)} onCancel={() => setShowRestore(null)} />
      <ConfirmDialog open={!!showPurge} title="Permanently delete?" message={`"${showPurge?.record_name || showPurge?.record_id.slice(0, 8)}" will be permanently deleted. This cannot be undone.`} confirmLabel="Delete Forever" danger onConfirm={() => showPurge && handlePurge(showPurge)} onCancel={() => setShowPurge(null)} />
    </div>
  );
}
