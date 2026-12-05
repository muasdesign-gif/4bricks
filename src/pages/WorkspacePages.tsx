import { useMemo, useState, useRef, useEffect } from 'react';
import {
  ArrowDownToLine, ArrowUpToLine, ArrowRight, CalendarDays, CalendarClock,
  ChevronLeft, ChevronRight, Clock3, Download,
  MessageCircle, MessageSquare, Phone, Plus, Search, Send, X,
  CheckCircle2, UsersRound, Trash2, Eye, Pencil, CalendarPlus, Handshake, Percent, UserPlus,
  Bell, Printer, Upload, FileVideo, FileSpreadsheet, FileText,
  Building2, UserRound,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useLeads, useProperties, useMessages, useAttendance, useProfiles, useSharedContacts } from '@/lib/hooks';
import { useAuth } from '@/lib/auth';
import { parseCSV, parseSpreadsheet, findCSVValue, exportToCSV, downloadTemplate } from '@/lib/csv';
import { uploadPropertyMedia, uploadAvatar } from '@/lib/upload';
import { resizeImage } from '@/lib/image';
import { matchesSearchFieldsInSameField } from '@/lib/search';
import { formatTime12Hour, localDayKey, localDayRange, localMonthRange } from '@/lib/time';
import PropertyImageLightbox from '@/components/PropertyImageLightbox';
import type { Page, Lead, Property, Profile, Attendance, SharedContact } from '@/types';

interface WorkspacePageProps { onNavigate: (page: Page) => void }
interface PropertyStaffOption { id: string; full_name: string | null; phone: string | null; role?: string }
interface PropertyPhotoPreview { file: File; preview: string }
interface PropertyFormData {
  title: string;
  type: string;
  status: string;
  price: string;
  location: string;
  bedrooms: string;
  bathrooms: string;
  area: string;
  images: File[];
  video_url: string;
  assigned_staff_id: string;
  owner_name: string;
  owner_phone: string;
  bank_loan: boolean;
}

async function removePropertyPhotoUploads(urls: string[]) {
  const paths = urls.map((url) => url.split('/property-images/')[1]).filter(Boolean);
  if (paths.length === 0) return;
  const { error } = await supabase.storage.from('property-images').remove(paths);
  if (error) throw new Error(`Could not clean up uploaded property photos: ${error.message}`);
}

async function uploadPropertyPhotos(files: File[]): Promise<string[]> {
  const urls: string[] = [];
  try {
    for (const file of files) {
      const optimized = await resizeImage(file);
      const url = await uploadPropertyMedia(optimized, 'image');
      if (!url) throw new Error(`Could not upload "${file.name}". Please try again.`);
      urls.push(url);
    }
    return urls;
  } catch (error) {
    try {
      await removePropertyPhotoUploads(urls);
    } catch (cleanupError) {
      console.error('Failed to clean up property photo uploads', cleanupError);
    }
    throw error;
  }
}

function initialsOf(name: string) {
  return name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
}

function formatDatabaseError(error: { message: string; code?: string; details?: string | null; hint?: string | null }) {
  return [
    error.message,
    error.code && `Code: ${error.code}`,
    error.details && `Details: ${error.details}`,
    error.hint && `Hint: ${error.hint}`,
  ].filter(Boolean).join(' — ');
}

function Badge({ children, tone = 'slate' }: { children: React.ReactNode; tone?: string }) {
  const styles: Record<string, string> = { slate: 'bg-slate-100 text-slate-600', red: 'bg-red-50 text-red-600 border border-red-100', green: 'bg-emerald-50 text-emerald-600', purple: 'bg-violet-50 text-violet-700', orange: 'bg-orange-50 text-orange-600', blue: 'bg-blue-50 text-blue-600' };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold whitespace-nowrap ${styles[tone] || styles.slate}`}>{children}</span>;
}
function ActionButton({ children, primary = false, onClick, disabled }: { children: React.ReactNode; primary?: boolean; onClick?: () => void; disabled?: boolean }) {
  return <button onClick={onClick} disabled={disabled} className={`${primary ? 'bg-[#10213f] text-white border-[#10213f]' : 'bg-white text-slate-700'} border rounded-xl px-3.5 py-2 text-xs font-semibold hover:shadow-sm transition flex items-center gap-2 disabled:opacity-50`}>{children}</button>;
}
function PageHeader({ title, description, actions }: { title: string; description: string; actions?: React.ReactNode }) {
  return <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4"><div><h1 className="text-[23px] leading-7 font-semibold text-slate-900">{title}</h1><p className="text-xs text-slate-500 mt-1">{description}</p></div><div className="flex items-center gap-2">{actions}</div></div>;
}

function printPage() {
  window.print();
}

function waReminderLink(phone: string | null, leadName: string, context: string): string {
  const num = phone?.replace(/\D/g, '') || '';
  const msg = encodeURIComponent(
    `Dear ${leadName}, this is a reminder from 4 Bricks Marketing regarding your ${context}. Please let us know if you have any questions. Thank you!`
  );
  return `https://wa.me/${num}?text=${msg}`;
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const hours = Math.floor(diff / 3600000);
  if (hours < 1) return `${Math.floor(diff / 60000)}m`;
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

const CONTACTS_PAGE_SIZE = 100;

const STATUS_TABS = ['All', 'New', 'Contacted', 'Visit Scheduled', 'Negotiating', 'Closed', 'Lost'] as const;
const STATUSES = ['New', 'Contacted', 'Visit Scheduled', 'Negotiating', 'Closed', 'Lost'];

export function WorkspaceDashboard({ onNavigate }: WorkspacePageProps) {
  const { user } = useAuth();
  const { leads, loading } = useLeads();
  const { properties } = useProperties();
  const { profiles } = useProfiles();
  const { contacts: sharedContacts } = useSharedContacts();
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);
  const selectedStaff = profiles.find((profile) => profile.id === selectedStaffId);
  const newLeads = leads.filter((lead) => lead.status === 'New');
  const activeStaff = profiles.filter((profile) =>
    profile.role !== 'owner' && profile.is_active !== false,
  );
  const closed = leads.filter((lead) => lead.status === 'Closed');
  const visits = leads.filter((lead) => lead.status === 'Visit Scheduled');
  const pendingFollowUps = leads.filter((lead) => lead.status === 'Contacted' || lead.status === 'Negotiating');
  const conversionRate = leads.length > 0 ? `${((closed.length / leads.length) * 100).toFixed(0)}%` : '0%';

  if (selectedStaff && user?.isOwner) {
    return <StaffWorkDetails profile={selectedStaff} leads={leads} onBack={() => setSelectedStaffId(null)} />;
  }

  if (loading) return <div className="p-8 text-center text-sm text-slate-400">Loading your dashboard...</div>;

  return <div className="-m-4 min-h-[calc(100vh-52px)] bg-[#fbf9f6] p-4 text-slate-800 md:-m-5 md:p-5 lg:-m-6 lg:p-6">
    <div className="mb-3">
      <h1 className="text-xl font-bold leading-tight text-slate-800 sm:text-2xl">
        Welcome back, <span className="text-amber-600">{user?.name?.split(' ')[0] || 'there'}</span>
      </h1>
      <p className="mt-0.5 text-xs text-slate-500">Here's what's happening across your workspace today.</p>
    </div>

    {newLeads.length > 0 && (
      <button onClick={() => onNavigate('leads')} className="mb-2.5 flex w-full items-center gap-3 rounded-xl border border-amber-300 bg-gradient-to-r from-amber-50 to-[#fffaf0] px-3 py-2.5 text-left shadow-sm transition hover:border-amber-400 sm:px-4">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700"><UserPlus className="h-4 w-4" /></span>
        <span className="h-5 w-px shrink-0 bg-amber-500" />
        <span className="min-w-0 flex-1 text-sm font-bold text-slate-800">
          {newLeads.length} new lead{newLeads.length === 1 ? '' : 's'} need{newLeads.length === 1 ? 's' : ''} first contact.
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-900 shadow-sm">
          View lead <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </button>
    )}

    <div className="grid gap-2.5 md:grid-cols-3">
      <button onClick={() => onNavigate('properties')} className="group relative flex min-h-[156px] overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-sm transition hover:border-slate-300 md:col-span-2">
        <img src="/dashboard-property.jpg" alt="" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.02]" />
        <div className="absolute inset-0 bg-gradient-to-r from-white from-0% via-white/90 via-25% to-transparent to-45%" />
        <div className="relative z-10 flex w-full max-w-[270px] flex-col items-start justify-center p-5 sm:p-6">
          <span className="flex items-center gap-2 text-sm font-semibold text-slate-800"><Building2 className="h-4 w-4" /> Properties</span>
          <span className="mt-1 text-[42px] font-bold leading-none text-slate-800">{properties.length}</span>
          <span className="mt-1 text-sm text-slate-600">Active listings</span>
          <span className="mt-2 inline-flex items-center gap-2 rounded-lg bg-[#28643a] px-4 py-2 text-xs font-bold text-white transition group-hover:bg-[#1f512f]">
            View properties <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </button>

      <section className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <h2 className="mb-2 text-base font-bold text-slate-800">Today</h2>
        <div className="space-y-1.5">
          <button onClick={() => onNavigate('leads')} className="flex w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-left">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-red-50 text-red-500"><Phone className="h-4 w-4" /></span>
            <span className="flex-1 text-xs text-slate-700">Not contacted</span>
            <span className="text-base font-bold text-red-500">{newLeads.length}</span>
          </button>
          <button onClick={() => onNavigate('followups')} className="flex w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-left">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-amber-50 text-amber-600"><Clock3 className="h-4 w-4" /></span>
            <span className="flex-1 text-xs text-slate-700">Pending follow-ups</span>
            <span className="text-base font-bold text-amber-600">{pendingFollowUps.length}</span>
          </button>
          <button onClick={() => onNavigate('visits')} className="flex w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-left">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-sky-50 text-sky-600"><CalendarClock className="h-4 w-4" /></span>
            <span className="flex-1 text-xs text-slate-700">Upcoming visits</span>
            <span className="text-base font-bold text-sky-600">{visits.length}</span>
          </button>
        </div>
      </section>
    </div>

    <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
      {[
        { label: 'Total leads', value: leads.length, icon: UserRound, tone: 'amber', page: 'leads' as Page },
        { label: 'Won', value: closed.length, icon: Handshake, tone: 'green', page: 'pipeline' as Page },
        { label: 'Conversion', value: conversionRate, icon: Percent, tone: 'blue', page: 'reports' as Page },
        { label: 'Team members', value: activeStaff.length, icon: UsersRound, tone: 'cyan', page: 'team' as Page },
        { label: 'Karachi agents', value: sharedContacts.length.toLocaleString(), icon: Building2, tone: 'amber', page: 'contacts' as Page },
      ].map(({ label, value, icon: Icon, tone, page }) => {
        const colors: Record<string, string> = {
          amber: 'text-amber-700 bg-amber-50',
          green: 'text-emerald-700 bg-emerald-50',
          blue: 'text-sky-700 bg-sky-50',
          cyan: 'text-emerald-700 bg-emerald-50',
        };
        return <button key={label} onClick={() => onNavigate(page)} className={`flex min-h-[66px] items-center gap-2 rounded-xl border px-2.5 py-2 text-left shadow-sm transition hover:border-slate-300 sm:gap-3 sm:px-3 ${label === 'Total leads' ? 'border-amber-200 bg-[#fffaf1]' : 'border-slate-200 bg-white'}`}>
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${colors[tone]}`}><Icon className="h-[18px] w-[18px]" /></span>
          <span className="min-w-0">
            <span className="block truncate text-[10px] text-slate-600 sm:text-[11px]">{label}</span>
            <span className="block text-xl font-bold leading-tight text-slate-800 sm:text-2xl">{value}</span>
          </span>
        </button>;
      })}
    </div>

    <section className="mt-2.5 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4">
      <div className="mb-2.5 flex items-center gap-2 text-base font-bold text-slate-800">
        <UsersRound className="h-5 w-5 text-emerald-700" /> Team Directory
      </div>
      {activeStaff.length > 0 ? (
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-4">
          {activeStaff.map((profile) => (
            <button key={profile.id} onClick={() => setSelectedStaffId(profile.id)} className="truncate rounded-md border border-slate-200 bg-[#fbfbfa] px-3 py-2 text-left text-[10px] font-semibold uppercase text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 sm:text-[11px]">
              {profile.full_name || profile.email}
            </button>
          ))}
        </div>
      ) : (
        <p className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">No team members are available yet.</p>
      )}
    </section>
  </div>;
}

function StaffWorkDetails({ profile, leads, onBack }: { profile: Profile; leads: Lead[]; onBack: () => void }) {
  const { user } = useAuth();
  const [reminderLead, setReminderLead] = useState<Lead | null>(null);
  const [reminderText, setReminderText] = useState('');
  const [sendingReminder, setSendingReminder] = useState(false);
  const [reminderError, setReminderError] = useState<string | null>(null);
  const [reminderSent, setReminderSent] = useState<string | null>(null);
  const { attendance, loading: attendanceLoading } = useAttendance(
    '2000-01-01T00:00:00.000Z',
    '2100-01-01T00:00:00.000Z',
  );
  const memberLeads = leads.filter((lead) =>
    lead.assigned_to === profile.id || lead.assigned_agent_id === profile.id || lead.created_by === profile.id,
  );
  const followUps = memberLeads.filter((lead) => lead.status === 'Contacted' || lead.status === 'Negotiating');
  const siteVisits = memberLeads.filter((lead) => lead.status === 'Visit Scheduled');
  const memberAttendance = attendance.filter((record) => record.user_id === profile.id);
  const memberName = profile.full_name || profile.email;

  const sendReminder = async () => {
    if (!reminderLead || !reminderText.trim()) return;
    if (!user) {
      setReminderError('Your session expired. Please sign in again.');
      return;
    }
    setSendingReminder(true);
    setReminderError(null);
    const { error } = await supabase.from('messages').insert({
      sender_id: user.id,
      recipient_id: profile.id,
      text: `[LEAD REMINDER] ${reminderLead.name}\n${reminderText.trim()}`,
    });
    setSendingReminder(false);
    if (error) {
      console.error('Failed to send lead reminder', error);
      setReminderError('Could not send reminder. Please try again.');
      return;
    }
    setReminderSent(`Reminder sent to ${memberName}.`);
    setReminderLead(null);
    setReminderText('');
  };

  return <div>
    <PageHeader
      title={memberName}
      description="Staff work overview: leads, follow-ups, site visits, and attendance."
      actions={<ActionButton onClick={onBack}><ChevronLeft className="w-3.5 h-3.5" />Back to Dashboard</ActionButton>}
    />
    {reminderSent && <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-700">{reminderSent}</div>}
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
      {[
        ['Leads', memberLeads.length],
        ['Follow-ups', followUps.length],
        ['Site Visits', siteVisits.length],
        ['Attendance Records', attendanceLoading ? '…' : memberAttendance.length],
      ].map(([label, count]) => (
        <div key={label} className="bg-white rounded-2xl border border-slate-100 p-4">
          <p className="text-xs text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">{count}</p>
        </div>
      ))}
    </div>
    <div className="mt-5 space-y-4">
      <StaffLeadSection
        title="Assigned and Created Leads"
        rows={memberLeads}
        onRemind={(lead) => {
          setReminderLead(lead);
          setReminderText(`Please update the lead "${lead.name}" and add the latest progress.`);
          setReminderError(null);
          setReminderSent(null);
        }}
      />
      <StaffLeadSection title="Follow-ups" rows={followUps} />
      <StaffLeadSection title="Site Visits" rows={siteVisits} />
      <section className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100">
          <h2 className="text-sm font-semibold text-slate-900">Attendance</h2>
        </div>
        {attendanceLoading ? (
          <div className="p-6 text-center text-sm text-slate-400">Loading attendance...</div>
        ) : memberAttendance.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-400">No attendance records found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50"><tr>{['DATE', 'CLOCK IN', 'CLOCK OUT', 'DURATION', 'STATUS'].map((heading) => <th key={heading} className={attendanceHeadCell}>{heading}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100">{memberAttendance.map((record) => (
                <tr key={record.id}>
                  <td className={attendanceCell}>{new Date(record.clock_in).toLocaleDateString()}</td>
                  <td className={attendanceCell}>{formatTime12Hour(record.clock_in)}</td>
                  <td className={attendanceCell}>{record.clock_out ? formatTime12Hour(record.clock_out) : '—'}</td>
                  <td className={attendanceCell}>{formatDuration(record.clock_in, record.clock_out || new Date().toISOString())}</td>
                  <td className={attendanceCell}>{record.clock_out ? 'Done' : 'Active'}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>
    </div>
    {reminderLead && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" onClick={() => setReminderLead(null)}>
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl" onClick={(event) => event.stopPropagation()}>
        <h2 className="text-sm font-semibold text-slate-900">Remind {memberName}</h2>
        <p className="mt-1 text-xs text-slate-500">Lead: {reminderLead.name}</p>
        {reminderError && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">{reminderError}</p>}
        <textarea value={reminderText} onChange={(event) => setReminderText(event.target.value)} rows={4} className="mt-4 w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-xs text-slate-700 outline-none focus:border-slate-400" placeholder="Write what update is needed..." />
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={() => setReminderLead(null)} disabled={sendingReminder} className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 disabled:opacity-50">Cancel</button>
          <button onClick={() => { void sendReminder(); }} disabled={sendingReminder || !reminderText.trim()} className="inline-flex items-center gap-2 rounded-xl bg-[#10213f] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50"><Send className="h-3.5 w-3.5" />{sendingReminder ? 'Sending...' : 'Send Reminder'}</button>
        </div>
      </div>
    </div>}
  </div>;
}

function StaffLeadSection({ title, rows, onRemind }: { title: string; rows: Lead[]; onRemind?: (lead: Lead) => void }) {
  return <section className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
    <div className="px-4 py-3 border-b border-slate-100">
      <h2 className="text-sm font-semibold text-slate-900">{title} <span className="text-slate-400 font-normal">({rows.length})</span></h2>
    </div>
    {rows.length === 0 ? (
      <div className="p-6 text-center text-sm text-slate-400">No records found.</div>
    ) : (
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-slate-50"><tr>{['LEAD', 'STATUS', 'SOURCE', 'AREA', 'CREATED', ...(onRemind ? ['ACTION'] : [])].map((heading) => <th key={heading} className="px-4 py-2 text-[9px] font-semibold text-slate-500">{heading}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">{rows.map((lead) => (
            <tr key={lead.id} className="hover:bg-slate-50">
              <td className="px-4 py-3 text-xs font-semibold text-slate-800">{lead.name}</td>
              <td className="px-4 py-3 text-xs text-slate-600">{lead.status}</td>
              <td className="px-4 py-3 text-xs text-slate-500">{lead.source || '—'}</td>
              <td className="px-4 py-3 text-xs text-slate-500">{lead.area || '—'}</td>
              <td className="px-4 py-3 text-xs text-slate-500">{new Date(lead.created_at).toLocaleDateString()}</td>
              {onRemind && <td className="px-4 py-3"><button onClick={() => onRemind(lead)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50"><Bell className="h-3 w-3" />Remind</button></td>}
            </tr>
          ))}</tbody>
        </table>
      </div>
    )}
  </section>;
}

export function WorkspaceLeads() {
  const { user } = useAuth();
  const { leads, loading, reload, setLeads } = useLeads();
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<string>('All');
  const [showAdd, setShowAdd] = useState(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [deleteMsg, setDeleteMsg] = useState<{ text: string; success: boolean } | null>(null);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deletingSelected, setDeletingSelected] = useState(false);
  const [printLeadIds, setPrintLeadIds] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const openLead = async (lead: Lead) => {
    setSelectedLead(lead);
    const assignedToCurrentUser = lead.assigned_to === user?.id
      || (!!user?.agentId && lead.assigned_agent_id === user.agentId);
    if (user?.isOwner || !assignedToCurrentUser || lead.assigned_seen_at) return;

    const seenAt = new Date().toISOString();
    const { data, error } = await supabase
      .from('leads')
      .update({ assigned_seen_at: seenAt })
      .eq('id', lead.id)
      .is('assigned_seen_at', null)
      .select('id')
      .maybeSingle();
    if (error) {
      console.error('Failed to mark lead as seen', error);
      return;
    }
    if (data) {
      setLeads((current) => current.map((item) =>
        item.id === lead.id ? { ...item, assigned_seen_at: seenAt } : item,
      ));
    }
  };

  const filtered = useMemo(() => leads.filter((l) => {
    const matchesTab = activeTab === 'All' || l.status === activeTab;
    const matchesQuery = `${l.name} ${l.property_interest || ''} ${l.area || ''} ${l.phone || ''}`.toLowerCase().includes(query.toLowerCase());
    return matchesTab && matchesQuery;
  }), [leads, query, activeTab]);

  const handleExport = () => {
    exportToCSV('leads.csv', ['Name', 'Phone', 'Email', 'Interest', 'Area', 'Budget', 'Source', 'Status', 'Notes', 'Created'],
      filtered.map((l) => [l.name, l.phone, l.email, l.property_interest, l.area, l.budget, l.source, l.status, l.notes, l.created_at]));
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const rows = parseCSV(text);
    if (rows.length === 0) { setImportMsg('No valid rows found in CSV'); return; }
    const toInsert = rows.map((r) => ({
      name: r.name || r['full name'] || 'Unknown',
      phone: r.phone || r['phone number'] || null,
      email: r.email || null,
      property_interest: r.interest || r['property interest'] || r.property || null,
      area: r.area || r.location || null,
      budget: r.budget || null,
      source: r.source || 'Website',
      status: r.status || 'New',
      notes: r.notes || null,
      created_by: user!.id,
    }));
    const { error } = await supabase.from('leads').insert(toInsert);
    if (error) { setImportMsg('Import failed. Please check your CSV format.'); }
    else { setImportMsg(`Imported ${toInsert.length} leads successfully`); reload(); }
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleAdd = async (data: Record<string, string>) => {
    const { error } = await supabase.from('leads').insert({
      name: data.name,
      phone: data.phone || null,
      email: data.email || null,
      property_interest: data.interest || null,
      area: data.area || null,
      budget: data.budget || null,
      source: data.source || 'Website',
      status: 'New',
      notes: data.notes || null,
      created_by: user!.id,
    });
    if (!error) { reload(); setShowAdd(false); }
  };

  const updateStatus = async (id: string, status: string) => {
    await supabase.from('leads').update({ status, updated_at: new Date().toISOString() }).eq('id', id);
    reload();
  };

  const deleteLead = async (id: string): Promise<boolean> => {
    try {
      const { data, error } = await supabase.from('leads').delete().eq('id', id).select('id').maybeSingle();
      if (error) {
        setDeleteMsg({ text: `Could not delete lead: ${formatDatabaseError(error)}`, success: false });
        return false;
      }
      if (!data) {
        setDeleteMsg({ text: 'Lead was not deleted. Check your account permissions and try again.', success: false });
        return false;
      }
      setDeleteMsg({ text: 'Lead deleted successfully.', success: true });
      setSelectedIds((previous) => {
        const next = new Set(previous);
        next.delete(id);
        return next;
      });
      await reload();
      setSelectedLead(null);
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unexpected error';
      setDeleteMsg({ text: `Could not delete lead: ${message}`, success: false });
      return false;
    }
  };

  const deleteSelectedLeads = async () => {
    if (selectedIds.size === 0 || !confirm(`Delete ${selectedIds.size} selected lead(s)?`)) return;
    setDeletingSelected(true);
    const ids = [...selectedIds];
    try {
      const deletedIds = new Set<string>();
      let deletionError: { message: string; code?: string; details?: string | null; hint?: string | null } | null = null;
      for (let offset = 0; offset < ids.length; offset += 50) {
        const batch = ids.slice(offset, offset + 50);
        const { data, error } = await supabase.from('leads').delete().in('id', batch).select('id');
        if (error) {
          deletionError = error;
          break;
        }
        (data || []).forEach((lead) => deletedIds.add(lead.id));
      }

      setSelectedIds((previous) => new Set([...previous].filter((id) => !deletedIds.has(id))));
      if (selectedLead && deletedIds.has(selectedLead.id)) setSelectedLead(null);
      await reload();

      if (deletionError) {
        setDeleteMsg({
          text: `Deleted ${deletedIds.size} of ${ids.length} leads. Remaining leads could not be deleted: ${formatDatabaseError(deletionError)}`,
          success: false,
        });
      } else if (deletedIds.size === ids.length) {
        setDeleteMsg({ text: `${deletedIds.size} lead(s) deleted successfully.`, success: true });
      } else {
        setDeleteMsg({
          text: `Deleted ${deletedIds.size} of ${ids.length} leads. The remaining records may be blocked by database permissions.`,
          success: false,
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unexpected error';
      setDeleteMsg({ text: `Could not delete selected leads: ${message}`, success: false });
    } finally {
      setDeletingSelected(false);
    }
  };

  const saveLeadEdit = async (id: string, data: Partial<Lead>) => {
    await supabase.from('leads').update({ ...data, updated_at: new Date().toISOString() }).eq('id', id);
    reload();
    setSelectedLead(null);
  };

  if (loading) return <div className="p-8 text-center text-sm text-slate-400">Loading leads...</div>;

  return <div>
    <PageHeader title="Leads" description="Track every enquiry from first contact to closing." actions={<>
      <input ref={fileRef} type="file" className="hidden" onChange={handleImport} />
      <ActionButton onClick={() => downloadTemplate('leads-template.csv', ['Name', 'Phone', 'Email', 'Interest', 'Area', 'Budget', 'Source', 'Status', 'Notes'], ['Ahmed Khan', '03001234567', 'ahmed@example.com', '3 Bed Apartment', 'DHA Phase 6', '15 million', 'Website', 'New', 'Interested in corner unit'])}><FileSpreadsheet className="w-3.5 h-3.5" />Template</ActionButton>
      <ActionButton onClick={() => fileRef.current?.click()}><ArrowUpToLine className="w-3.5 h-3.5" />Bulk Upload</ActionButton>
      <ActionButton onClick={handleExport}><ArrowDownToLine className="w-3.5 h-3.5" />Export</ActionButton>
      <ActionButton onClick={() => setPrintLeadIds([...selectedIds])} disabled={selectedIds.size === 0}><Printer className="w-3.5 h-3.5" />Print Selected</ActionButton>
      {user?.isOwner && selectedIds.size > 0 && <button onClick={() => void deleteSelectedLeads()} disabled={deletingSelected} className="flex items-center gap-2 bg-red-500 text-white border border-red-500 rounded-xl px-3.5 py-2 text-xs font-semibold hover:bg-red-600 transition disabled:opacity-50"><Trash2 className="w-3.5 h-3.5" />{deletingSelected ? 'Deleting...' : `Delete Selected (${selectedIds.size})`}</button>}
      <ActionButton primary onClick={() => setShowAdd(true)}><Plus className="w-3.5 h-3.5" />Add Lead</ActionButton>
    </>} />
    {importMsg && <p role="status" className="mt-3 rounded-xl bg-slate-50 px-4 py-2.5 text-xs text-slate-700">{importMsg}</p>}
    {deleteMsg && <p role={deleteMsg.success ? 'status' : 'alert'} className={`mt-3 rounded-xl px-4 py-2.5 text-xs ${deleteMsg.success ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{deleteMsg.text}</p>}
    <div className="flex gap-2 mt-4 overflow-x-auto">{STATUS_TABS.map((tab) => (
      <button key={tab} onClick={() => setActiveTab(tab)} className={`rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap border transition ${activeTab === tab ? 'bg-[#10213f] text-white border-[#10213f]' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'}`}>{tab}</button>
    ))}</div>
    <div className="mt-4 bg-white border border-slate-100 rounded-2xl p-3">
      <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" /><input value={query} onChange={(e) => setQuery(e.target.value)} className="w-full border border-slate-200 rounded-xl py-2 pl-8 pr-2 text-xs outline-none focus:border-slate-400" placeholder="Search name, phone, area..." /></div>
    </div>
    <p className="text-xs text-slate-500 mt-5">{filtered.length} leads{selectedIds.size > 0 && <span className="text-slate-400"> · {selectedIds.size} selected</span>}</p>
    <div className="mt-3 overflow-x-auto rounded-2xl border border-slate-100 bg-white">
      <table className="w-full text-left">
        <thead className="bg-slate-50"><tr><th className="px-3 py-3"><input type="checkbox" checked={filtered.length > 0 && selectedIds.size === filtered.length} onChange={(e) => setSelectedIds(e.target.checked ? new Set(filtered.map((l) => l.id)) : new Set())} className="w-4 h-4 rounded border-slate-300 cursor-pointer accent-slate-700" /></th>{['NAME', 'INTEREST', 'AREA', 'BUDGET', 'STATUS', 'ACTIONS'].map((h) => <th key={h} className="px-3 py-3 text-[9px] font-semibold text-slate-500">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-100">{filtered.map((lead) => (
          <tr key={lead.id} className="hover:bg-slate-50">
            <td className="px-3 py-3"><input type="checkbox" checked={selectedIds.has(lead.id)} onChange={() => setSelectedIds((prev) => { const next = new Set(prev); if (next.has(lead.id)) next.delete(lead.id); else next.add(lead.id); return next; })} className="w-4 h-4 rounded border-slate-300 cursor-pointer accent-slate-700" /></td>
            <td className="px-3 py-3 text-xs font-semibold text-slate-800">{lead.name}<div className="text-[10px] text-slate-400 font-normal mt-0.5">{timeAgo(lead.created_at)} ago</div>{user?.isOwner && (lead.assigned_to || lead.assigned_agent_id) && <div className={`mt-1 text-[10px] font-medium ${lead.assigned_seen_at ? 'text-emerald-600' : 'text-amber-600'}`}>{lead.assigned_seen_at ? `Seen by assigned agent · ${new Date(lead.assigned_seen_at).toLocaleString()}` : 'Not seen by assigned agent yet'}</div>}</td>
            <td className="px-3 py-3 text-xs text-slate-600">{lead.property_interest || '—'}</td>
            <td className="px-3 py-3 text-xs text-slate-600">{lead.area || '—'}</td>
            <td className="px-3 py-3 text-xs text-slate-600 whitespace-nowrap">{lead.budget || '—'}</td>
            <td className="px-3 py-3"><select value={lead.status} onChange={(e) => updateStatus(lead.id, e.target.value)} className="text-[11px] font-semibold rounded-full border border-slate-200 px-2 py-1 bg-white">
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select></td>
            <td className="px-3 py-3"><div className="flex gap-1">
              <button onClick={() => { void openLead(lead); }} className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50" title="View details"><Eye className="w-3.5 h-3.5 text-slate-500" /></button>
              <a href={`tel:${lead.phone}`} className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50" title="Call"><Phone className="w-3.5 h-3.5 text-slate-500" /></a>
              <a href={waReminderLink(lead.phone, lead.name, lead.property_interest || 'property enquiry')} target="_blank" rel="noreferrer" className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50" title="WhatsApp Reminder"><MessageCircle className="w-3.5 h-3.5 text-emerald-600" /></a>
              {user?.isOwner && <button onClick={() => deleteLead(lead.id)} className="p-1.5 border border-red-200 rounded-lg hover:bg-red-50" title="Delete"><Trash2 className="w-3.5 h-3.5 text-red-500" /></button>}
            </div></td>
          </tr>
        ))}</tbody>
      </table>
      {filtered.length === 0 && <div className="p-8 text-center text-sm text-slate-400">No leads found. Add your first lead.</div>}
    </div>
    {showAdd && <LeadFormModal onClose={() => setShowAdd(false)} onSave={handleAdd} />}
    {selectedLead && <LeadDetailDrawer lead={selectedLead} onClose={() => setSelectedLead(null)} onSave={saveLeadEdit} onDelete={deleteLead} onStatusChange={updateStatus} />}
    {printLeadIds.length > 0 && (
      <LeadPrintInvoice
        leads={leads.filter((lead) => printLeadIds.includes(lead.id))}
        onClose={() => setPrintLeadIds([])}
      />
    )}
  </div>;
}

function LeadPrintInvoice({ leads, onClose }: { leads: Lead[]; onClose: () => void }) {
  const invoiceDate = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="lead-print-overlay fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4" onClick={onClose}>
      <div className="lead-print-document max-h-[92vh] w-full max-w-[820px] overflow-y-auto rounded-2xl bg-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <div className="lead-print-toolbar flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <p className="text-sm font-bold text-slate-900">Lead Print Preview</p>
            <p className="mt-0.5 text-[11px] text-slate-500">{leads.length} selected lead{leads.length === 1 ? '' : 's'}</p>
          </div>
          <div className="flex gap-2">
            <button onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600">Close</button>
            <button onClick={() => window.print()} className="rounded-lg bg-[#10213f] px-5 py-2 text-xs font-semibold text-white">Print</button>
          </div>
        </div>

        <div className="lead-print-pages p-8">
          {leads.map((lead, index) => (
            <section key={lead.id} className={`lead-print-page ${index > 0 ? 'mt-8 border-t-2 border-dashed border-slate-300 pt-8' : ''}`}>
              <div className="flex items-center justify-between border-b-2 border-[#10213f] pb-5">
                <div className="flex items-center gap-4">
                  <img src="/Isolated_4_Bricks_Marketing_logo.png" alt="4 Bricks Marketing" className="h-16 w-16 rounded-lg object-contain" />
                  <div>
                    <h2 className="text-xl font-bold text-[#10213f]">4 BRICKS MARKETING</h2>
                    <p className="mt-1 text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Property Requirement</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Print Date</p>
                  <p className="mt-1 text-sm font-bold text-slate-800">{invoiceDate}</p>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-x-8 gap-y-4">
                {[
                  ['Client Name', lead.name],
                  ['Phone', lead.phone || '—'],
                  ['Email', lead.email || '—'],
                  ['Lead Status', lead.status],
                  ['Property Interest', lead.property_interest || '—'],
                  ['Preferred Area', lead.area || '—'],
                  ['Budget', lead.budget || '—'],
                  ['Source', lead.source || '—'],
                ].map(([label, value]) => (
                  <div key={label} className="border-b border-slate-200 pb-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
                    <p className="mt-1.5 text-sm font-semibold text-slate-800">{value}</p>
                  </div>
                ))}
              </div>

              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Notes / Requirement Details</p>
                <p className="mt-2 min-h-[44px] text-sm leading-6 text-slate-700 whitespace-pre-wrap">{lead.notes || 'No additional notes.'}</p>
              </div>

              <div className="mt-8 flex items-end justify-between border-t border-slate-200 pt-5">
                <p className="text-[11px] text-slate-400">Lead ID: {lead.id.slice(0, 8).toUpperCase()}</p>
                <div className="w-44 text-center">
                  <div className="h-px bg-slate-400" />
                  <p className="mt-1 text-[10px] text-slate-500">Authorized Signature</p>
                </div>
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

function LeadFormModal({ onClose, onSave }: { onClose: () => void; onSave: (data: Record<string, string>) => void }) {
  const [form, setForm] = useState({ name: '', phone: '', email: '', interest: '', area: '', budget: '', source: 'Website', notes: '' });
  return <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
    <div className="bg-white rounded-2xl max-w-lg w-full" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100"><h2 className="text-lg font-bold text-slate-900">Add New Lead</h2><button onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button></div>
      <form className="p-6 space-y-4" onSubmit={(e) => { e.preventDefault(); if (form.name) onSave(form); }}>
        <div className="grid grid-cols-2 gap-4">
          <input required placeholder="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
          <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
        </div>
        <input type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
        <div className="grid grid-cols-2 gap-4">
          <input placeholder="Interest (property type)" value={form.interest} onChange={(e) => setForm({ ...form, interest: e.target.value })} className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
          <input placeholder="Area (e.g. DHA)" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <input placeholder="Budget" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
          <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm">
            <option>Website</option><option>WhatsApp</option><option>Referral</option><option>Walk-in</option><option>Social Media</option><option>Phone Call</option>
          </select>
        </div>
        <textarea placeholder="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
        <button type="submit" className="w-full bg-slate-800 hover:bg-slate-900 text-white font-semibold py-3 rounded-xl">Add Lead</button>
      </form>
    </div>
  </div>;
}

function LeadDetailDrawer({ lead, onClose, onSave, onDelete, onStatusChange }: {
  lead: Lead;
  onClose: () => void;
  onSave: (id: string, data: Partial<Lead>) => void;
  onDelete: (id: string) => Promise<boolean>;
  onStatusChange: (id: string, status: string) => void;
}) {
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    name: lead.name, phone: lead.phone || '', email: lead.email || '',
    property_interest: lead.property_interest || '', area: lead.area || '',
    budget: lead.budget || '', notes: lead.notes || '',
  });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  return <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={onClose}>
    <div className="bg-white w-full max-w-md h-full overflow-y-auto" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
        <h2 className="text-lg font-bold text-slate-900">Lead Details</h2>
        <button onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button>
      </div>
      <div className="p-6 space-y-5">
        {!editing ? (
          <>
            <div className="flex items-center gap-3">
              <span className="w-12 h-12 rounded-full bg-amber-500 text-white flex items-center justify-center text-sm font-bold">{initialsOf(lead.name)}</span>
              <div><h3 className="text-base font-semibold text-slate-900">{lead.name}</h3><p className="text-xs text-slate-500">{lead.source || 'Unknown source'}</p></div>
            </div>
            <div className="flex gap-2">
              {lead.phone && <a href={`tel:${lead.phone}`} className="flex-1 flex items-center justify-center gap-1.5 border border-slate-200 rounded-xl py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"><Phone className="w-3.5 h-3.5" />Call</a>}
              {lead.phone && <a href={waReminderLink(lead.phone, lead.name, lead.property_interest || 'property enquiry')} target="_blank" rel="noreferrer" className="flex-1 flex items-center justify-center gap-1.5 border border-emerald-200 text-emerald-600 rounded-xl py-2.5 text-xs font-semibold hover:bg-emerald-50"><MessageCircle className="w-3.5 h-3.5" />Reminder</a>}
            </div>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div><p className="text-[10px] uppercase text-slate-400">Phone</p><p className="mt-1 text-slate-700">{lead.phone || '—'}</p></div>
                <div><p className="text-[10px] uppercase text-slate-400">Email</p><p className="mt-1 text-slate-700">{lead.email || '—'}</p></div>
                <div><p className="text-[10px] uppercase text-slate-400">Interest</p><p className="mt-1 text-slate-700">{lead.property_interest || '—'}</p></div>
                <div><p className="text-[10px] uppercase text-slate-400">Area</p><p className="mt-1 text-slate-700">{lead.area || '—'}</p></div>
                <div><p className="text-[10px] uppercase text-slate-400">Budget</p><p className="mt-1 text-slate-700">{lead.budget || '—'}</p></div>
                <div><p className="text-[10px] uppercase text-slate-400">Status</p><p className="mt-1 text-slate-700">{lead.status}</p></div>
              </div>
              <div><p className="text-[10px] uppercase text-slate-400">Notes</p><p className="mt-1 text-xs text-slate-600">{lead.notes || 'No notes'}</p></div>
            </div>
            <div>
              <p className="text-[10px] uppercase text-slate-400 mb-1.5">Change Status</p>
              <div className="flex flex-wrap gap-1.5">{STATUSES.map((s) => (
                <button key={s} onClick={() => onStatusChange(lead.id, s)} className={`text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border transition ${lead.status === s ? 'bg-[#10213f] text-white border-[#10213f]' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'}`}>{s}</button>
              ))}</div>
            </div>
            <div className="flex gap-2 pt-2 border-t border-slate-100">
              <button onClick={() => setEditing(true)} className="flex-1 flex items-center justify-center gap-1.5 border border-slate-200 rounded-xl py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"><Pencil className="w-3.5 h-3.5" />Edit</button>
              {user?.isOwner && <button onClick={() => setConfirmDelete(true)} className="flex items-center justify-center gap-1.5 border border-red-200 text-red-500 rounded-xl px-4 py-2.5 text-xs font-semibold hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" />Delete</button>}
            </div>
          </>
        ) : (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSave(lead.id, form); }}>
            <div className="grid grid-cols-2 gap-3">
              <input placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
              <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
            </div>
            <input placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <input placeholder="Interest" value={form.property_interest} onChange={(e) => setForm({ ...form, property_interest: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
              <input placeholder="Area" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
            </div>
            <input placeholder="Budget" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
            <textarea placeholder="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={3} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
            <div className="flex gap-2">
              <button type="submit" className="flex-1 bg-slate-800 text-white font-semibold py-2.5 rounded-xl text-sm">Save Changes</button>
              <button type="button" onClick={() => setEditing(false)} className="border border-slate-200 text-slate-600 font-semibold py-2.5 px-4 rounded-xl text-sm">Cancel</button>
            </div>
          </form>
        )}
        {confirmDelete && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4">
            <p className="text-sm font-semibold text-red-700">Delete this lead?</p>
            <p className="text-xs text-red-600 mt-1">This action cannot be undone.</p>
            <div className="flex gap-2 mt-3">
              <button disabled={deleting} onClick={async () => { setDeleting(true); const deleted = await onDelete(lead.id); if (!deleted) setDeleting(false); }} className="bg-red-500 text-white font-semibold py-2 px-4 rounded-xl text-xs disabled:opacity-50">{deleting ? 'Deleting...' : 'Yes, delete'}</button>
              <button disabled={deleting} onClick={() => setConfirmDelete(false)} className="border border-slate-200 text-slate-600 font-semibold py-2 px-4 rounded-xl text-xs disabled:opacity-50">Cancel</button>
            </div>
          </div>
        )}
      </div>
    </div>
  </div>;
}

export function FollowUpsPage() {
  const { leads, loading, reload } = useLeads();
  const followUps = leads.filter((l) => l.status === 'Contacted' || l.status === 'Negotiating');
  if (loading) return <div className="p-8 text-center text-sm text-slate-400">Loading...</div>;

  const markClosed = async (id: string) => {
    await supabase.from('leads').update({ status: 'Closed', updated_at: new Date().toISOString() }).eq('id', id);
    reload();
  };
  const markLost = async (id: string) => {
    await supabase.from('leads').update({ status: 'Lost', updated_at: new Date().toISOString() }).eq('id', id);
    reload();
  };
  const scheduleVisit = async (id: string) => {
    await supabase.from('leads').update({ status: 'Visit Scheduled', updated_at: new Date().toISOString() }).eq('id', id);
    reload();
  };

  return <div>
    <PageHeader title="Follow-ups" description="The difference between a closed file and a dead lead is usually a call you promised to make." actions={<ActionButton onClick={printPage}><Printer className="w-3.5 h-3.5" />Print</ActionButton>} />
    {followUps.length === 0 ? <div className="mt-5 bg-white rounded-2xl border border-slate-100 p-8 text-center text-sm text-slate-400">No follow-ups pending. All caught up!</div> :
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 mt-4">{followUps.map((lead) => (
      <div key={lead.id} className="bg-white border border-slate-100 rounded-2xl p-4">
        <div className="flex justify-between"><div><h3 className="text-sm font-semibold text-slate-900">{lead.name}</h3><p className="text-xs text-slate-500 mt-1">{lead.phone || 'No phone'}</p></div><Badge tone="orange">{lead.status}</Badge></div>
        <div className="grid grid-cols-2 mt-3 text-xs"><div><p className="uppercase text-[9px] text-slate-400">Interest</p><p className="mt-1 text-slate-700">{lead.property_interest || '—'}<br /><span className="text-slate-500">{lead.area || ''}</span></p></div><div><p className="uppercase text-[9px] text-slate-400">Budget</p><p className="mt-1 text-slate-700">{lead.budget || '—'}</p></div></div>
        <p className="text-xs text-slate-500 mt-3">{lead.notes || 'No notes'}</p>
        <div className="flex flex-wrap gap-2 mt-3">
          {lead.phone && <a href={`tel:${lead.phone}`} className="border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 flex items-center gap-1.5 hover:bg-slate-50"><Phone className="w-3.5 h-3.5" />Call</a>}
          {lead.phone && <a href={waReminderLink(lead.phone, lead.name, 'follow-up on your property interest')} target="_blank" rel="noreferrer" className="border border-emerald-200 text-emerald-600 rounded-xl px-3 py-2 text-xs font-semibold flex items-center gap-1.5 hover:bg-emerald-50"><MessageCircle className="w-3.5 h-3.5" />WhatsApp Reminder</a>}
          <button onClick={() => scheduleVisit(lead.id)} className="border border-blue-200 text-blue-600 rounded-xl px-3 py-2 text-xs font-semibold flex items-center gap-1.5 hover:bg-blue-50"><CalendarPlus className="w-3.5 h-3.5" />Schedule Visit</button>
          <button onClick={() => markClosed(lead.id)} className="border border-emerald-200 text-emerald-600 rounded-xl px-3 py-2 text-xs font-semibold flex items-center gap-1.5 hover:bg-emerald-50"><CheckCircle2 className="w-3.5 h-3.5" />Mark Won</button>
          <button onClick={() => markLost(lead.id)} className="border border-red-200 text-red-500 rounded-xl px-3 py-2 text-xs font-semibold flex items-center gap-1.5 hover:bg-red-50"><X className="w-3.5 h-3.5" />Mark Lost</button>
        </div>
      </div>
    ))}</div>}
  </div>;
}

export function PipelinePage() {
  const { leads, loading, reload } = useLeads();
  const stages = ['New', 'Contacted', 'Visit Scheduled', 'Negotiating', 'Closed'];
  if (loading) return <div className="p-8 text-center text-sm text-slate-400">Loading pipeline...</div>;
  const moveLead = async (id: string, direction: number) => {
    const lead = leads.find((l) => l.id === id);
    if (!lead) return;
    const currentIdx = stages.indexOf(lead.status);
    if (currentIdx < 0) return;
    const newIdx = Math.max(0, Math.min(stages.length - 1, currentIdx + direction));
    await supabase.from('leads').update({ status: stages[newIdx], updated_at: new Date().toISOString() }).eq('id', id);
    reload();
  };
  return <div>
    <PageHeader title="Pipeline" description="Move every lead forward with a clear sales pipeline." />
    <div className="flex gap-3 overflow-x-auto mt-5 pb-3">{stages.map((stage) => {
      const cards = leads.filter((l) => l.status === stage);
      return <div key={stage} className="min-w-[260px] flex-1"><div className="bg-white border-t-4 border-slate-200 rounded-2xl p-3">
        <div className="flex justify-between items-center mb-3"><h3 className="text-sm font-semibold text-slate-900">{stage}</h3><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] text-slate-500">{cards.length}</span></div>
        <div className="space-y-2">{cards.map((card) => (
          <div key={card.id} className="rounded-xl border border-slate-100 p-3">
            <p className="text-xs font-semibold text-slate-800">{card.name}</p>
            <p className="text-[11px] text-slate-500 mt-1">{card.property_interest || '—'} · {card.area || '—'}</p>
            <p className="text-[10px] font-semibold text-slate-500 mt-1">{card.budget || ''}</p>
            <div className="flex gap-1 mt-2">
              <button onClick={() => moveLead(card.id, -1)} disabled={stages.indexOf(card.status) === 0} className="text-[10px] px-2 py-1 rounded border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed">←</button>
              <button onClick={() => moveLead(card.id, 1)} disabled={stages.indexOf(card.status) === stages.length - 1} className="text-[10px] px-2 py-1 rounded border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed">→</button>
            </div>
          </div>
        ))}</div>
      </div></div>;
    })}</div>
  </div>;
}

export function SiteVisitsPage() {
  const { leads, loading, reload } = useLeads();
  const visits = leads.filter((l) => l.status === 'Visit Scheduled');
  if (loading) return <div className="p-8 text-center text-sm text-slate-400">Loading...</div>;

  const completeVisit = async (id: string) => {
    await supabase.from('leads').update({ status: 'Negotiating', updated_at: new Date().toISOString() }).eq('id', id);
    reload();
  };
  const cancelVisit = async (id: string) => {
    await supabase.from('leads').update({ status: 'Contacted', updated_at: new Date().toISOString() }).eq('id', id);
    reload();
  };

  return <div>
    <PageHeader title="Site Visits" description="Keep every viewing organized and visible to the team." actions={<ActionButton onClick={printPage}><Printer className="w-3.5 h-3.5" />Print</ActionButton>} />
    <div className="mt-4 bg-white rounded-2xl border border-slate-100 overflow-hidden">
      <table className="w-full text-left">
        <thead className="bg-slate-50"><tr>{['LEAD', 'INTEREST', 'AREA', 'BUDGET', 'ACTIONS'].map((h) => <th key={h} className="px-4 py-3 text-[9px] font-semibold text-slate-500">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-100">{visits.map((v) => (
          <tr key={v.id}>
            <td className="px-4 py-3 text-xs font-semibold text-slate-800">{v.name}<div className="text-[10px] text-slate-400 font-normal mt-0.5">{v.phone || 'No phone'}</div></td>
            <td className="px-4 py-3 text-xs text-slate-600">{v.property_interest || '—'}</td>
            <td className="px-4 py-3 text-xs text-slate-600">{v.area || '—'}</td>
            <td className="px-4 py-3 text-xs text-slate-600">{v.budget || '—'}</td>
            <td className="px-4 py-3"><div className="flex gap-1.5">
              {v.phone && <a href={`tel:${v.phone}`} className="text-[10px] font-semibold text-slate-700 border border-slate-200 rounded-lg px-2.5 py-1.5 hover:bg-slate-50">Call</a>}
              {v.phone && <a href={waReminderLink(v.phone, v.name, 'upcoming site visit')} target="_blank" rel="noreferrer" className="text-[10px] font-semibold text-emerald-600 border border-emerald-200 rounded-lg px-2.5 py-1.5 hover:bg-emerald-50">WhatsApp</a>}
              <button onClick={() => completeVisit(v.id)} className="text-[10px] font-semibold text-emerald-600 border border-emerald-200 rounded-lg px-2.5 py-1.5 hover:bg-emerald-50">Visit Done</button>
              <button onClick={() => cancelVisit(v.id)} className="text-[10px] font-semibold text-red-500 border border-red-200 rounded-lg px-2.5 py-1.5 hover:bg-red-50">Cancel</button>
            </div></td>
          </tr>
        ))}</tbody>
      </table>
      {visits.length === 0 && <div className="p-8 text-center text-sm text-slate-400">No site visits scheduled. Move leads to "Visit Scheduled" status from the Pipeline or Follow-ups page.</div>}
    </div>
  </div>;
}

export function MessagesPage({ onNavigate }: WorkspacePageProps) {
  const { user } = useAuth();
  const { messages, loading, reload } = useMessages();
  const { profiles, loading: profilesLoading } = useProfiles();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);
  const [conversationClosed, setConversationClosed] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const staffProfiles = useMemo(() => profiles.filter((profile) => profile.role !== 'owner'), [profiles]);
  const selectedStaff = staffProfiles.find((profile) => profile.id === selectedStaffId) || null;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!user?.isOwner || staffProfiles.length === 0 || conversationClosed) return;
    if (!staffProfiles.some((profile) => profile.id === selectedStaffId)) {
      setSelectedStaffId(staffProfiles[0].id);
    }
  }, [user?.isOwner, selectedStaffId, staffProfiles, conversationClosed]);

  const conversationMessages = useMemo(() => {
    if (!user) return [];
    if (!user.isOwner) {
      return messages.filter((message) => message.sender_id === user.id || message.recipient_id === user.id);
    }
    if (!selectedStaffId) return [];
    return messages.filter((message) =>
      (message.sender_id === selectedStaffId && (message.recipient_id === user.id || message.recipient_id === null))
      || (message.sender_id === user.id && message.recipient_id === selectedStaffId),
    );
  }, [messages, selectedStaffId, user]);

  const handleSend = async () => {
    if (!text.trim() || !user) return;
    if (user.isOwner && !selectedStaffId) {
      setSendError('Select a staff member before sending a message.');
      return;
    }
    setSending(true);
    setSendError(null);
    const { error } = await supabase.from('messages').insert({
      sender_id: user.id,
      recipient_id: user.isOwner ? selectedStaffId : null,
      text: text.trim(),
    });
    setSending(false);
    if (error) {
      console.error('Failed to send private message', error);
      setSendError('Could not send message. Please try again.');
      return;
    }
    setText('');
    await reload();
  };

  return <div>
    <PageHeader title="Messages" description={user?.isOwner ? 'Private conversations with each staff member.' : 'Private conversation with your CEO.'} />
    <div className="mt-5 flex min-h-[420px] flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white lg:flex-row" style={{ height: 'calc(100vh - 200px)' }}>
      {user?.isOwner && <aside className="max-h-40 shrink-0 overflow-y-auto border-b border-slate-100 lg:max-h-none lg:w-64 lg:border-b-0 lg:border-r">
        <div className="border-b border-slate-100 px-4 py-3">
          <h2 className="text-xs font-semibold text-slate-700">Staff conversations</h2>
        </div>
        {profilesLoading && <p className="p-4 text-xs text-slate-400">Loading staff...</p>}
        {!profilesLoading && staffProfiles.length === 0 && <p className="p-4 text-xs text-slate-400">No staff accounts found.</p>}
        {staffProfiles.map((profile) => {
          const name = profile.full_name || profile.email;
          const active = selectedStaffId === profile.id;
          return <button key={profile.id} onClick={() => { setSelectedStaffId(profile.id); setConversationClosed(false); setText(''); setSendError(null); }} className={`flex w-full items-center gap-3 px-4 py-3 text-left transition ${active ? 'bg-slate-100' : 'hover:bg-slate-50'}`}>
            {profile.avatar_url ? <img src={profile.avatar_url} alt="" className="h-9 w-9 rounded-full object-cover" /> : <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700">{initialsOf(name)}</span>}
            <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-800">{name}</span>
            {!profile.is_active && <span className="text-[10px] text-slate-400">Inactive</span>}
          </button>;
        })}
      </aside>}
      <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2.5 border-b border-slate-100 px-5 py-3.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#10213f] text-white"><MessageSquare className="h-4 w-4" /></span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-slate-900">{user?.isOwner ? selectedStaff?.full_name || selectedStaff?.email || 'Select a staff member' : 'CEO / Owner'}</h2>
            <p className="text-[11px] text-slate-500">Only you and this staff member can see this conversation.</p>
          </div>
          {user?.isOwner && selectedStaff && <button type="button" onClick={() => { setSelectedStaffId(null); setConversationClosed(true); setText(''); setSendError(null); }} aria-label="Close chat" title="Close chat" className="ml-auto rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><X className="h-4 w-4" /></button>}
        </div>
        <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-slate-50/60 p-5">
        {loading && <p className="text-center text-xs text-slate-400">Loading messages...</p>}
        {!loading && user?.isOwner && !selectedStaff && <div className="flex h-full items-center justify-center text-sm text-slate-400">Select a staff member to view their messages.</div>}
        {!loading && (!user?.isOwner || selectedStaff) && conversationMessages.length === 0 && <div className="flex h-full flex-col items-center justify-center gap-2"><MessageCircle className="h-10 w-10 text-slate-300" /><p className="text-sm text-slate-400">No messages in this conversation yet.</p></div>}
        {conversationMessages.map((msg) => {
          const isOwn = msg.sender_id === user?.id;
          const senderName = msg.sender?.full_name || (isOwn ? user?.name : user?.isOwner ? selectedStaff?.full_name : 'CEO') || 'Unknown';
          const isLeadReminder = msg.text.startsWith('[LEAD REMINDER] ');
          const [reminderLeadName, ...reminderBody] = isLeadReminder
            ? msg.text.slice('[LEAD REMINDER] '.length).split('\n')
            : [];
          return <div key={msg.id} className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-xs ${isOwn ? 'bg-[#10213f] text-white' : 'bg-white border border-slate-200 text-slate-700'}`}>
              {!isOwn && <p className="mb-1 text-[10px] font-semibold text-slate-500">{senderName}</p>}
              {isLeadReminder ? (
                <>
                  <p className={`font-semibold ${isOwn ? 'text-amber-200' : 'text-amber-700'}`}>Lead update reminder: {reminderLeadName}</p>
                  <p className="mt-1 whitespace-pre-wrap leading-relaxed">{reminderBody.join('\n')}</p>
                  {!isOwn && <button onClick={() => onNavigate('leads')} className="mt-2 rounded-lg bg-white/15 px-2.5 py-1.5 text-[10px] font-semibold hover:bg-white/25">Open Leads</button>}
                </>
              ) : <p className="leading-relaxed">{msg.text}</p>}
              <p className={`text-[9px] mt-1 ${isOwn ? 'text-white/50' : 'text-slate-400'}`}>{formatTime12Hour(msg.created_at)}</p>
            </div>
          </div>;
        })}
        </div>
        <div className="flex gap-2 border-t border-slate-100 bg-white p-4">
          <div className="min-w-0 flex-1">
            {sendError && <p role="alert" className="mb-2 text-xs text-red-600">{sendError}</p>}
            <input value={text} onChange={(event) => setText(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !sending) void handleSend(); }} disabled={user?.isOwner && !selectedStaff} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs outline-none focus:border-slate-400 disabled:bg-slate-50" placeholder={user?.isOwner && !selectedStaff ? 'Select a staff member first...' : 'Write a message...'} />
          </div>
          <button onClick={() => { void handleSend(); }} disabled={!text.trim() || sending || (user?.isOwner === true && !selectedStaff)} className="flex items-center gap-2 rounded-xl bg-[#10213f] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#0a1a33] disabled:opacity-50"><Send className="h-4 w-4" />Send</button>
        </div>
      </section>
    </div>
  </div>;
}

export function TeamPage({ isOwner }: { isOwner: boolean }) {
  const { profiles, loading, reload } = useProfiles();
  const { leads, reload: reloadLeads } = useLeads();
  const [showCreate, setShowCreate] = useState(false);
  const [assignTarget, setAssignTarget] = useState<Profile | null>(null);
  const [showAddLead, setShowAddLead] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const toggleActive = async (profile: Profile) => {
    const { error } = await supabase.from('profiles').update({ is_active: !profile.is_active }).eq('id', profile.id);
    if (error) { setStatusMsg('Failed to update status'); return; }
    setStatusMsg(`${profile.full_name} ${profile.is_active ? 'deactivated' : 'activated'} successfully`);
    reload();
    setTimeout(() => setStatusMsg(null), 3000);
  };

  const deleteStaff = async (profile: Profile) => {
    if (!confirm(`Delete ${profile.full_name}? This permanently removes their account.`)) return;
    const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-users`;
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ action: 'delete', userId: profile.id }),
    });
    if (!res.ok) { setStatusMsg('Failed to delete account'); return; }
    setStatusMsg(`${profile.full_name}'s account deleted`);
    reload();
    setTimeout(() => setStatusMsg(null), 3000);
  };

  if (!isOwner) {
    return <div><PageHeader title="My Workspace" description="Your personal leads and performance summary." />
      <div className="mt-5 max-w-xl bg-white rounded-2xl border border-slate-100 p-6">
        <p className="text-xs text-slate-500 rounded-xl bg-slate-50 p-3">Team member details are private. Only the CEO can view the complete team.</p>
      </div>
    </div>;
  }

  const staffProfiles = profiles.filter((p) => p.role !== 'owner');

  return <div>
    <PageHeader title="Team" description="Create staff accounts, assign leads, and manage your team." actions={
      <ActionButton primary onClick={() => setShowCreate(true)}><Plus className="w-3.5 h-3.5" />Create Staff Account</ActionButton>
    } />
    {statusMsg && <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5 text-xs text-slate-700">{statusMsg}</div>}
    {loading ? <div className="p-8 text-center text-sm text-slate-400">Loading team...</div> : (
      <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {staffProfiles.map((profile) => {
          const profileLeads = leads.filter((l) => l.assigned_to === profile.id || l.assigned_agent_id === profile.id || l.created_by === profile.id);
          return <div key={profile.id} className="bg-white rounded-2xl border border-slate-100 p-5">
            <div className="flex items-center gap-3">
              {profile.avatar_url ? <img src={profile.avatar_url} alt={profile.full_name || ''} className="w-12 h-12 rounded-full object-cover" /> : <span className="w-12 h-12 rounded-full bg-amber-500 text-white inline-flex items-center justify-center text-sm font-bold">{initialsOf(profile.full_name || profile.email)}</span>}
              <div className="flex-1 min-w-0">
                <button onClick={() => { setAssignTarget(profile); setShowAddLead(true); }} className="text-sm font-semibold text-slate-900 hover:text-[#10213f] hover:underline text-left truncate block">{profile.full_name || 'Unknown'}</button>
                <p className="text-xs text-slate-400 truncate">{profile.email}</p>
              </div>
            </div>
            <div className="flex items-center justify-between mt-4">
              <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${profile.is_active ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'}`}>{profile.is_active ? 'Active' : 'Deactivated'}</span>
              <span className="text-xs text-slate-500">{profileLeads.length} leads</span>
            </div>
            <div className="flex gap-1.5 mt-3 pt-3 border-t border-slate-100">
              <button onClick={() => { setAssignTarget(profile); setShowAddLead(true); }} className="flex-1 flex items-center justify-center gap-1 border border-slate-200 rounded-lg py-1.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50"><Plus className="w-3 h-3" />Assign Lead</button>
              <button onClick={() => toggleActive(profile)} className={`flex items-center justify-center gap-1 border rounded-lg px-2.5 py-1.5 text-[10px] font-semibold ${profile.is_active ? 'border-red-200 text-red-500 hover:bg-red-50' : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50'}`}>{profile.is_active ? 'Deactivate' : 'Activate'}</button>
              <button onClick={() => deleteStaff(profile)} className="flex items-center justify-center border border-red-200 rounded-lg px-2.5 py-1.5 text-[10px] font-semibold text-red-500 hover:bg-red-50"><Trash2 className="w-3 h-3" /></button>
            </div>
          </div>;
        })}
        {staffProfiles.length === 0 && <div className="col-span-full bg-white rounded-2xl border border-slate-100 p-8 text-center text-sm text-slate-400">No staff accounts yet. Create one to get started.</div>}
      </div>
    )}
    {showCreate && <CreateStaffModal onClose={() => setShowCreate(false)} onCreated={() => { setShowCreate(false); reload(); setStatusMsg('Staff account created successfully'); setTimeout(() => setStatusMsg(null), 3000); }} />}
    {showAddLead && assignTarget && <AssignLeadModal profile={assignTarget} onClose={() => { setShowAddLead(false); setAssignTarget(null); }} onSaved={() => { setShowAddLead(false); setAssignTarget(null); reloadLeads(); setStatusMsg(`Lead assigned to ${assignTarget.full_name}`); setTimeout(() => setStatusMsg(null), 3000); }} />}
  </div>;
}

function CreateStaffModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'agent' });
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const handleCreate = async () => {
    if (!form.name || !form.email || !form.password) { setError('All fields are required'); return; }
    if (form.password.length < 6) { setError('Password must be at least 6 characters'); return; }
    setCreating(true);
    setError(null);
    const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-users`;
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ action: 'create', email: form.email, password: form.password, fullName: form.name, role: form.role }),
    });
    setCreating(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error || 'Failed to create account. This email may already be in use.');
      return;
    }
    onCreated();
  };

  return <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
    <div className="bg-white rounded-2xl max-w-md w-full" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100"><h2 className="text-lg font-bold text-slate-900">Create Staff Account</h2><button onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button></div>
      <div className="p-6 space-y-4">
        {error && <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-600">{error}</div>}
        <label className="text-xs font-semibold text-slate-600 block">Full name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-normal text-slate-700 outline-none focus:border-slate-400" placeholder="Ahmed Khan" /></label>
        <label className="text-xs font-semibold text-slate-600 block">Email<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-normal text-slate-700 outline-none focus:border-slate-400" placeholder="ahmed@4bricks.com" /></label>
        <label className="text-xs font-semibold text-slate-600 block">Password<input type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-normal text-slate-700 outline-none focus:border-slate-400" placeholder="Choose a password to share with staff" /></label>
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-[11px] text-amber-700">Share this email and password with the staff member. They can log in immediately.</div>
        <button onClick={handleCreate} disabled={creating} className="w-full bg-[#10213f] text-white font-semibold py-3 rounded-xl disabled:opacity-50">{creating ? 'Creating...' : 'Create Account'}</button>
      </div>
    </div>
  </div>;
}

function AssignLeadModal({ profile, onClose, onSaved }: { profile: Profile; onClose: () => void; onSaved: () => void }) {
  const { user } = useAuth();
  const { leads } = useLeads();
  const [mode, setMode] = useState<'existing' | 'new'>('new');
  const [selectedLeadId, setSelectedLeadId] = useState('');
  const [form, setForm] = useState({ name: '', phone: '', interest: '', area: '', budget: '', source: 'Website', notes: '' });
  const [saving, setSaving] = useState(false);

  const unassignedLeads = leads.filter((l) => !l.assigned_agent_id);

  const handleSave = async () => {
    setSaving(true);
    if (mode === 'existing' && selectedLeadId) {
      await supabase.from('leads').update({ assigned_to: null, assigned_agent_id: profile.id, assigned_seen_at: null, updated_at: new Date().toISOString() }).eq('id', selectedLeadId);
    } else if (mode === 'new' && form.name) {
      await supabase.from('leads').insert({
        name: form.name,
        phone: form.phone || null,
        email: null,
        property_interest: form.interest || null,
        area: form.area || null,
        budget: form.budget || null,
        source: form.source || 'Website',
        status: 'New',
        notes: form.notes || null,
        assigned_agent_id: profile.id,
        created_by: user!.id,
      });
    }
    setSaving(false);
    onSaved();
  };

  return <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
    <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100"><h2 className="text-lg font-bold text-slate-900">Assign Lead to {profile.full_name}</h2><button onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button></div>
      <div className="p-6 space-y-4">
        <div className="flex gap-2">
          <button onClick={() => setMode('new')} className={`flex-1 rounded-xl py-2.5 text-xs font-semibold border transition ${mode === 'new' ? 'bg-[#10213f] text-white border-[#10213f]' : 'bg-white text-slate-600 border-slate-200'}`}>Add New Lead</button>
          <button onClick={() => setMode('existing')} className={`flex-1 rounded-xl py-2.5 text-xs font-semibold border transition ${mode === 'existing' ? 'bg-[#10213f] text-white border-[#10213f]' : 'bg-white text-slate-600 border-slate-200'}`}>Assign Existing</button>
        </div>
        {mode === 'new' ? (
          <div className="space-y-3">
            <input required placeholder="Lead name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
            <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <input placeholder="Interest" value={form.interest} onChange={(e) => setForm({ ...form, interest: e.target.value })} className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
              <input placeholder="Area" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
            </div>
            <input placeholder="Budget" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
          </div>
        ) : (
          <div>
            {unassignedLeads.length === 0 ? <p className="text-xs text-slate-400 p-4 text-center">No unassigned leads available.</p> : (
              <select value={selectedLeadId} onChange={(e) => setSelectedLeadId(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm">
                <option value="">Select a lead...</option>
                {unassignedLeads.map((l) => <option key={l.id} value={l.id}>{l.name} — {l.phone || l.area || 'No details'}</option>)}
              </select>
            )}
          </div>
        )}
        <button onClick={handleSave} disabled={saving || (mode === 'new' && !form.name) || (mode === 'existing' && !selectedLeadId)} className="w-full bg-[#10213f] text-white font-semibold py-3 rounded-xl disabled:opacity-50">{saving ? 'Saving...' : 'Assign Lead'}</button>
      </div>
    </div>
  </div>;
}

export function ReportsPage() {
  const { leads } = useLeads();
  const { properties } = useProperties();
  const closed = leads.filter((l) => l.status === 'Closed').length;
  const conversionRate = leads.length > 0 ? ((closed / leads.length) * 100).toFixed(1) : '0';
  const sourceMap: Record<string, number> = {};
  leads.forEach((l) => { if (l.source) sourceMap[l.source] = (sourceMap[l.source] || 0) + 1; });
  const total = Object.values(sourceMap).reduce((a, b) => a + b, 0) || 1;

  const handleExport = () => {
    exportToCSV('report.csv', ['Metric', 'Value'],
      [['Total Leads', String(leads.length)], ['Closed', String(closed)], ['Conversion Rate', `${conversionRate}%`], ['Properties', String(properties.length)],
        ...Object.entries(sourceMap).map(([name, count]) => [`Source: ${name}`, String(count)])]);
  };

  return <div>
    <PageHeader title="Reports" description="Understand growth, response times, and team performance." actions={
      <ActionButton onClick={handleExport}><ArrowDownToLine className="w-3.5 h-3.5" />Export Report</ActionButton>
    } />
    <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div className="bg-white rounded-2xl border border-slate-100 p-5"><p className="text-xs text-slate-500">Total Leads</p><p className="text-2xl font-semibold text-slate-900 mt-2">{leads.length}</p></div>
      <div className="bg-white rounded-2xl border border-slate-100 p-5"><p className="text-xs text-slate-500">Conversion Rate</p><p className="text-2xl font-semibold text-slate-900 mt-2">{conversionRate}%</p></div>
      <div className="bg-white rounded-2xl border border-slate-100 p-5"><p className="text-xs text-slate-500">Properties</p><p className="text-2xl font-semibold text-slate-900 mt-2">{properties.length}</p></div>
    </div>
    {Object.keys(sourceMap).length > 0 && (
      <div className="mt-4 bg-white rounded-2xl border border-slate-100 p-5">
        <h2 className="text-sm font-semibold text-slate-900">Lead Sources</h2>
        <div className="mt-5 space-y-4">{Object.entries(sourceMap).map(([name, count]) => (
          <div key={name}><div className="flex justify-between text-xs mb-1"><span className="text-slate-600">{name}</span><span className="font-semibold text-slate-800">{Math.round((count / total) * 100)}%</span></div><div className="h-2 rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#10213f]" style={{ width: `${(count / total) * 100}%` }} /></div></div>
        ))}</div>
      </div>
    )}
  </div>;
}

export function AccountPage() {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar || '');
  const [uploading, setUploading] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const loadPhone = async () => {
      const { data, error: profileError } = await supabase
        .from('profiles')
        .select('phone')
        .eq('id', user.id)
        .maybeSingle();
      if (!active) return;
      if (profileError) {
        console.error('Profile phone load failed', profileError);
        setError('Could not load your phone number. Please try again.');
      } else if (!data) {
        setError('Your profile could not be found. Please sign in again.');
      } else {
        setPhone(data.phone || '');
      }
      setLoadingProfile(false);
    };
    void loadPhone();
    return () => { active = false; };
  }, [user]);

  if (!user) return null;

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const url = await uploadAvatar(file, user.id);
    if (url) {
      const { error: profileError } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', user.id);
      if (profileError) {
        console.error('Profile avatar update failed', profileError);
        setError('The picture uploaded but could not be saved to your profile. Please try again.');
      } else {
        setAvatarUrl(url);
        updateUser({ avatar: url });
      }
    } else {
      setError('Could not upload image. Please try again.');
    }
    setUploading(false);
    if (e.target) e.target.value = '';
  };

  const saveProfile = async () => {
    setError(null);
    setSavingProfile(true);
    const savedName = name.trim();
    const savedPhone = phone.trim();
    const { data, error: updateError } = await supabase
      .from('profiles')
      .update({ full_name: savedName, phone: savedPhone || null })
      .eq('id', user.id)
      .select('id')
      .maybeSingle();
    setSavingProfile(false);
    if (updateError) {
      console.error('Profile update failed', updateError);
      setError('Could not save your profile. Please try again.');
      return;
    }
    if (!data) {
      setError('Your profile was not updated. Please sign in again and retry.');
      return;
    }
    setName(savedName);
    setPhone(savedPhone);
    updateUser({ name: savedName });
    setSaved(true);
    setTimeout(() => setSaved(false), 2400);
  };
  return <div>
    <PageHeader title="My Account" description="Manage your workspace profile and preferences." />
    <div className="mt-5 max-w-2xl bg-white rounded-2xl border border-slate-100 p-6">
      <div className="flex items-center gap-4 pb-5 border-b border-slate-100">
        <div className="relative">
          {avatarUrl ? <img src={avatarUrl} alt={name} className="w-16 h-16 rounded-full object-cover" /> : <span className="w-16 h-16 rounded-full bg-amber-500 text-white inline-flex items-center justify-center text-lg font-bold">{initialsOf(name)}</span>}
          <label className="absolute -bottom-1 -right-1 w-6 h-6 bg-white border-2 border-slate-200 rounded-full flex items-center justify-center cursor-pointer hover:bg-slate-50 shadow-sm">
            <Upload className="w-3 h-3 text-slate-600" />
            <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
          </label>
        </div>
        <div><h2 className="text-lg font-semibold text-slate-900">{name}</h2><p className="text-xs text-slate-500">{user.role} · 4 Bricks Marketing</p>{uploading && <p className="text-[11px] text-slate-400 mt-1">Uploading...</p>}</div>
      </div>
      {error && <div className="mt-4 rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-600">{error}</div>}
      <div className="grid sm:grid-cols-2 gap-4 mt-5">
        <label className="text-xs font-semibold text-slate-600">Full name<input value={name} onChange={(e) => setName(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-normal text-slate-700 outline-none focus:border-slate-400" /></label>
        <label className="text-xs font-semibold text-slate-600">Email<input value={user.email} disabled className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-normal text-slate-500 outline-none" /></label>
        <label className="text-xs font-semibold text-slate-600">Phone<input value={phone} disabled={loadingProfile || savingProfile} onChange={(e) => setPhone(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-normal text-slate-700 outline-none focus:border-slate-400 disabled:bg-slate-50" /></label>
        <label className="text-xs font-semibold text-slate-600">Role<input value={user.role} disabled className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-normal text-slate-500 outline-none" /></label>
      </div>
      <div className="flex items-center gap-3 mt-5"><button onClick={saveProfile} disabled={loadingProfile || savingProfile} className="rounded-xl bg-[#10213f] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0a1a33] transition disabled:opacity-50">{savingProfile ? 'Saving...' : 'Save changes'}</button>{saved && <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" />Profile updated successfully</span>}</div>
    </div>
  </div>;
}

function memberName(rec: Attendance) {
  return rec.user?.full_name || 'Unknown';
}

function formatDay(value: string) {
  return new Date(value).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

function minutesBetween(start: string, end: string) {
  return Math.max(0, Math.floor((new Date(end).getTime() - new Date(start).getTime()) / 60000));
}

function formatMinutes(mins: number) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function formatDuration(clockIn: string, clockOut: string) {
  return formatMinutes(minutesBetween(clockIn, clockOut));
}

const attendanceHeadCell = 'px-6 py-3 text-[9px] font-semibold text-slate-500';
const attendanceCell = 'px-6 py-3.5 text-xs text-slate-600 tabular-nums';

export function AttendancePage() {
  const { user } = useAuth();
  const [view, setView] = useState<'today' | 'monthly'>('today');

  if (user?.isOwner) {
    return <div>
      <PageHeader title="Staff Attendance" description="View clock in and out records for your team." actions={
        <div className="no-print inline-flex rounded-xl border border-slate-200 bg-white p-1">
          {([['today', 'Today'], ['monthly', 'Monthly Report']] as const).map(([id, label]) => (
            <button key={id} onClick={() => setView(id)} className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${view === id ? 'bg-[#10213f] text-white' : 'text-slate-600 hover:bg-slate-50'}`}>{label}</button>
          ))}
        </div>
      } />
      {view === 'today' ? <OwnerTodayAttendance /> : <MonthlyAttendance />}
    </div>;
  }

  return <div>
    <PageHeader title="Attendance" description="Track clock in and out times for your team." actions={
      <div className="no-print inline-flex rounded-xl border border-slate-200 bg-white p-1">
        {([['today', 'Today'], ['monthly', 'Monthly Report']] as const).map(([id, label]) => (
          <button key={id} onClick={() => setView(id)} className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${view === id ? 'bg-[#10213f] text-white' : 'text-slate-600 hover:bg-slate-50'}`}>{label}</button>
        ))}
      </div>
    } />
    {view === 'today' ? <TodayAttendance /> : <MonthlyAttendance />}
  </div>;
}

function OwnerTodayAttendance() {
  const { user } = useAuth();
  const range = localDayRange(new Date());
  const { attendance, loading } = useAttendance(range.from, range.to);
  const staffAttendance = attendance.filter((rec) => rec.user_id !== user?.id);

  return (
    <div className="mt-5 bg-white rounded-2xl border border-slate-100 overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100"><h2 className="text-sm font-semibold text-slate-900">Today's Staff Attendance</h2><p className="text-xs text-slate-500 mt-0.5">Who came in and when they left</p></div>
      {loading ? (
        <div className="p-8 text-center text-sm text-slate-400">Loading attendance...</div>
      ) : staffAttendance.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-400">No staff has clocked in yet today.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50"><tr>{['MEMBER', 'CLOCK IN', 'CLOCK OUT', 'DURATION', 'STATUS'].map((h) => <th key={h} className={attendanceHeadCell}>{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">{staffAttendance.map((rec) => {
              const isClockedOut = !!rec.clock_out;
              const name = memberName(rec);
              return <tr key={rec.id} className="hover:bg-slate-50">
                <td className="px-6 py-3.5"><div className="flex items-center gap-2.5">{rec.user?.avatar_url ? <img src={rec.user.avatar_url} alt={name} className="w-8 h-8 rounded-full object-cover" /> : <span className="w-8 h-8 rounded-full bg-slate-200 text-slate-600 inline-flex items-center justify-center text-[10px] font-bold">{initialsOf(name)}</span>}<span className="text-xs font-semibold text-slate-800">{name}</span></div></td>
                <td className={attendanceCell}>{formatTime12Hour(rec.clock_in)}</td>
                <td className={attendanceCell}>{rec.clock_out ? formatTime12Hour(rec.clock_out) : '—'}</td>
                <td className={attendanceCell}>{formatDuration(rec.clock_in, rec.clock_out ?? new Date().toISOString())}</td>
                <td className="px-6 py-3.5"><span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${isClockedOut ? 'bg-slate-100 text-slate-500' : 'bg-emerald-50 text-emerald-600'}`}>{isClockedOut ? 'Done' : 'Active'}</span></td>
              </tr>;
            })}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function TodayAttendance() {
  const { user } = useAuth();
  const range = localDayRange(new Date());
  const { attendance, loading, reload } = useAttendance(range.from, range.to);
  const [clocking, setClocking] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const staffAttendance = attendance.filter((rec) => rec.user_id !== user?.id);

  const myLatest = attendance.find((rec) => rec.user_id === user?.id) ?? null;
  const isClockedIn = !!myLatest && !myLatest.clock_out;

  const handleClockIn = async () => {
    if (!user) return;
    setClocking(true);
    setActionError(null);
    const { error } = await supabase.from('attendance').insert({ user_id: user.id, clock_in: new Date().toISOString() });
    setClocking(false);
    if (error) {
      console.error('Clock in failed', error);
      setActionError('Clock in could not be saved. Please try again.');
      return;
    }
    reload();
  };

  const handleClockOut = async () => {
    if (!myLatest || myLatest.clock_out) return;
    setClocking(true);
    setActionError(null);
    const { error } = await supabase.from('attendance').update({ clock_out: new Date().toISOString() }).eq('id', myLatest.id);
    setClocking(false);
    if (error) {
      console.error('Clock out failed', error);
      setActionError('Clock out could not be saved. Please try again.');
      return;
    }
    reload();
  };

  return <>
    <div className="mt-5 bg-white rounded-2xl border border-slate-100 p-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-xl bg-[#10213f] text-white inline-flex items-center justify-center"><Clock3 className="w-5 h-5" /></span>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Your Status Today</h2>
            <p className="text-xs text-slate-500 mt-0.5">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {isClockedIn && myLatest ? (
            <>
              <div className="text-right"><p className="text-xs text-slate-500">Clocked in at</p><p className="text-sm font-semibold text-emerald-600">{formatTime12Hour(myLatest.clock_in)}</p></div>
              <button onClick={handleClockOut} disabled={clocking} className="rounded-xl bg-red-500 text-white px-5 py-2.5 text-xs font-semibold hover:bg-red-600 transition disabled:opacity-50">Clock Out</button>
            </>
          ) : (
            <button onClick={handleClockIn} disabled={clocking} className="rounded-xl bg-emerald-500 text-white px-5 py-2.5 text-xs font-semibold hover:bg-emerald-600 transition disabled:opacity-50">Clock In</button>
          )}
        </div>
      </div>
      {actionError && <p className="mt-4 text-xs font-medium text-red-500">{actionError}</p>}
    </div>
    <div className="mt-5 bg-white rounded-2xl border border-slate-100 overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100"><h2 className="text-sm font-semibold text-slate-900">Today's Attendance</h2><p className="text-xs text-slate-500 mt-0.5">Who came in and when they left</p></div>
      {loading ? <div className="p-8 text-center text-sm text-slate-400">Loading attendance...</div> : staffAttendance.length === 0 ? <div className="p-8 text-center text-sm text-slate-400">No staff has clocked in yet today.</div> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50"><tr>{['MEMBER', 'CLOCK IN', 'CLOCK OUT', 'DURATION', 'STATUS'].map((h) => <th key={h} className={attendanceHeadCell}>{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">{staffAttendance.map((rec) => {
              const isClockedOut = !!rec.clock_out;
              const name = memberName(rec);
              return <tr key={rec.id} className="hover:bg-slate-50">
                <td className="px-6 py-3.5"><div className="flex items-center gap-2.5">{rec.user?.avatar_url ? <img src={rec.user.avatar_url} alt={name} className="w-8 h-8 rounded-full object-cover" /> : <span className="w-8 h-8 rounded-full bg-slate-200 text-slate-600 inline-flex items-center justify-center text-[10px] font-bold">{initialsOf(name)}</span>}<span className="text-xs font-semibold text-slate-800">{name}</span></div></td>
                <td className={attendanceCell}>{formatTime12Hour(rec.clock_in)}</td>
                <td className={attendanceCell}>{rec.clock_out ? formatTime12Hour(rec.clock_out) : '—'}</td>
                <td className={attendanceCell}>{formatDuration(rec.clock_in, rec.clock_out ?? new Date().toISOString())}</td>
                <td className="px-6 py-3.5"><span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${isClockedOut ? 'bg-slate-100 text-slate-500' : 'bg-emerald-50 text-emerald-600'}`}>{isClockedOut ? 'Done' : 'Active'}</span></td>
              </tr>;
            })}</tbody>
          </table>
        </div>
      )}
    </div>
  </>;
}

function MonthlyAttendance() {
  const { user } = useAuth();
  const now = new Date();
  const currentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const [monthStart, setMonthStart] = useState(currentMonth);
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const range = localMonthRange(monthStart);
  const { attendance, loading } = useAttendance(range.from, range.to);
  const { profiles } = useProfiles();
  const [selectedMember, setSelectedMember] = useState('all');

  const monthLabel = monthStart.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const isCurrentMonth = monthStart.getTime() >= currentMonth.getTime();

  const shiftMonth = (delta: number) => setMonthStart(new Date(monthStart.getFullYear(), monthStart.getMonth() + delta, 1));

  const members = useMemo(
    () => profiles
      .filter((profile) => profile.role !== 'owner')
      .map((profile) => ({
        userId: profile.id,
        name: profile.full_name || profile.email,
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    [profiles],
  );

  const activeMember = selectedMember === 'all' || members.some((m) => m.userId === selectedMember)
    ? selectedMember
    : 'all';
  const selectedName = activeMember === 'all'
    ? 'All staff'
    : members.find((m) => m.userId === activeMember)?.name ?? 'All staff';

  const visibleRecords = useMemo(
    () => {
      const staffAttendance = attendance.filter((rec) => rec.user_id !== user?.id);
      return activeMember === 'all'
        ? staffAttendance
        : staffAttendance.filter((rec) => rec.user_id === activeMember);
    },
    [attendance, activeMember, user?.id],
  );

  const sessions = useMemo(
    () => [...visibleRecords].sort((a, b) => memberName(a).localeCompare(memberName(b)) || a.clock_in.localeCompare(b.clock_in)),
    [visibleRecords],
  );

  const summaries = useMemo(() => {
    const byMember = new Map<string, { name: string; days: Set<string>; minutes: number }>();

    if (activeMember !== 'all') {
      const selectedMemberProfile = members.find((member) => member.userId === activeMember);
      byMember.set(activeMember, {
        name: selectedMemberProfile?.name ?? 'Unknown',
        days: new Set<string>(),
        minutes: 0,
      });
    }

    for (const rec of visibleRecords) {
      const entry = byMember.get(rec.user_id) ?? { name: memberName(rec), days: new Set<string>(), minutes: 0 };
      entry.days.add(localDayKey(rec.clock_in));
      if (rec.clock_out) entry.minutes += minutesBetween(rec.clock_in, rec.clock_out);
      byMember.set(rec.user_id, entry);
    }
    return [...byMember.entries()]
      .map(([userId, entry]) => ({ userId, name: entry.name, days: entry.days.size, minutes: entry.minutes }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [visibleRecords, activeMember, members]);

  const handleExport = () => {
    const fileMonth = `${monthStart.getFullYear()}-${String(monthStart.getMonth() + 1).padStart(2, '0')}`;
    exportToCSV(
      `attendance-${fileMonth}.csv`,
      ['Member', 'Date', 'Clock In', 'Clock Out', 'Duration'],
      sessions.map((rec) => [
        memberName(rec),
        formatDay(rec.clock_in),
        formatTime12Hour(rec.clock_in),
        rec.clock_out ? formatTime12Hour(rec.clock_out) : 'Not clocked out',
        rec.clock_out ? formatDuration(rec.clock_in, rec.clock_out) : '',
      ]),
    );
  };

  return <>
    <div className="no-print mt-5 bg-white rounded-2xl border border-slate-100 p-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-xl bg-[#10213f] text-white inline-flex items-center justify-center"><CalendarDays className="w-5 h-5" /></span>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{monthLabel}</h2>
            <p className="text-xs text-slate-500 mt-0.5">Every clock in and clock out for the month</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => shiftMonth(-1)} aria-label="Previous month" className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 transition"><ChevronLeft className="w-4 h-4" /></button>
          <button onClick={() => shiftMonth(1)} disabled={isCurrentMonth} aria-label="Next month" className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 transition disabled:opacity-40 disabled:hover:bg-transparent"><ChevronRight className="w-4 h-4" /></button>
          <select value={activeMember} onChange={(e) => setSelectedMember(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-200">
            <option value="all">All staff</option>
            {members.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}
          </select>
          <ActionButton onClick={() => setShowPrintPreview(true)} disabled={loading}><Printer className="w-3.5 h-3.5" />Print</ActionButton>
          <ActionButton onClick={handleExport} disabled={sessions.length === 0 && activeMember === 'all'}><Download className="w-3.5 h-3.5" />Export CSV</ActionButton>
        </div>
      </div>
    </div>
    <div className="hidden print:block">
      <h1 className="text-lg font-bold text-slate-900">Attendance Report</h1>
      <p className="text-sm text-slate-600">{selectedName} | {monthLabel}</p>
    </div>
    {loading ? <div className="mt-5 bg-white rounded-2xl border border-slate-100 p-8 text-center text-sm text-slate-400">Loading attendance...</div> : sessions.length === 0 ? <div className="mt-5 bg-white rounded-2xl border border-slate-100 p-8 text-center text-sm text-slate-400">No attendance recorded in {monthLabel}.</div> : <>
      <div className="mt-5 bg-white rounded-2xl border border-slate-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100"><h2 className="text-sm font-semibold text-slate-900">Staff Summary</h2><p className="text-xs text-slate-500 mt-0.5">Days present and total time this month</p></div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50"><tr>{['MEMBER', 'DAYS PRESENT', 'TOTAL TIME'].map((h) => <th key={h} className={attendanceHeadCell}>{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">{summaries.map((row) => (
              <tr key={row.userId} className="hover:bg-slate-50">
                <td className="px-6 py-3.5 text-xs font-semibold text-slate-800">{row.name}</td>
                <td className={attendanceCell}>{row.days}</td>
                <td className={attendanceCell}>{formatMinutes(row.minutes)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </div>
      <div className="mt-5 bg-white rounded-2xl border border-slate-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100"><h2 className="text-sm font-semibold text-slate-900">Daily Log</h2><p className="text-xs text-slate-500 mt-0.5">Who came in and went home on each day</p></div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50"><tr>{['MEMBER', 'DATE', 'CLOCK IN', 'CLOCK OUT', 'DURATION'].map((h) => <th key={h} className={attendanceHeadCell}>{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">{sessions.map((rec) => (
              <tr key={rec.id} className="hover:bg-slate-50">
                <td className="px-6 py-3.5 text-xs font-semibold text-slate-800">{memberName(rec)}</td>
                <td className={attendanceCell}>{formatDay(rec.clock_in)}</td>
                <td className={attendanceCell}>{formatTime12Hour(rec.clock_in)}</td>
                <td className={attendanceCell}>{rec.clock_out ? formatTime12Hour(rec.clock_out) : <span className="text-amber-600">Not clocked out</span>}</td>
                <td className={attendanceCell}>{rec.clock_out ? formatDuration(rec.clock_in, rec.clock_out) : '—'}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </div>
    </>}
    {showPrintPreview && (
      <AttendancePrintInvoice
        monthLabel={monthLabel}
        selectedName={selectedName}
        summaries={summaries}
        sessions={sessions}
        onClose={() => setShowPrintPreview(false)}
      />
    )}
  </>;
}

function AttendancePrintInvoice({
  monthLabel,
  selectedName,
  summaries,
  sessions,
  onClose,
}: {
  monthLabel: string;
  selectedName: string;
  summaries: { userId: string; name: string; days: number; minutes: number }[];
  sessions: Attendance[];
  onClose: () => void;
}) {
  const printDate = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="attendance-print-overlay fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4" onClick={onClose}>
      <div className="attendance-print-document max-h-[92vh] w-full max-w-[900px] overflow-y-auto rounded-2xl bg-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <div className="attendance-print-toolbar flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <p className="text-sm font-bold text-slate-900">Attendance Print Preview</p>
            <p className="mt-0.5 text-[11px] text-slate-500">{selectedName} · {monthLabel}</p>
          </div>
          <div className="flex gap-2">
            <button onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600">Close</button>
            <button onClick={() => window.print()} className="rounded-lg bg-[#10213f] px-5 py-2 text-xs font-semibold text-white">Print</button>
          </div>
        </div>

        <div className="attendance-print-pages p-8">
          <div className="attendance-print-page">
            <div className="flex items-center justify-between border-b-2 border-[#10213f] pb-5">
              <div className="flex items-center gap-4">
                <img src="/Isolated_4_Bricks_Marketing_logo.png" alt="4 Bricks Marketing" className="h-16 w-16 rounded-lg object-contain" />
                <div>
                  <h2 className="text-xl font-bold text-[#10213f]">4 BRICKS MARKETING</h2>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Monthly Attendance Report</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Print Date</p>
                <p className="mt-1 text-sm font-bold text-slate-800">{printDate}</p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4">
              <div><p className="text-[10px] font-bold uppercase text-slate-400">Staff</p><p className="mt-1 text-sm font-semibold text-slate-800">{selectedName}</p></div>
              <div><p className="text-[10px] font-bold uppercase text-slate-400">Month</p><p className="mt-1 text-sm font-semibold text-slate-800">{monthLabel}</p></div>
            </div>

            <div className="mt-6">
              <h3 className="text-sm font-bold text-slate-800">Staff Summary</h3>
              <table className="mt-3 w-full text-left text-xs">
                <thead><tr className="border-y border-slate-200 bg-slate-50"><th className="px-3 py-2">MEMBER</th><th className="px-3 py-2">DAYS PRESENT</th><th className="px-3 py-2">TOTAL TIME</th></tr></thead>
                <tbody className="divide-y divide-slate-100">{summaries.map((row) => (
                  <tr key={row.userId}><td className="px-3 py-2.5 font-semibold text-slate-800">{row.name}</td><td className="px-3 py-2.5 text-slate-600">{row.days}</td><td className="px-3 py-2.5 text-slate-600">{formatMinutes(row.minutes)}</td></tr>
                ))}</tbody>
              </table>
            </div>

            <div className="mt-6">
              <h3 className="text-sm font-bold text-slate-800">Daily Attendance Log</h3>
              <table className="mt-3 w-full text-left text-xs">
                <thead><tr className="border-y border-slate-200 bg-slate-50"><th className="px-3 py-2">MEMBER</th><th className="px-3 py-2">DATE</th><th className="px-3 py-2">CLOCK IN</th><th className="px-3 py-2">CLOCK OUT</th><th className="px-3 py-2">DURATION</th></tr></thead>
                <tbody className="divide-y divide-slate-100">{sessions.map((rec) => (
                  <tr key={rec.id}>
                    <td className="px-3 py-2.5 font-semibold text-slate-800">{memberName(rec)}</td>
                    <td className="px-3 py-2.5 text-slate-600">{formatDay(rec.clock_in)}</td>
                    <td className="px-3 py-2.5 text-slate-600">{formatTime12Hour(rec.clock_in)}</td>
                    <td className="px-3 py-2.5 text-slate-600">{rec.clock_out ? formatTime12Hour(rec.clock_out) : 'Not clocked out'}</td>
                    <td className="px-3 py-2.5 text-slate-600">{rec.clock_out ? formatDuration(rec.clock_in, rec.clock_out) : '—'}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>

            <div className="mt-10 flex justify-between border-t border-slate-200 pt-5">
              <div className="w-44 text-center"><div className="h-px bg-slate-400" /><p className="mt-1 text-[10px] text-slate-500">Prepared By</p></div>
              <div className="w-44 text-center"><div className="h-px bg-slate-400" /><p className="mt-1 text-[10px] text-slate-500">Authorized Signature</p></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ContactsPage() {
  const { user } = useAuth();
  const { contacts, loading, reload } = useSharedContacts();
  const [search, setSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState('');
  const [page, setPage] = useState(0);
  const [selectedContactIds, setSelectedContactIds] = useState<Set<string>>(new Set());
  const [invoicePreview, setInvoicePreview] = useState<{ contacts: SharedContact[]; createdAt: Date } | null>(null);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [deletingAll, setDeletingAll] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const filteredContacts = useMemo(() => {
    const query = search.trim();
    const sortByName = (a: typeof contacts[number], b: typeof contacts[number]) =>
      a.name.localeCompare(b.name, 'en', { sensitivity: 'base', numeric: true }) || a.id.localeCompare(b.id);
    const areaScopedContacts = areaFilter
      ? contacts.filter((contact) => contact.area?.trim() === areaFilter)
      : contacts;
    if (!query) return [...areaScopedContacts].sort(sortByName);

    const areaMatches = areaScopedContacts.filter((contact) =>
      matchesSearchFieldsInSameField([`${contact.area || ''} ${contact.block || ''}`], query),
    );
    const matchingContacts = areaMatches.length > 0
      ? areaMatches
      : areaScopedContacts.filter((contact) => matchesSearchFieldsInSameField([
        contact.name,
        contact.phone,
        `${contact.area || ''} ${contact.block || ''}`,
        contact.company,
      ], query));

    return matchingContacts.sort(sortByName);
  }, [contacts, search, areaFilter]);
  const areas = useMemo(() => {
    const uniqueAreas = contacts.map((contact) => contact.area?.trim()).filter((area): area is string => Boolean(area));
    return [...new Set(uniqueAreas)].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base', numeric: true }));
  }, [contacts]);
  const selectedContacts = useMemo(
    () => contacts.filter((contact) => selectedContactIds.has(contact.id)),
    [contacts, selectedContactIds],
  );
  const allFilteredContactsSelected = filteredContacts.length > 0
    && filteredContacts.every((contact) => selectedContactIds.has(contact.id));
  const totalPages = Math.ceil(filteredContacts.length / CONTACTS_PAGE_SIZE);
  useEffect(() => {
    setPage((current) => Math.min(current, Math.max(totalPages - 1, 0)));
  }, [totalPages]);
  const visibleContacts = filteredContacts.slice(page * CONTACTS_PAGE_SIZE, (page + 1) * CONTACTS_PAGE_SIZE);
  const changePage = (nextPage: number) => {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !user?.isOwner) return;
    setImporting(true);
    setImportMessage(null);
    try {
      const isPDF = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      let records;
      if (isPDF) {
        const { parseContactsPDF } = await import('@/lib/pdf');
        const pdfRows = await parseContactsPDF(file);
        records = pdfRows.map((row) => ({ ...row, created_by: user.id }));
      } else {
        const rows = parseCSV(await file.text());
        const get = (row: Record<string, string>, aliases: string[]) => findCSVValue(row, aliases);
        const validRows = rows.filter((row) => get(row, ['phone', 'phone number', 'mobile', 'mobile number', 'contact number', 'telephone', 'tel', 'cell', 'whatsapp']).trim());
        records = validRows.map((row) => ({
          name: get(row, ['name', 'full name', 'contact name', 'contact', 'person', 'company']) || 'Unknown contact',
          phone: get(row, ['phone', 'phone number', 'mobile', 'mobile number', 'contact number', 'telephone', 'tel', 'cell', 'whatsapp']),
          area: get(row, ['area', 'location', 'locality', 'city']) || null,
          block: get(row, ['block', 'phase', 'sector', 'street']) || null,
          company: get(row, ['company', 'agency', 'builder', 'business']) || null,
          notes: get(row, ['notes', 'note', 'remarks', 'description']) || null,
          created_by: user.id,
        }));
      }
      if (records.length === 0) {
        setImportMessage('File read hui lekin koi phone number nahi mila. CSV mein Phone/Mobile column hona chahiye.');
      } else {
        let importedCount = 0;
        let importFailed = false;
        for (let start = 0; start < records.length; start += 250) {
          const batch = records.slice(start, start + 250);
          const { error } = await supabase.from('shared_contacts').insert(batch);
          if (error) {
            console.error('Shared contacts import failed', error);
            importFailed = true;
            break;
          }
          importedCount += batch.length;
          setImportMessage(`Importing contacts: ${importedCount} of ${records.length}...`);
        }
        setImportMessage(importFailed
          ? `${importedCount} contacts imported. Import stopped while saving the next batch.`
          : `${importedCount} contacts added for the whole team.`);
        await reload();
      }
    } catch (error) {
      console.error('Contact file import failed', error);
      setImportMessage('File read nahi ho saki. PDF, CSV ya TXT file dobara select karein.');
    }
    setImporting(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleDeleteAll = async () => {
    if (!user?.isOwner || contacts.length === 0) return;
    if (!confirm(`Delete all ${contacts.length} agents? This action cannot be undone.`)) return;
    setDeletingAll(true);
    setImportMessage(null);
    const { error } = await supabase.from('shared_contacts').delete().not('id', 'is', null);
    if (error) {
      console.error('Shared contacts delete-all failed', error);
      setImportMessage('Contacts delete nahi ho sake. Please try again.');
    } else {
      setImportMessage('All agents delete ho gaye.');
      await reload();
    }
    setDeletingAll(false);
  };

  const handleExport = () => exportToCSV('karachi-contacts.csv', ['Name', 'Phone', 'Area', 'Block', 'Company', 'Notes'], filteredContacts.map((contact) => [contact.name, contact.phone, contact.area, contact.block, contact.company, contact.notes]));
  const toggleFilteredContactSelection = (checked: boolean) => {
    setSelectedContactIds((current) => {
      const next = new Set(current);
      filteredContacts.forEach((contact) => {
        if (checked) next.add(contact.id);
        else next.delete(contact.id);
      });
      return next;
    });
  };
  const createContactInvoices = () => {
    if (selectedContacts.length === 0) return;
    setInvoicePreview({ contacts: selectedContacts, createdAt: new Date() });
  };

  return <div>
    <PageHeader title="Agents" description="A shared real-estate phone directory for the whole team." actions={<>
      {user?.isOwner && <>
        <input ref={fileRef} type="file" accept=".pdf,.csv,.txt,application/pdf,text/csv,text/plain" className="hidden" onChange={handleImport} />
        <ActionButton onClick={() => downloadTemplate('agents-template.csv', ['Name', 'Phone', 'Area', 'Block', 'Company', 'Notes'], ['Example Agency', '03001234567', 'DHA Karachi', 'Phase 6', 'Example Estate', 'Property dealers'])}><FileSpreadsheet className="w-3.5 h-3.5" />Template</ActionButton>
        <ActionButton primary onClick={() => fileRef.current?.click()} disabled={importing || deletingAll}><Upload className="w-3.5 h-3.5" />{importing ? 'Importing PDF...' : 'Bulk Upload'}</ActionButton>
        <button onClick={handleDeleteAll} disabled={deletingAll || contacts.length === 0} className="flex items-center gap-2 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"><Trash2 className="w-3.5 h-3.5" />{deletingAll ? 'Deleting...' : `Delete All (${contacts.length})`}</button>
      </>}
      <ActionButton onClick={handleExport}><ArrowDownToLine className="w-3.5 h-3.5" />Export</ActionButton>
      <ActionButton primary onClick={createContactInvoices} disabled={selectedContacts.length === 0}><FileText className="w-3.5 h-3.5" />Generate Invoice ({selectedContacts.length})</ActionButton>
    </>} />
    {importMessage && <div className={`mt-4 rounded-xl border px-4 py-3 text-xs ${importMessage.includes('successfully') || importMessage.includes('added') || importMessage.includes('delete ho gaye') ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>{importMessage}</div>}
    <div className="mt-5 bg-white rounded-2xl border border-slate-100 p-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} className="w-full border border-slate-200 rounded-xl py-3 pl-10 pr-3 text-sm outline-none focus:border-slate-400" placeholder="Search area, block, name, or phone..." aria-label="Search agents live" /></div>
        <select value={areaFilter} onChange={(event) => { setAreaFilter(event.target.value); setPage(0); }} className="w-full sm:w-56 border border-slate-200 rounded-xl bg-white px-3 py-3 text-sm outline-none focus:border-slate-400" aria-label="Filter agents by area">
          <option value="">All areas</option>
          {areas.map((area) => <option key={area} value={area}>{area}</option>)}
        </select>
      </div>
      <p className="text-[10px] text-slate-400 mt-2">Live area/block search. Choose an area or type to narrow results as you go.</p>
    </div>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-white px-4 py-3">
      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
        <input
          type="checkbox"
          checked={allFilteredContactsSelected}
          onChange={(event) => toggleFilteredContactSelection(event.target.checked)}
          disabled={filteredContacts.length === 0}
          className="h-4 w-4 rounded border-slate-300 accent-[#10213f]"
        />
        Select all {filteredContacts.length} filtered contacts
      </label>
      <div className="flex items-center gap-3 text-xs text-slate-500">
        <span>{selectedContacts.length} selected</span>
        {selectedContacts.length > 0 && <button type="button" onClick={() => setSelectedContactIds(new Set())} className="font-semibold text-[#10213f] hover:underline">Clear selection</button>}
      </div>
    </div>
    {loading ? <div className="p-8 text-center text-sm text-slate-400">Loading contacts...</div> : <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-100 bg-white">
      <table className="w-full text-left"><thead className="bg-slate-50"><tr><th className="px-4 py-3"><span className="sr-only">Select</span></th>{['NAME', 'PHONE', 'AREA', 'BLOCK / PHASE', 'COMPANY', 'ACTION'].map((heading) => <th key={heading} className="px-4 py-3 text-[9px] font-semibold text-slate-500">{heading}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-100">{visibleContacts.map((contact) => <tr key={contact.id} className="hover:bg-slate-50"><td className="px-4 py-3"><input type="checkbox" aria-label={`Select ${contact.name}`} checked={selectedContactIds.has(contact.id)} onChange={(event) => setSelectedContactIds((current) => { const next = new Set(current); if (event.target.checked) next.add(contact.id); else next.delete(contact.id); return next; })} className="h-4 w-4 rounded border-slate-300 accent-[#10213f]" /></td><td className="px-4 py-3 text-xs font-semibold text-slate-800">{contact.name}</td><td className="px-4 py-3"><a href={`tel:${contact.phone}`} className="text-xs font-semibold text-[#10213f] hover:underline">{contact.phone}</a></td><td className="px-4 py-3 text-xs text-slate-600">{contact.area || '—'}</td><td className="px-4 py-3 text-xs text-slate-600">{contact.block || '—'}</td><td className="px-4 py-3 text-xs text-slate-600">{contact.company || '—'}</td><td className="px-4 py-3"><a href={`tel:${contact.phone}`} className="inline-flex rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50"><Phone className="w-3 h-3 mr-1" />Call</a></td></tr>)}</tbody>
      </table>
      {filteredContacts.length === 0 && <div className="p-8 text-center text-sm text-slate-400">{contacts.length === 0 ? 'No contacts have been uploaded yet.' : 'No contacts match your search.'}</div>}
      {filteredContacts.length > 0 && <div className="flex flex-col gap-3 border-t border-slate-100 p-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <p>Showing {page * CONTACTS_PAGE_SIZE + 1}–{Math.min((page + 1) * CONTACTS_PAGE_SIZE, filteredContacts.length)} of {filteredContacts.length} agents · A–Z</p>
        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <button onClick={() => changePage(Math.max(0, page - 1))} disabled={page === 0} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft className="h-3.5 w-3.5" />Previous</button>
          <span>Page {page + 1} of {totalPages}</span>
          <button onClick={() => changePage(Math.min(totalPages - 1, page + 1))} disabled={page >= totalPages - 1} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">Next<ChevronRight className="h-3.5 w-3.5" /></button>
        </div>
      </div>}
    </div>}
    {invoicePreview && <ContactInvoicePreview contacts={invoicePreview.contacts} createdAt={invoicePreview.createdAt} onClose={() => setInvoicePreview(null)} />}
  </div>;
}

function ContactInvoicePreview({
  contacts,
  createdAt,
  onClose,
}: {
  contacts: SharedContact[];
  createdAt: Date;
  onClose: () => void;
}) {
  const invoiceDate = createdAt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const invoicePrefix = `AGT-${createdAt.getTime().toString(36).toUpperCase()}`;

  return (
    <div className="contact-invoice-overlay fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4" onClick={onClose}>
      <div className="contact-invoice-document max-h-[92vh] w-full max-w-[820px] overflow-y-auto rounded-2xl bg-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <div className="contact-invoice-toolbar flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <p className="text-sm font-bold text-slate-900">Agent Invoice Preview</p>
            <p className="mt-0.5 text-[11px] text-slate-500">{contacts.length} invoice{contacts.length === 1 ? '' : 's'} created from selected agents</p>
          </div>
          <div className="flex gap-2">
            <button onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600">Close</button>
            <button onClick={() => window.print()} className="rounded-lg bg-[#10213f] px-5 py-2 text-xs font-semibold text-white"><Printer className="mr-1 inline h-3.5 w-3.5" />Print</button>
          </div>
        </div>
        <div className="contact-invoice-pages p-8">
          {contacts.map((contact, index) => (
            <section key={contact.id} className={`contact-invoice-page ${index > 0 ? 'mt-8 border-t-2 border-dashed border-slate-300 pt-8' : ''}`}>
              <div className="flex items-center justify-between border-b-2 border-[#10213f] pb-5">
                <div className="flex items-center gap-4">
                  <img src="/Isolated_4_Bricks_Marketing_logo.png" alt="4 Bricks Marketing" className="h-16 w-16 rounded-lg object-contain" />
                  <div>
                    <h2 className="text-xl font-bold text-[#10213f]">4 BRICKS MARKETING</h2>
                    <p className="mt-1 text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Agent Contact Invoice</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Invoice No.</p>
                  <p className="mt-1 text-sm font-bold text-slate-800">{invoicePrefix}-{String(index + 1).padStart(3, '0')}</p>
                  <p className="mt-2 text-xs text-slate-500">Date</p>
                  <p className="mt-1 text-sm font-bold text-slate-800">{invoiceDate}</p>
                </div>
              </div>
              <div className="mt-8">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Agent details</h3>
                <dl className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200">
                  {[
                    ['Agent name', contact.name],
                    ['Phone number', contact.phone],
                    ['Area', contact.area || '—'],
                    ['Block / Phase', contact.block || '—'],
                    ['Company', contact.company || '—'],
                  ].map(([label, value]) => (
                    <div key={label} className="grid grid-cols-3 gap-4 px-4 py-3">
                      <dt className="text-xs font-semibold text-slate-500">{label}</dt>
                      <dd className="col-span-2 break-words text-sm font-medium text-slate-800">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <p className="mt-8 border-t border-slate-200 pt-4 text-[10px] text-slate-400">Agent contact details document · No charges or payment amounts included</p>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SettingsWorkspacePage() {
  const [settings, setSettings] = useState({
    autoAssign: false,
    slaAlerts: true,
    dailyEmail: false,
  });
  const [saved, setSaved] = useState(false);

  const toggle = (key: keyof typeof settings) => {
    setSettings({ ...settings, [key]: !settings[key] });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const settingItems: { key: keyof typeof settings; title: string; desc: string }[] = [
    { key: 'autoAssign', title: 'Auto-assign new leads', desc: 'Distribute new enquiries evenly across active agents.' },
    { key: 'slaAlerts', title: 'SLA warning alerts', desc: 'Notify the owner when a lead waits longer than 30 minutes.' },
    { key: 'dailyEmail', title: 'Daily summary email', desc: 'Send a daily performance summary to the workspace owner.' },
  ];

  return <div><PageHeader title="Settings" description="Configure workspace rules, alerts, and lead management." actions={
    saved ? <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" />Saved</span> : undefined
  } />
    <div className="mt-5 bg-white rounded-2xl border border-slate-100 p-6">
      <h2 className="text-sm font-semibold text-slate-900">Workspace settings</h2>
      <p className="text-xs text-slate-500 mt-1">Control how the team works with incoming enquiries.</p>
      <div className="mt-5 space-y-4">{settingItems.map(({ key, title, desc }) => (
        <div key={key} className="flex items-center justify-between rounded-xl border border-slate-100 p-4">
          <div><p className="text-xs font-semibold text-slate-800">{title}</p><p className="text-[11px] text-slate-500 mt-1">{desc}</p></div>
          <button onClick={() => toggle(key)} className={`w-10 h-5 rounded-full relative transition ${settings[key] ? 'bg-[#10213f]' : 'bg-slate-200'}`}>
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-all ${settings[key] ? 'right-0.5' : 'left-0.5'}`} />
          </button>
        </div>
      ))}</div>
    </div>
  </div>;
}

export function PropertiesWorkspacePage() {
  const { user } = useAuth();
  const { properties, loading, reload } = useProperties();
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [previewImages, setPreviewImages] = useState<{ images: string[]; title: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleExport = () => {
    exportToCSV('properties.csv',
      ['Title', 'Type', 'Status', 'Price', 'Location', 'Bedrooms', 'Bathrooms', 'Area', 'Owner Name', 'Owner Phone', 'Assigned Staff', 'Bank Loan'],
      properties.map((p) => [
        p.title, p.property_type, p.status, p.price, p.location,
        p.bedrooms, p.bathrooms, p.area, p.owner_name || '', p.owner_phone || '',
        p.assigned_staff?.full_name || '', p.bank_loan ? 'Yes' : 'No',
      ]));
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportMsg('Importing properties...');
    let rows: Record<string, string>[] = [];
    try {
      rows = await parseSpreadsheet(file);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not read the file';
      setImportMsg(`Import failed: ${message}`);
      if (fileRef.current) fileRef.current.value = '';
      return;
    }
    if (rows.length === 0) { setImportMsg('No supported CSV or Excel file found inside the archive'); return; }
    const get = (r: Record<string, string>, aliases: string[]) => {
      const direct = findCSVValue(r, aliases);
      if (direct) return direct;
      const normalizedAliases = aliases.map((alias) => alias.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim());
      for (const [key, value] of Object.entries(r)) {
        const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        if (normalizedAliases.includes(normalizedKey) && String(value ?? '').trim()) {
          return String(value).trim();
        }
      }
      return '';
    };
    const staffResult = await supabase.from('profiles').select('id, full_name').neq('role', 'owner');
    const staffByName = new Map(
      (staffResult.data || []).map((member: { id: string; full_name: string | null }) =>
        [String(member.full_name || '').trim().toLowerCase(), member.id]
      )
    );
    const toInsert = rows.map((r) => {
      const title = get(r, ['Title', 'Name', 'Property Title', 'Property Details']) || 'Untitled';
      const titleBedMatch = title.match(/(?:^|[^0-9])([0-9]+)\s*(?:bed|bedroom)/i);
      const titleBathMatch = title.match(/(?:^|[^0-9])([0-9]+)\s*(?:bath|bathroom)/i);
      const bedrooms = get(r, ['Bedrooms', 'Beds', 'Bed Rooms', 'Bedrooms Count', 'Bed Count']) || titleBedMatch?.[1] || '';
      const bathrooms = get(r, ['Bathrooms', 'Baths', 'Bath Rooms', 'Bathrooms Count', 'Bath Count']) || titleBathMatch?.[1] || '';
      const area = get(r, ['Area', 'Size', 'Property Area', 'Covered Area', 'Area Size']);
      const areaValue = get(r, ['Area Value', 'Size Value']);
      const bankLoan = get(r, ['Bank Loan', 'Bank Loan Available', 'Loan']);
      const assignedStaffName = get(r, ['Assigned Staff', 'Assigned Staff Member', 'Agent']);
      const loanEnabled = ['yes', 'y', 'true', '1', 'available'].includes(bankLoan.toLowerCase());

      return {
        title,
        property_type: get(r, ['Property Type', 'Type']) || 'Apartment',
        status: get(r, ['Status', 'Purpose']) || 'For Sale',
        price: get(r, ['Price', 'Demand', 'Demand PKR']) || null,
        location: get(r, ['Location', 'Area Society', 'Area / Society']) || null,
        bedrooms: bedrooms ? parseInt(bedrooms) || 0 : 0,
        bathrooms: bathrooms ? parseInt(bathrooms) || 0 : 0,
        area: areaValue || area || null,
        owner_name: get(r, ['Owner Name', 'Main Owner Name', 'Main Owner', 'Owner']) || null,
        owner_phone: get(r, ['Owner Phone', 'Owner Contact', 'Owner / Contact Phone', 'Contact Phone', 'Owner Number', 'Mobile']) || null,
        assigned_staff_id: staffByName.get(assignedStaffName.toLowerCase()) || null,
        bank_loan: loanEnabled,
        approved: false,
        created_by: user!.id,
      };
    });
    const { data: existingRows, error: existingError } = await supabase
      .from('properties')
      .select('id, title')
      .eq('approved', false);
    if (existingError) {
      setImportMsg(`Could not check existing properties: ${existingError.message}`);
      if (fileRef.current) fileRef.current.value = '';
      return;
    }

    const existingByTitle = new Map(
      (existingRows || []).map((item: { id: string; title: string }) => [item.title.trim().toLowerCase(), item.id])
    );
    const toUpdate: typeof toInsert = [];
    const unmatched: typeof toInsert = [];
    for (const item of toInsert) {
      if (existingByTitle.has(item.title.trim().toLowerCase())) toUpdate.push(item);
      else unmatched.push(item);
    }

    let importError: { message: string; details?: string } | null = null;
    for (const item of toUpdate) {
      const id = existingByTitle.get(item.title.trim().toLowerCase());
      if (!id) continue;
      const { error } = await supabase.from('properties').update({
        property_type: item.property_type,
        status: item.status,
        price: item.price,
        location: item.location,
        bedrooms: item.bedrooms,
        bathrooms: item.bathrooms,
        area: item.area,
        owner_name: item.owner_name,
        owner_phone: item.owner_phone,
        bank_loan: item.bank_loan,
      }).eq('id', id);
      if (error) { importError = error; break; }
    }

    if (!importError && unmatched.length) {
      const { error } = await supabase.from('properties').insert(unmatched);
      if (error) importError = error;
    }

    if (importError) setImportMsg(`Import failed: ${importError.message}${importError.details ? ` — ${importError.details}` : ''}`);
    else {
      const priceCount = toInsert.filter((item) => item.price).length;
      const bathroomCount = toInsert.filter((item) => item.bathrooms > 0).length;
      const ownerNameCount = toInsert.filter((item) => item.owner_name).length;
      setImportMsg(`Imported ${toInsert.length} properties — ${priceCount} prices, ${bathroomCount} bathroom values${ownerNameCount ? `, ${ownerNameCount} owner names` : ', no owner-name column in file'} (pending CEO approval)`);
      reload();
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleAdd = async (data: PropertyFormData) => {
    const imageUrls = await uploadPropertyPhotos(data.images);

    const { error } = await supabase.from('properties').insert({
      title: data.title,
      property_type: data.type,
      status: data.status || 'For Sale',
      bank_loan: data.bank_loan,
      price: data.price || null,
      location: data.location || null,
      bedrooms: parseInt(data.bedrooms) || 0,
      bathrooms: parseInt(data.bathrooms) || 0,
      area: data.area || null,
      image_url: imageUrls[0] || null,
      ...(imageUrls.length > 0 ? { image_urls: imageUrls } : {}),
      video_url: data.video_url || null,
      assigned_staff_id: data.assigned_staff_id || null,
      owner_name: data.owner_name.trim() || null,
      owner_phone: data.owner_phone || null,
      approved: false,
      created_by: user!.id,
    });
    if (error) {
      try {
        await removePropertyPhotoUploads(imageUrls);
      } catch (cleanupError) {
        console.error('Failed to clean up property photo uploads', cleanupError);
      }
      throw new Error(error.message);
    }
    await reload();
    setShowAdd(false);
  };

  const savePropertyEdit = async (id: string, data: Partial<Property>) => {
    const { error } = await supabase.from('properties').update(data).eq('id', id);
    if (error) throw new Error(error.message);
    await reload();
    setSelectedProperty(null);
  };

  const deleteProperty = async (id: string) => {
    await supabase.from('properties').delete().eq('id', id);
    reload();
    setConfirmDelete(null);
    setSelectedProperty(null);
  };

  const filteredProperties = useMemo(() => properties.filter((property) => matchesSearchFieldsInSameField([
    property.title, property.property_type, property.status, property.price || '', property.location || '', property.area || '', String(property.bedrooms), String(property.bathrooms),
    property.owner_name || '', property.owner_phone || '', property.assigned_staff?.phone || '', property.bank_loan ? 'Bank Loan Available' : '',
  ], search)), [properties, search]);

  if (loading) return <div className="p-8 text-center text-sm text-slate-400">Loading properties...</div>;

  return <div>
    <PageHeader title="Properties" description="Manage the inventory your team is selling and showing." actions={<>
      <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls,.rar" className="hidden" onChange={handleImport} />
      <ActionButton onClick={() => downloadTemplate('properties-template.csv',
        ['Title', 'Type', 'Status', 'Price', 'Location', 'Bedrooms', 'Bathrooms', 'Area', 'Owner Name', 'Owner Phone', 'Assigned Staff', 'Bank Loan'],
        ['Sunset Apartments 3BHK', 'Apartment', 'For Sale', '12 million', 'Gulshan, Karachi', '3', '2', '1200 sq ft', 'Ahmad Khan', '03001234567', '', 'No'])}><FileSpreadsheet className="w-3.5 h-3.5" />Template</ActionButton>
      <ActionButton onClick={() => fileRef.current?.click()}><ArrowUpToLine className="w-3.5 h-3.5" />Bulk Upload Excel / CSV / RAR</ActionButton>
      <ActionButton onClick={handleExport}><ArrowDownToLine className="w-3.5 h-3.5" />Export</ActionButton>
      <ActionButton onClick={printPage}><Printer className="w-3.5 h-3.5" />Print</ActionButton>
      <ActionButton primary onClick={() => setShowAdd(true)}><Plus className="w-3.5 h-3.5" />Add Property</ActionButton>
    </>} />
    {importMsg && <div className="mt-3 rounded-xl bg-slate-50 px-4 py-2.5 text-xs text-slate-700 flex items-center justify-between"><span>{importMsg}</span><button onClick={() => setImportMsg(null)} className="text-slate-400 hover:text-slate-600"><X className="w-3 h-3" /></button></div>}
    <div className="mt-4 bg-white border border-slate-100 rounded-2xl p-3">
      <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} className="w-full border border-slate-200 rounded-xl py-3 pl-10 pr-3 text-sm outline-none focus:border-slate-400" placeholder="Search property, area, price, or contact phone..." /></div>
      <p className="text-[10px] text-slate-400 mt-2">Search matches contact numbers with or without spaces or punctuation.</p>
    </div>
    <p className="text-xs text-slate-500 mt-4">{filteredProperties.length} properties</p>
    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
      {filteredProperties.map((property) => (
        <div key={property.id} className="bg-white border border-slate-100 rounded-2xl overflow-hidden group relative">
          {(property.image_urls?.[0] || property.image_url)
            ? <button
              type="button"
              onClick={() => setPreviewImages({
                images: property.image_urls?.length ? property.image_urls : [property.image_url!],
                title: property.title,
              })}
              aria-label={`Open photos for ${property.title}`}
              className="block w-full cursor-zoom-in"
            >
              <img src={property.image_urls?.[0] || property.image_url || ''} alt={property.title} className="w-full h-36 object-cover" />
            </button>
            : property.video_url
              ? <video src={property.video_url} muted autoPlay loop playsInline preload="metadata" aria-label={`${property.title} video`} className="w-full h-36 object-cover" />
              : <div className="w-full h-36 bg-slate-100 flex items-center justify-center text-slate-400 text-xs">No image</div>}
          {property.video_url && <div className="absolute top-2 right-2 bg-black/60 rounded-lg px-1.5 py-1 flex items-center gap-1"><FileVideo className="w-3 h-3 text-white" /><span className="text-[9px] text-white font-semibold">Video</span></div>}
          <div className="p-4">
            <div className="flex justify-between gap-2"><h3 className="text-sm font-semibold text-slate-900 line-clamp-1">{property.title}</h3>{user?.isOwner && !property.approved && <Badge tone="orange">Pending</Badge>}</div>
            <p className="text-xs text-slate-500 mt-2">{property.location || '—'}</p>
            {property.bank_loan && <span className="inline-flex mt-2 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700">Bank Loan Available</span>}
            {property.assigned_staff && (
              <p className="mt-1 text-[10px] text-slate-500">
                Assigned to {property.assigned_staff.full_name || 'Unnamed staff'}
                {property.assigned_staff.phone ? ` · ${property.assigned_staff.phone}` : ''}
              </p>
            )}
            <div className="flex justify-between mt-4 text-xs"><span className="font-semibold text-slate-800">{property.price || '—'}</span><span className="text-slate-400">{property.area || ''}</span></div>
            <div className="flex gap-1.5 mt-3 pt-3 border-t border-slate-100">
              <button onClick={() => setSelectedProperty(property)} className="flex-1 flex items-center justify-center gap-1 border border-slate-200 rounded-lg py-1.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50"><Eye className="w-3 h-3" />View</button>
              <button onClick={() => setSelectedProperty(property)} className="flex items-center justify-center gap-1 border border-slate-200 rounded-lg px-2.5 py-1.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50"><Pencil className="w-3 h-3" /></button>
              {user?.isOwner && <button onClick={() => setConfirmDelete(property.id)} className="flex items-center justify-center gap-1 border border-red-200 rounded-lg px-2.5 py-1.5 text-[10px] font-semibold text-red-500 hover:bg-red-50"><Trash2 className="w-3 h-3" /></button>}
            </div>
          </div>
        </div>
      ))}
    </div>
    {filteredProperties.length === 0 && <div className="mt-5 bg-white rounded-2xl border border-slate-100 p-8 text-center text-sm text-slate-400">{properties.length === 0 ? 'No properties yet. Add one to get started.' : 'No properties match your search.'}</div>}
    {showAdd && <PropertyFormModal onClose={() => setShowAdd(false)} onSave={handleAdd} />}
    {selectedProperty && <PropertyDetailDrawer property={selectedProperty} onClose={() => setSelectedProperty(null)} onSave={savePropertyEdit} onDelete={deleteProperty} confirmDelete={confirmDelete === selectedProperty.id} onConfirmDelete={() => setConfirmDelete(selectedProperty.id)} />}
    {previewImages && (
      <PropertyImageLightbox
        images={previewImages.images}
        initialIndex={0}
        title={previewImages.title}
        onClose={() => setPreviewImages(null)}
      />
    )}
    {confirmDelete && !selectedProperty && (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setConfirmDelete(null)}>
        <div className="bg-white rounded-2xl max-w-sm w-full p-6" onClick={(e) => e.stopPropagation()}>
          <p className="text-sm font-semibold text-slate-900">Delete this property?</p>
          <p className="text-xs text-slate-500 mt-1">This action cannot be undone.</p>
          <div className="flex gap-2 mt-4">
            <button onClick={() => deleteProperty(confirmDelete)} className="bg-red-500 text-white font-semibold py-2 px-4 rounded-xl text-xs">Yes, delete</button>
            <button onClick={() => setConfirmDelete(null)} className="border border-slate-200 text-slate-600 font-semibold py-2 px-4 rounded-xl text-xs">Cancel</button>
          </div>
        </div>
      </div>
    )}
  </div>;
}

function PropertyFormModal({ onClose, onSave }: { onClose: () => void; onSave: (data: PropertyFormData) => Promise<void> }) {
  const [form, setForm] = useState<Omit<PropertyFormData, 'images'>>({ title: '', type: 'Apartment', status: 'For Sale', price: '', location: '', bedrooms: '0', bathrooms: '0', area: '', video_url: '', assigned_staff_id: '', owner_name: '', owner_phone: '', bank_loan: false });
  const [images, setImages] = useState<{ file: File; preview: string }[]>([]);
  const imagePreviewUrls = useRef<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [staff, setStaff] = useState<PropertyStaffOption[]>([]);
  const [staffError, setStaffError] = useState('');

  useEffect(() => () => {
    imagePreviewUrls.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  useEffect(() => {
    supabase.from('profiles').select('id, full_name, phone, role')
      .neq('role', 'owner').order('full_name')
      .then(({ data, error }) => {
        if (error) setStaffError(`Could not load staff: ${error.message}`);
        else setStaff((data || []) as PropertyStaffOption[]);
      });
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setSaveError('');
    try {
      await onSave({ ...form, images: images.map(({ file }) => file) });
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not save property. Please try again.');
      setSaving(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const nextImages = files.map((file) => ({ file, preview: URL.createObjectURL(file) }));
    imagePreviewUrls.current.push(...nextImages.map(({ preview }) => preview));
    setImages((current) => [...current, ...nextImages]);
    if (e.target) e.target.value = '';
  };
  const removeImage = (index: number) => {
    const image = images[index];
    if (!image) return;
    URL.revokeObjectURL(image.preview);
    imagePreviewUrls.current = imagePreviewUrls.current.filter((url) => url !== image.preview);
    setImages((current) => current.filter((_, currentIndex) => currentIndex !== index));
  };
  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const url = await uploadPropertyMedia(file, 'video');
    if (url) setForm({ ...form, video_url: url });
    setUploading(false);
    if (e.target) e.target.value = '';
  };

  return <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
    <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100"><h2 className="text-lg font-bold text-slate-900">Add New Property</h2><button onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button></div>
      <form className="p-6 space-y-4" onSubmit={handleSubmit}>
        {staffError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{staffError}</p>}
        {saveError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{saveError}</p>}
        <input required placeholder="Property title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
        <div className="grid grid-cols-2 gap-4">
          <label className="block text-xs font-semibold text-slate-600">Property Type
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="mt-1 w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm">{['Apartment', 'House', 'Flat', 'Villa', 'Office', 'Land', 'Shop'].map((type) => <option key={type}>{type}</option>)}</select>
          </label>
          <label className="block text-xs font-semibold text-slate-600">Purpose
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="mt-1 w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm">{['For Sale', 'For Rent'].map((purpose) => <option key={purpose}>{purpose}</option>)}</select>
          </label>
        </div>
        <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-700">
          <input type="checkbox" checked={form.bank_loan} onChange={(e) => setForm({ ...form, bank_loan: e.target.checked })} className="h-4 w-4 accent-slate-700" />
          Bank Loan Available
        </label>
        <input placeholder="Location (e.g. DHA, Karachi)" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
        <div className="grid grid-cols-2 gap-4">
          <select value={form.assigned_staff_id} onChange={(e) => setForm({ ...form, assigned_staff_id: e.target.value })} className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm">
            <option value="">Select staff member (optional)</option>
            {staff.map((member) => <option key={member.id} value={member.id}>{member.full_name || 'Unnamed staff'}{member.phone ? ` · ${member.phone}` : ''}</option>)}
          </select>
          <input type="tel" placeholder="Owner / contact phone" value={form.owner_phone} onChange={(e) => setForm({ ...form, owner_phone: e.target.value })} className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
        </div>
        <input placeholder="Owner name" value={form.owner_name} onChange={(e) => setForm({ ...form, owner_name: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <input placeholder="Price" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
          <input type="number" min="0" placeholder="Bedrooms" value={form.bedrooms} onChange={(e) => setForm({ ...form, bedrooms: e.target.value })} className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
          <input type="number" min="0" placeholder="Bathrooms" value={form.bathrooms} onChange={(e) => setForm({ ...form, bathrooms: e.target.value })} className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
          <input placeholder="Area" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
        </div>
        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-600">Property Photos</label>
          <div className="grid grid-cols-3 gap-2">
            {images.map((image, index) => (
              <div key={image.preview} className="relative">
                <img src={image.preview} alt={`Property photo ${index + 1}`} className="h-24 w-full rounded-lg object-cover" />
                {index === 0 && <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 py-0.5 text-[9px] text-white">Cover</span>}
                <button type="button" onClick={() => removeImage(index)} aria-label={`Remove photo ${index + 1}`} className="absolute right-1 top-1 rounded bg-black/60 p-1 text-white"><X className="h-3 w-3" /></button>
              </div>
            ))}
            <label className="flex h-24 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-200 text-slate-400 hover:bg-slate-50">
              <Upload className="h-5 w-5" />
              <span className="mt-1 text-[10px]">{images.length ? 'Add photos' : 'Upload photos'}</span>
              <input type="file" accept="image/*" multiple className="hidden" disabled={uploading || saving} onChange={handleImageUpload} />
            </label>
          </div>
          <p className="text-[10px] text-slate-400">You can select multiple photos. The first photo is used as the cover.</p>
        </div>
        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-600">Property Video (optional)</label>
          {form.video_url ? <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2"><video src={form.video_url} controls className="max-h-40 w-full rounded-lg" /><button type="button" onClick={() => setForm({ ...form, video_url: '' })} className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"><X className="h-3.5 w-3.5" />Remove video</button></div> : <label className="flex flex-col items-center justify-center w-full h-20 rounded-xl border-2 border-dashed border-slate-200 cursor-pointer hover:bg-slate-50"><FileVideo className="w-5 h-5 text-slate-400" /><span className="text-xs text-slate-400 mt-1">{uploading ? 'Uploading...' : 'Upload video'}</span><input type="file" accept="video/*" className="hidden" disabled={uploading} onChange={handleVideoUpload} /></label>}
        </div>
        <button type="submit" disabled={uploading || saving} className="w-full bg-slate-800 hover:bg-slate-900 text-white font-semibold py-3 rounded-xl disabled:opacity-50">{saving ? 'Saving...' : uploading ? 'Uploading...' : 'Add Property'}</button>
      </form>
    </div>
  </div>;
}

function PropertyDetailDrawer({ property, onClose, onSave, onDelete, confirmDelete, onConfirmDelete }: {
  property: Property;
  onClose: () => void;
  onSave: (id: string, data: Partial<Property>) => Promise<void>;
  onDelete: (id: string) => void;
  confirmDelete: boolean;
  onConfirmDelete: () => void;
}) {
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const [staff, setStaff] = useState<PropertyStaffOption[]>([]);
  const [staffError, setStaffError] = useState('');
  const [form, setForm] = useState({
    title: property.title,
    property_type: property.property_type,
    status: property.status,
    price: property.price || '',
    location: property.location || '',
    assigned_staff_id: property.assigned_staff_id || '',
    owner_name: property.owner_name || '',
    owner_phone: property.owner_phone || '',
    bank_loan: property.bank_loan ?? false,
    bedrooms: String(property.bedrooms),
    bathrooms: String(property.bathrooms),
    area: property.area || '',
    video_url: property.video_url || '',
  });
  const [uploading, setUploading] = useState(false);
  const [newImages, setNewImages] = useState<PropertyPhotoPreview[]>([]);
  const [removedImageUrls, setRemovedImageUrls] = useState<string[]>([]);
  const [photoError, setPhotoError] = useState('');
  const photoPreviewUrls = useRef<string[]>([]);
  const existingImageUrls = property.image_urls?.length
    ? property.image_urls
    : property.image_url ? [property.image_url] : [];
  const visibleExistingImageUrls = existingImageUrls.filter((url) => !removedImageUrls.includes(url));
  const [selectedImageIndex, setSelectedImageIndex] = useState<number | null>(null);

  useEffect(() => () => {
    photoPreviewUrls.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  useEffect(() => {
    supabase.from('profiles').select('id, full_name, phone, role')
      .order('full_name')
      .then(({ data, error }) => {
        if (error) setStaffError(`Could not load staff: ${error.message}`);
        else setStaff((data || []) as PropertyStaffOption[]);
      });
  }, []);

  const handleImageSelection = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const addedImages = files.map((file) => ({ file, preview: URL.createObjectURL(file) }));
    photoPreviewUrls.current.push(...addedImages.map(({ preview }) => preview));
    setNewImages((current) => [...current, ...addedImages]);
    if (e.target) e.target.value = '';
  };
  const removeNewImage = (index: number) => {
    const image = newImages[index];
    if (!image) return;
    URL.revokeObjectURL(image.preview);
    photoPreviewUrls.current = photoPreviewUrls.current.filter((url) => url !== image.preview);
    setNewImages((current) => current.filter((_, currentIndex) => currentIndex !== index));
  };
  const toggleExistingImageRemoval = (url: string) => {
    setRemovedImageUrls((current) => current.includes(url)
      ? current.filter((removedUrl) => removedUrl !== url)
      : [...current, url]);
  };
  const cancelEditing = () => {
    newImages.forEach(({ preview }) => URL.revokeObjectURL(preview));
    photoPreviewUrls.current = [];
    setNewImages([]);
    setRemovedImageUrls([]);
    setPhotoError('');
    setEditing(false);
  };
  const handleEditSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setUploading(true);
    setPhotoError('');
    let uploadedUrls: string[] = [];
    try {
      uploadedUrls = await uploadPropertyPhotos(newImages.map(({ file }) => file));
      const imageUrls = [...visibleExistingImageUrls, ...uploadedUrls];
      const updateData: Partial<Property> = {
        title: form.title,
        property_type: form.property_type,
        status: form.status,
        price: form.price || null,
        location: form.location || null,
        bedrooms: parseInt(form.bedrooms) || 0,
        bathrooms: parseInt(form.bathrooms) || 0,
        area: form.area || null,
        image_url: imageUrls[0] || null,
        video_url: form.video_url || null,
        assigned_staff_id: form.assigned_staff_id || null,
        owner_name: form.owner_name.trim() || null,
        owner_phone: form.owner_phone.trim() || null,
        bank_loan: form.bank_loan,
      };
      if (property.image_urls !== undefined || uploadedUrls.length > 0 || removedImageUrls.length > 0) {
        updateData.image_urls = imageUrls;
      }
      await onSave(property.id, updateData);
    } catch (error) {
      if (uploadedUrls.length > 0) {
        try {
          await removePropertyPhotoUploads(uploadedUrls);
        } catch (cleanupError) {
          console.error('Failed to clean up property photo uploads', cleanupError);
        }
      }
      setPhotoError(error instanceof Error ? error.message : 'Could not save property. Please try again.');
      setUploading(false);
    }
  };
  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const url = await uploadPropertyMedia(file, 'video');
    if (url) setForm({ ...form, video_url: url });
    setUploading(false);
    if (e.target) e.target.value = '';
  };

  return <>
  <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={onClose}>
    <div className="bg-white w-full max-w-md h-full overflow-y-auto" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
        <h2 className="text-lg font-bold text-slate-900">Property Details</h2>
        <button onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button>
      </div>
      <div className="p-6 space-y-5">
        {!editing ? (
          <>
            {(property.image_urls?.length ? property.image_urls : property.image_url ? [property.image_url] : []).length > 0
              ? <div className="grid grid-cols-2 gap-2">
                {(property.image_urls?.length ? property.image_urls : [property.image_url!]).map((url, index) => (
                  <button key={url} type="button" onClick={() => setSelectedImageIndex(index)} aria-label={`Open ${property.title} photo ${index + 1}`} className="block w-full cursor-zoom-in">
                    <img src={url} alt={`${property.title} photo ${index + 1}`} className="h-36 w-full rounded-xl object-cover" />
                  </button>
                ))}
              </div>
              : <div className="w-full h-48 bg-slate-100 rounded-xl flex items-center justify-center text-slate-400 text-sm">No image</div>}
            {property.video_url && <video src={property.video_url} controls className="w-full mt-2 rounded-xl" />}
            <h3 className="text-base font-semibold text-slate-900">{property.title}</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div><p className="text-[10px] uppercase text-slate-400">Type</p><p className="mt-1 text-slate-700">{property.property_type}</p></div>
              <div><p className="text-[10px] uppercase text-slate-400">Status</p><p className="mt-1 text-slate-700">{property.status}</p></div>
              <div><p className="text-[10px] uppercase text-slate-400">Price</p><p className="mt-1 text-slate-700">{property.price || '—'}</p></div>
              <div><p className="text-[10px] uppercase text-slate-400">Location</p><p className="mt-1 text-slate-700">{property.location || '—'}</p></div>
              <div><p className="text-[10px] uppercase text-slate-400">Bedrooms</p><p className="mt-1 text-slate-700">{property.bedrooms}</p></div>
              <div><p className="text-[10px] uppercase text-slate-400">Bathrooms</p><p className="mt-1 text-slate-700">{property.bathrooms}</p></div>
              <div><p className="text-[10px] uppercase text-slate-400">Area</p><p className="mt-1 text-slate-700">{property.area || '—'}</p></div>
              <div><p className="text-[10px] uppercase text-slate-400">Assigned staff</p><p className="mt-1 text-slate-700">{property.assigned_staff?.full_name || '—'}</p>{property.assigned_staff?.phone && <a href={`tel:${property.assigned_staff.phone.replace(/[^\d+]/g, '')}`} className="text-blue-600 hover:underline">{property.assigned_staff.phone}</a>}</div>
              <div><p className="text-[10px] uppercase text-slate-400">Owner name</p><p className="mt-1 text-slate-700">{property.owner_name || '—'}</p></div>
              <div><p className="text-[10px] uppercase text-slate-400">Owner / contact phone</p>{property.owner_phone ? <a href={`tel:${property.owner_phone.replace(/[^\d+]/g, '')}`} className="mt-1 block text-blue-600 hover:underline">{property.owner_phone}</a> : <p className="mt-1 text-slate-700">—</p>}</div>
              <div><p className="text-[10px] uppercase text-slate-400">Bank loan</p><p className="mt-1 text-slate-700">{property.bank_loan ? 'Available' : 'Not available'}</p></div>
            </div>
            <div className="flex gap-2 pt-2 border-t border-slate-100">
              <button onClick={() => setEditing(true)} className="flex-1 flex items-center justify-center gap-1.5 border border-slate-200 rounded-xl py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"><Pencil className="w-3.5 h-3.5" />Edit</button>
              {user?.isOwner && <button onClick={onConfirmDelete} className="flex items-center justify-center gap-1.5 border border-red-200 text-red-500 rounded-xl px-4 py-2.5 text-xs font-semibold hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" />Delete</button>}
            </div>
          </>
        ) : (
          <form className="space-y-4" onSubmit={handleEditSubmit}>
            {staffError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{staffError}</p>}
            {photoError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{photoError}</p>}
            <input placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <select value={form.property_type} onChange={(e) => setForm({ ...form, property_type: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm">{['Apartment', 'House', 'Villa', 'Office', 'Land', 'Shop'].map((t) => <option key={t}>{t}</option>)}</select>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm">{['For Sale', 'For Rent'].map((s) => <option key={s}>{s}</option>)}</select>
            </div>
            <input placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <select value={form.assigned_staff_id} onChange={(e) => setForm({ ...form, assigned_staff_id: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm">
                <option value="">Select staff member (optional)</option>
                {staff.map((member) => <option key={member.id} value={member.id}>{member.full_name || 'Unnamed staff'}{member.phone ? ` · ${member.phone}` : ''}</option>)}
              </select>
              <input type="tel" placeholder="Owner / contact phone" value={form.owner_phone} onChange={(e) => setForm({ ...form, owner_phone: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
            </div>
            <input placeholder="Owner name" value={form.owner_name} onChange={(e) => setForm({ ...form, owner_name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-3 text-sm text-slate-700">
              <input type="checkbox" checked={form.bank_loan} onChange={(e) => setForm({ ...form, bank_loan: e.target.checked })} className="h-4 w-4 accent-slate-700" />
              Bank loan available
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <input placeholder="Price" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
              <input type="number" min="0" placeholder="Bedrooms" value={form.bedrooms} onChange={(e) => setForm({ ...form, bedrooms: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
              <input type="number" min="0" placeholder="Bathrooms" value={form.bathrooms} onChange={(e) => setForm({ ...form, bathrooms: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
              <input placeholder="Area" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-600">Property Photos</label>
              <div className="grid grid-cols-3 gap-2">
                {existingImageUrls.map((url, index) => (
                  removedImageUrls.includes(url)
                    ? <div key={`${index}-${url}`} className="flex h-24 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 bg-slate-50 text-[10px] text-slate-500">
                      <span>Marked for removal</span>
                      <button type="button" onClick={() => toggleExistingImageRemoval(url)} className="font-semibold text-blue-600 hover:underline">Undo</button>
                    </div>
                    : <div key={`${index}-${url}`} className="relative">
                      <img src={url} alt={`${property.title} photo ${index + 1}`} className="h-24 w-full rounded-lg object-cover" />
                      {visibleExistingImageUrls[0] === url && <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 py-0.5 text-[9px] text-white">Cover</span>}
                      <button type="button" onClick={() => toggleExistingImageRemoval(url)} aria-label={`Remove existing photo ${index + 1}`} title="Remove photo" className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-white shadow hover:bg-red-700"><X className="h-3.5 w-3.5" /></button>
                    </div>
                ))}
                {newImages.map((image, index) => (
                  <div key={image.preview} className="relative">
                    <img src={image.preview} alt={`New property photo ${index + 1}`} className="h-24 w-full rounded-lg object-cover" />
                    <button type="button" onClick={() => removeNewImage(index)} aria-label={`Remove new photo ${index + 1}`} title="Remove photo" className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-white shadow hover:bg-red-700"><X className="h-3.5 w-3.5" /></button>
                  </div>
                ))}
                <label className="flex h-24 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-200 text-slate-400 hover:bg-slate-50">
                  <Upload className="h-5 w-5" />
                  <span className="mt-1 text-[10px]">Add photos</span>
                  <input type="file" accept="image/*" multiple className="hidden" disabled={uploading} onChange={handleImageSelection} />
                </label>
              </div>
              <p className="text-[10px] text-slate-400">Use the red cross to remove a photo. Changes apply when you save.</p>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-600">Property Video (optional)</label>
              {form.video_url ? <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2"><video src={form.video_url} controls className="max-h-40 w-full rounded-lg" /><button type="button" onClick={() => setForm({ ...form, video_url: '' })} className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"><X className="h-3.5 w-3.5" />Remove video</button></div> : <label className="flex flex-col items-center justify-center w-full h-20 rounded-xl border-2 border-dashed border-slate-200 cursor-pointer hover:bg-slate-50"><FileVideo className="w-5 h-5 text-slate-400" /><span className="text-xs text-slate-400 mt-1">{uploading ? 'Uploading...' : 'Upload video'}</span><input type="file" accept="video/*" className="hidden" disabled={uploading} onChange={handleVideoUpload} /></label>}
            </div>
            <div className="flex gap-2">
              <button type="submit" disabled={uploading} className="flex-1 bg-slate-800 text-white font-semibold py-2.5 rounded-xl text-sm disabled:opacity-50">{uploading ? 'Saving...' : 'Save'}</button>
              <button type="button" disabled={uploading} onClick={cancelEditing} className="border border-slate-200 text-slate-600 font-semibold py-2.5 px-4 rounded-xl text-sm disabled:opacity-50">Cancel</button>
            </div>
          </form>
        )}
        {confirmDelete && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4">
            <p className="text-sm font-semibold text-red-700">Delete this property?</p>
            <p className="text-xs text-red-600 mt-1">This action cannot be undone.</p>
            <div className="flex gap-2 mt-3">
              <button onClick={() => onDelete(property.id)} className="bg-red-500 text-white font-semibold py-2 px-4 rounded-xl text-xs">Yes, delete</button>
              <button onClick={onClose} className="border border-slate-200 text-slate-600 font-semibold py-2 px-4 rounded-xl text-xs">Cancel</button>
            </div>
          </div>
        )}
      </div>
    </div>
  </div>
  {selectedImageIndex !== null && (
    <PropertyImageLightbox
      images={visibleExistingImageUrls}
      initialIndex={selectedImageIndex}
      title={property.title}
      onClose={() => setSelectedImageIndex(null)}
    />
  )}
  </>;
}
