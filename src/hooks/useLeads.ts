import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import type { Lead, LeadEvent, LeadStatus } from '@/types';
import { todayInKarachi } from '@/lib/format';

export function useLeads() {
  const { profile } = useAuth();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isCeo = profile?.role === 'ceo';

  const loadLeads = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    let query = supabase.from('leads').select('*').is('deleted_at', null);
    if (!isCeo) {
      query = query.eq('assignee_id', profile.id);
    }
    query = query.order('created_at', { ascending: false });
    const { data, error } = await query;
    if (error) setError(error.message);
    else setLeads((data || []) as Lead[]);
    setLoading(false);
  }, [profile, isCeo]);

  useEffect(() => {
    loadLeads();
  }, [loadLeads]);

  const createLead = useCallback(
    async (lead: Partial<Lead>) => {
      const { data, error } = await supabase
        .from('leads')
        .insert({
          ...lead,
          lead_code: '',
          status: lead.status || 'Incoming',
          created_by: profile?.id,
        })
        .select()
        .maybeSingle();
      if (error) throw error;
      loadLeads();
      return data;
    },
    [profile, loadLeads]
  );

  const updateLead = useCallback(
    async (id: string, updates: Partial<Lead>) => {
      const { error } = await supabase
        .from('leads')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
      loadLeads();
    },
    [loadLeads]
  );

  const softDeleteLead = useCallback(
    async (id: string, reason: string) => {
      const { error } = await supabase
        .from('leads')
        .update({
          deleted_at: new Date().toISOString(),
          deleted_by: profile?.id,
          delete_reason: reason,
        })
        .eq('id', id);
      if (error) throw error;
      await supabase.from('trash_items').insert({
        record_type: 'lead',
        record_id: id,
        deleted_by: profile?.id,
        delete_reason: reason,
      });
      loadLeads();
    },
    [profile, loadLeads]
  );

  const assignLead = useCallback(
    async (id: string, assigneeId: string | null) => {
      const updates: Partial<Lead> = {
        assignee_id: assigneeId,
        assigned_seen_at: null,
        status: assigneeId ? 'Assigned' : 'Incoming',
        updated_at: new Date().toISOString(),
      };
      const { error } = await supabase.from('leads').update(updates).eq('id', id);
      if (error) throw error;

      await supabase.from('lead_events').insert({
        lead_id: id,
        event_type: 'reassigned',
        actor_id: profile?.id,
        metadata: { new_assignee: assigneeId },
      });

      if (assigneeId) {
        await supabase.from('notifications').insert({
          user_id: assigneeId,
          type: 'assignment',
          title: 'New lead assigned to you',
          body: 'A lead has been assigned to you. Review and follow up.',
          lead_id: id,
        });
      }
      loadLeads();
    },
    [profile, loadLeads]
  );

  const addEvent = useCallback(
    async (leadId: string, eventType: string, notes: string, metadata?: Record<string, unknown>) => {
      const { error } = await supabase.from('lead_events').insert({
        lead_id: leadId,
        event_type: eventType,
        notes,
        actor_id: profile?.id,
        metadata: metadata || {},
      });
      if (error) throw error;
    },
    [profile]
  );

  const getEvents = useCallback(async (leadId: string) => {
    const { data } = await supabase
      .from('lead_events')
      .select('*')
      .eq('lead_id', leadId)
      .order('created_at', { ascending: false });
    return (data || []) as LeadEvent[];
  }, []);

  const updateStatus = useCallback(
    async (id: string, status: LeadStatus, nextFollowUp?: string | null) => {
      const updates: Partial<Lead> = {
        status,
        updated_at: new Date().toISOString(),
      };
      if (nextFollowUp !== undefined) updates.next_follow_up = nextFollowUp;
      const { error } = await supabase.from('leads').update(updates).eq('id', id);
      if (error) throw error;

      const eventType =
        status === 'Closed Won' ? 'closed_won' :
        status === 'Closed Lost' ? 'closed_lost' :
        status === 'Visit Planned' ? 'visit_planned' :
        status === 'Visit Completed' ? 'visit_completed' :
        status === 'Contacted' ? 'contacted' :
        status === 'Negotiation' ? 'negotiation' : 'status_change';

      await supabase.from('lead_events').insert({
        lead_id: id,
        event_type: eventType,
        actor_id: profile?.id,
        metadata: { status, next_follow_up: nextFollowUp },
      });
      loadLeads();
    },
    [profile, loadLeads]
  );

  const overdueLeads = leads.filter(
    (l) =>
      l.next_follow_up &&
      l.next_follow_up < todayInKarachi() &&
      !['Closed Won', 'Closed Lost'].includes(l.status)
  );

  return {
    leads,
    loading,
    error,
    reload: loadLeads,
    createLead,
    updateLead,
    softDeleteLead,
    assignLead,
    addEvent,
    getEvents,
    updateStatus,
    overdueLeads,
  };
}
