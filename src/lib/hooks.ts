import { useEffect, useState, useCallback } from 'react';
import { supabase } from './supabase';
import { useAuth } from './auth';
import type { Lead, Property, Agent, Message, Attendance, Profile, SharedContact } from '@/types';

export function useLeads() {
  const { user } = useAuth();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    let query = supabase
      .from('leads')
      .select('*, assigned_agent:agents(id, name, email)')
      .order('created_at', { ascending: false });

    if (!user.isOwner) {
      const staffFilters = [`assigned_to.eq.${user.id}`, `created_by.eq.${user.id}`];
      if (user.agentId) {
        staffFilters.push(`assigned_agent_id.eq.${user.agentId}`);
      }
      query = query.or(staffFilters.join(','));
    }

    const { data, error } = await query;
    if (error) {
      console.error('Failed to load leads', error);
      setLeads([]);
    } else {
      setLeads((data || []) as Lead[]);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!user?.isOwner) return;
    const channel = supabase
      .channel(`leads-updates-${user.id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'leads' }, () => {
        void load();
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [user?.id, user?.isOwner, load]);

  return { leads, loading, reload: load, setLeads };
}

export function useProperties() {
  const { user } = useAuth();
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    let query = supabase
      .from('properties')
      .select('*, assigned_staff:profiles!properties_assigned_staff_id_fkey(id, full_name, phone)')
      .order('created_at', { ascending: false });

    if (!user.isOwner) {
      query = query.eq('approved', true);
    }

    const { data, error } = await query;
    if (error) {
      console.error('Failed to load properties', error);
      setProperties([]);
    } else {
      setProperties((data || []) as Property[]);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  return { properties, loading, reload: load, setProperties };
}

export function useAgents() {
  const { user } = useAuth();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    const { data, error } = await supabase
      .from('agents')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Failed to load agents', error);
      setAgents([]);
    } else {
      setAgents((data || []) as Agent[]);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  return { agents, loading, reload: load, setAgents };
}

export function useMessages() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    let query = supabase
      .from('messages')
      .select('*, sender:profiles!messages_sender_id_fkey(id, full_name, avatar_url)')
      .order('created_at', { ascending: true });
    if (!user.isOwner) {
      query = query.or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`);
    }
    const { data, error } = await query;
    if (error) {
      console.error('Failed to load messages', error);
      setMessages([]);
    } else {
      setMessages((data || []) as Message[]);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
    const channel = supabase
      .channel('messages-changes')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [load]);

  return { messages, loading, reload: load };
}

interface MessageNotification {
  id: string;
  title: string;
  body: string | null;
  read_at: string | null;
  created_at: string;
}

export function useMessageNotifications() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<MessageNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      setLoading(false);
      return;
    }

    const { data, error: loadError } = await supabase
      .from('notifications')
      .select('id, title, body, read_at, created_at')
      .eq('user_id', user.id)
      .eq('type', 'message')
      .order('created_at', { ascending: false })
      .limit(10);
    if (loadError) {
      console.error('Failed to load message notifications', loadError);
      setError('Could not load message notifications.');
      setLoading(false);
      return;
    }

    const rows = (data || []) as MessageNotification[];
    setNotifications(rows);
    setUnreadCount(rows.filter((notification) => !notification.read_at).length);
    setError(null);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    void loadNotifications();
    if (!user) return;

    const channel = supabase
      .channel(`message-notifications-${user.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` },
        (payload) => {
          if (payload.new.type === 'message') void loadNotifications();
        },
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error('Message notification subscription failed', status);
        }
      });

    return () => { void supabase.removeChannel(channel); };
  }, [user, loadNotifications]);

  const markAsRead = useCallback(async (id: string) => {
    if (!user) return;
    const { error: updateError } = await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', user.id);
    if (updateError) {
      console.error('Failed to mark message notification as read', updateError);
      setError('Could not update message notification.');
      return;
    }
    await loadNotifications();
  }, [user, loadNotifications]);

  const markAllAsRead = useCallback(async () => {
    if (!user) return;
    const { error: updateError } = await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('user_id', user.id)
      .eq('type', 'message')
      .is('read_at', null);
    if (updateError) {
      console.error('Failed to mark message notifications as read', updateError);
      setError('Could not update message notifications.');
      return;
    }
    await loadNotifications();
  }, [user, loadNotifications]);

  return { notifications, unreadCount, loading, error, markAsRead, markAllAsRead };
}

export function useAttendance(from: string, to: string) {
  const { user } = useAuth();
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    const { data, error } = await supabase
      .from('attendance')
      .select('*, user:profiles!attendance_user_id_fkey(id, full_name, avatar_url)')
      .gte('clock_in', from)
      .lt('clock_in', to)
      .order('clock_in', { ascending: false });
    if (error) {
      console.error('Failed to load attendance', error);
      setAttendance([]);
    } else {
      setAttendance((data || []) as Attendance[]);
    }
    setLoading(false);
  }, [user, from, to]);

  useEffect(() => { load(); }, [load]);

  return { attendance, loading, reload: load };
}

export function useSharedContacts() {
  const { user } = useAuth();
  const [contacts, setContacts] = useState<SharedContact[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    const rows: SharedContact[] = [];
    const pageSize = 1000;
    for (let from = 0; ; from += pageSize) {
      const { data, error } = await supabase
        .from('shared_contacts')
        .select('*')
        .order('area', { ascending: true })
        .order('name', { ascending: true })
        .order('id', { ascending: true })
        .range(from, from + pageSize - 1);
      if (error) {
        console.error('Failed to load shared contacts', error);
        setContacts([]);
        setLoading(false);
        return;
      }
      rows.push(...((data || []) as SharedContact[]));
      if (!data || data.length < pageSize) break;
    }
    setContacts(rows);
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  return { contacts, loading, reload: load };
}

export function useProfiles() {
  const { user } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user || !user.isOwner) { setLoading(false); return; }
    const [legacyResult, staffResult] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('staff_profiles').select('*').order('created_at', { ascending: false }),
    ]);
    if (legacyResult.error && staffResult.error) {
      console.error('Failed to load profiles', legacyResult.error, staffResult.error);
      setProfiles([]);
    } else {
      const legacyProfiles = (legacyResult.data || []) as Profile[];
      const staffProfiles = (staffResult.data || []) as Array<Profile & { designation?: string }>;
      const staffMap = new Map(staffProfiles.map((profile) => [profile.id, {
        ...profile,
        full_name: profile.full_name || legacyProfiles.find((item) => item.id === profile.id)?.full_name || null,
        role: profile.role === 'ceo' ? 'owner' : 'agent',
      }]));

      const merged = new Map<string, Profile>();
      legacyProfiles.forEach((profile) => merged.set(profile.id, profile));
      staffMap.forEach((profile, id) => merged.set(id, profile));
      setProfiles(Array.from(merged.values()).sort((a, b) =>
        (b.created_at || '').localeCompare(a.created_at || ''),
      ));
    }
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  return { profiles, loading, reload: load, setProfiles };
}
