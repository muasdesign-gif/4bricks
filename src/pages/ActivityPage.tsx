import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { PageHeader, LoadingState, EmptyState } from '@/components/ui';
import { formatDateTime } from '@/lib/format';
import { History, User, FileEdit, Trash2, Check, LogIn } from 'lucide-react';
import type { AuditEvent, StaffProfile } from '@/types';

const ACTION_ICONS: Record<string, typeof User> = {
  created: FileEdit,
  updated: FileEdit,
  deleted: Trash2,
  approved: Check,
  login: LogIn,
};

export function ActivityPage() {
  const { profile } = useAuth();
  const isCeo = profile?.role === 'ceo';
  const [events, setEvents] = useState<(AuditEvent & { actor?: StaffProfile })[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    let query = supabase.from('audit_events').select('*').order('created_at', { ascending: false }).limit(200);
    if (!isCeo) query = query.eq('actor_id', profile!.id);
    const { data } = await query;
    let auditEvents = (data || []) as AuditEvent[];
    if (isCeo) {
      const actorIds = [...new Set(auditEvents.map((e) => e.actor_id).filter(Boolean))] as string[];
      if (actorIds.length > 0) {
        const { data: staff } = await supabase.from('staff_profiles').select('*').in('id', actorIds);
        const staffMap = new Map(((staff || []) as StaffProfile[]).map((s) => [s.id, s]));
        auditEvents = auditEvents.map((e) => ({ ...e, actor: e.actor_id ? staffMap.get(e.actor_id) : undefined }));
      }
    }
    setEvents(auditEvents);
    setLoading(false);
  }, [profile, isCeo]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader title="Activity" subtitle={isCeo ? "All system activity log" : "Your activity history"} />

      {events.length === 0 ? (
        <EmptyState icon={History} title="No activity" message="Actions will appear here as they happen." />
      ) : (
        <div className="card p-6">
          <div className="space-y-3">
            {events.map((event) => {
              const Icon = ACTION_ICONS[event.action] || History;
              return (
                <div key={event.id} className="flex gap-3 items-start py-2 border-b border-brand-50 last:border-0">
                  <div className="p-2 rounded-lg bg-brand-100 text-brand-500 shrink-0"><Icon size={16} /></div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-brand-800"><span className="font-medium capitalize">{event.action}</span>{event.target_type && <span className="text-brand-400"> on {event.target_type}</span>}</p>
                    <p className="text-xs text-brand-400">{isCeo && event.actor ? event.actor.full_name : 'You'} · {formatDateTime(event.created_at)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
