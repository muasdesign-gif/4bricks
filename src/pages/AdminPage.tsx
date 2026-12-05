import { useState, useRef } from 'react';
import {
  Crown, Users, Home, TrendingUp, CheckCircle2, Clock, UserCheck, UserX,
  AlertCircle, Activity, Building2, Trash2, X, ArrowUpToLine, ArrowDownToLine, FileSpreadsheet, Search,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useLeads, useProperties, useAgents, useProfiles, useSharedContacts } from '@/lib/hooks';
import { parseCSV, exportToCSV, downloadTemplate } from '@/lib/csv';
import { matchesSearchFieldsInSameField } from '@/lib/search';
import type { AdminTab } from '@/types';

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const { leads, reload: reloadLeads } = useLeads();
  const { properties, reload: reloadProperties, setProperties } = useProperties();
  const { agents, reload: reloadAgents } = useAgents();
  const { profiles, reload: reloadProfiles } = useProfiles();
  const { contacts: sharedContacts } = useSharedContacts();
  const [assignModalLead, setAssignModalLead] = useState<typeof leads[0] | null>(null);
  const [selectedAgentId, setSelectedAgentId] = useState('');
  const [showAddAgent, setShowAddAgent] = useState(false);
  const [selectedLeadIds, setSelectedLeadIds] = useState<Set<string>>(new Set());
  const [selectedPropertyIds, setSelectedPropertyIds] = useState<Set<string>>(new Set());
  const [propertySearch, setPropertySearch] = useState('');
  const [bulkMemberId, setBulkMemberId] = useState('');
  const [, setImportMsg] = useState<string | null>(null);
  const leadFileRef = useRef<HTMLInputElement>(null);

  const activeAgents = agents.filter((a) => a.status === 'Active');
  const activeStaff = profiles.filter((profile) => profile.role !== 'owner' && profile.is_active);
  const staffProfiles = profiles.filter((profile) => profile.role !== 'owner');
  const staffEmails = new Set(activeAgents.map((agent) => agent.email?.toLowerCase()).filter(Boolean));
  const assignableMembers = [
    ...activeAgents.map((agent) => ({
      key: `agent:${agent.id}`,
      id: agent.id,
      name: agent.name,
      role: agent.role,
      kind: 'agent' as const,
    })),
    ...activeStaff
      .filter((profile) => !profile.email || !staffEmails.has(profile.email.toLowerCase()))
      .map((profile) => ({
        key: `profile:${profile.id}`,
        id: profile.id,
        name: profile.full_name || profile.email,
        role: 'Staff',
        kind: 'profile' as const,
      })),
  ];
  const pendingProperties = properties.filter((p) => !p.approved);
  const filteredProperties = properties.filter((property) => matchesSearchFieldsInSameField([
    property.title, property.property_type, property.status, property.price || '', property.location || '', property.area || '', String(property.bedrooms), String(property.bathrooms),
    property.owner_name || '', property.owner_phone || '', property.assigned_staff?.phone || '', property.bank_loan ? 'Bank Loan Available' : '',
  ], propertySearch));

  const toggleStaffStatus = async (profileId: string, isActive: boolean) => {
    await supabase.from('profiles').update({ is_active: !isActive }).eq('id', profileId);
    reloadProfiles();
  };

  const deleteStaff = async (profileId: string) => {
    if (!confirm('Delete this staff account?')) return;
    const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-users`;
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ action: 'delete', userId: profileId }),
    });
    if (response.ok) reloadProfiles();
  };

  const approveProperty = async (id: string) => {
    const { error } = await supabase.from('properties').update({ approved: true }).eq('id', id);
    if (error) {
      window.alert(`Could not approve property: ${error.message}`);
      return;
    }
    reloadProperties();
  };

  const updatePropertyStatus = async (id: string, currentStatus: string) => {
    const status = currentStatus.toLowerCase();
    const nextStatus = status === 'available' ? 'rented' : status === 'rented' ? 'sold' : 'available';
    const { error } = await supabase.from('properties').update({ status: nextStatus }).eq('id', id);
    if (error) {
      window.alert(`Could not update property status: ${error.message}`);
      return;
    }
    setProperties((current) => current.map((property) =>
      property.id === id ? { ...property, status: nextStatus } : property
    ));
  };

  const approveProperties = async (ids?: string[]) => {
    const selectedPending = ids
      ? pendingProperties.filter((property) => ids.includes(property.id))
      : pendingProperties;
    if (selectedPending.length === 0) return;

    const confirmationMessage = ids
      ? `Approve ${selectedPending.length} selected pending properties?`
      : `Approve all ${selectedPending.length} pending properties in the inventory?`;
    if (!window.confirm(confirmationMessage)) return;

    let query = supabase.from('properties').update({ approved: true }).eq('approved', false);
    if (ids) query = query.in('id', selectedPending.map((property) => property.id));
    const { data, error } = await query.select('id');
    if (error) {
      window.alert(`Could not approve properties: ${error.message}`);
      return;
    }

    const approvedCount = data?.length ?? 0;
    setSelectedPropertyIds(new Set());
    reloadProperties();
    window.alert(
      approvedCount === selectedPending.length
        ? `Successfully approved ${approvedCount} properties.`
        : `Approved ${approvedCount} of ${selectedPending.length} properties. Some may already have been approved.`,
    );
  };

  const removeProperties = async (ids: string[], confirmationMessage: string) => {
    if (ids.length === 0 || !window.confirm(confirmationMessage)) return;

    let deletedCount = 0;
    for (let index = 0; index < ids.length; index += 100) {
      const batch = ids.slice(index, index + 100);
      const { data: deletedRows, error } = await supabase
        .from('properties')
        .delete()
        .in('id', batch)
        .select('id');
      if (error) {
        setSelectedPropertyIds(new Set());
        reloadProperties();
        window.alert(`Deleted ${deletedCount} of ${ids.length} properties. The remaining properties could not be deleted: ${error.message}`);
        return;
      }
      deletedCount += deletedRows.length;
      if (deletedRows.length !== batch.length) {
        setSelectedPropertyIds(new Set());
        reloadProperties();
        window.alert(`Only ${deletedCount} of ${ids.length} properties were deleted. Some records were not found or your account does not have permission to delete them.`);
        return;
      }
    }

    setSelectedPropertyIds(new Set());
    reloadProperties();
  };

  const assignLead = async () => {
    if (!assignModalLead || !selectedAgentId) return;
    const member = assignableMembers.find((item) => item.key === selectedAgentId);
    if (!member) return;
    const assignment = member.kind === 'profile'
      ? { assigned_to: member.id, assigned_agent_id: null }
      : { assigned_agent_id: member.id, assigned_to: null };
    await supabase.from('leads').update({ ...assignment, assigned_seen_at: null, updated_at: new Date().toISOString() }).eq('id', assignModalLead.id);
    reloadLeads();
    setAssignModalLead(null);
    setSelectedAgentId('');
  };

  const assignSelectedLeads = async () => {
    if (!bulkMemberId || selectedLeadIds.size === 0) return;
    const member = assignableMembers.find((item) => item.key === bulkMemberId);
    if (!member) return;
    const assignment = member.kind === 'profile'
      ? { assigned_to: member.id, assigned_agent_id: null }
      : { assigned_agent_id: member.id, assigned_to: null };
    await Promise.all([...selectedLeadIds].map((leadId) =>
      supabase.from('leads').update({ ...assignment, assigned_seen_at: null, updated_at: new Date().toISOString() }).eq('id', leadId)
    ));
    setSelectedLeadIds(new Set());
    setBulkMemberId('');
    reloadLeads();
  };

  const bulkAssignLeads = async (member: { id: string; kind: 'agent' | 'profile' }, count: number) => {
    const unassigned = leads.filter((l) => !l.assigned_agent_id && !l.assigned_to).slice(0, count);
    if (unassigned.length === 0) return;
    const assignment = member.kind === 'profile'
      ? { assigned_to: member.id, assigned_agent_id: null }
      : { assigned_agent_id: member.id, assigned_to: null };
    await Promise.all(unassigned.map((l) => supabase.from('leads').update({ ...assignment, assigned_seen_at: null, updated_at: new Date().toISOString() }).eq('id', l.id)));
    reloadLeads();
  };

  const handleAddAgent = async (data: { name: string; email: string; phone: string; role: string }) => {
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from('agents').insert({
      name: data.name,
      email: data.email || null,
      phone: data.phone || null,
      role: data.role || 'Agent',
      status: 'Active',
      join_date: new Date().toISOString().split('T')[0],
      created_by: user!.id,
    });
    reloadAgents();
    setShowAddAgent(false);
  };

  const exportLeads = () => {
    exportToCSV('leads-distribution.csv', ['Name', 'Phone', 'Status', 'Assigned Agent'],
      leads.map((l) => [l.name, l.phone, l.status, l.assigned_agent?.name || 'Unassigned']));
  };

  const handleLeadBulkImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const rows = parseCSV(text);
    if (rows.length === 0) { setImportMsg('No valid rows found'); return; }
    const { data: { user } } = await supabase.auth.getUser();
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
    if (error) setImportMsg('Import failed. Check CSV format.');
    else { setImportMsg(`Imported ${toInsert.length} leads successfully`); reloadLeads(); }
    if (leadFileRef.current) leadFileRef.current.value = '';
  };

  const tabs: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Overview', icon: Activity },
    { id: 'agents', label: 'Agent Control', icon: Users },
    { id: 'leads', label: 'Lead Distribution', icon: TrendingUp },
    { id: 'properties', label: 'Property Approval', icon: Home },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-gradient-to-br from-amber-500 to-amber-600 rounded-xl flex items-center justify-center shadow-lg shadow-amber-500/20">
            <Crown className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">CEO Admin Panel</h1>
            <p className="text-gray-500 text-sm mt-0.5">Full control over your entire organization</p>
          </div>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 border border-amber-200 rounded-xl">
          <AlertCircle className="w-4 h-4 text-amber-600" />
          <span className="text-sm font-medium text-amber-700">{pendingProperties.length} properties pending approval</span>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-all ${activeTab === tab.id ? 'bg-slate-800 text-white shadow-sm' : 'bg-white text-gray-600 border border-gray-200 hover:border-gray-300'}`}><Icon className="w-4 h-4" />{tab.label}</button>;
        })}
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              { label: 'Total Leads', value: leads.length, icon: TrendingUp, color: 'blue' },
              { label: 'Active Agents', value: `${activeStaff.length}/${staffProfiles.length}`, icon: UserCheck, color: 'emerald' },
              { label: 'Karachi Contacts', value: sharedContacts.length, icon: Users, color: 'blue' },
              { label: 'Properties', value: properties.length, icon: Building2, color: 'violet' },
              { label: 'Pending Approvals', value: pendingProperties.length, icon: Clock, color: 'amber' },
            ].map((stat) => {
              const Icon = stat.icon;
              const colorMap: Record<string, string> = { emerald: 'bg-emerald-50 text-emerald-600', blue: 'bg-blue-50 text-blue-600', violet: 'bg-violet-50 text-violet-600', amber: 'bg-amber-50 text-amber-600' };
              return <div key={stat.label} className="bg-white rounded-2xl p-5 border border-gray-100"><div className={`w-12 h-12 rounded-xl ${colorMap[stat.color]} flex items-center justify-center mb-4`}><Icon className="w-6 h-6" /></div><p className="text-3xl font-bold text-gray-900">{stat.value}</p><p className="text-sm text-gray-500 mt-1">{stat.label}</p></div>;
            })}
          </div>
          <div className="bg-white rounded-2xl p-6 border border-gray-100">
            <h2 className="text-lg font-bold text-gray-900 mb-5">Agent Overview</h2>
            <div className="space-y-3">{staffProfiles.map((staff) => {
              const staffLeads = leads.filter((l) => l.assigned_to === staff.id || l.assigned_agent_id === staff.id);
              return <div key={staff.id} className="flex items-center gap-3">{staff.avatar_url ? <img src={staff.avatar_url} alt={staff.full_name || ''} className="w-9 h-9 rounded-full object-cover" /> : <div className="w-9 h-9 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold text-slate-600">{(staff.full_name || staff.email).split(' ').map((n) => n[0]).join('').slice(0, 2)}</div>}<div className="flex-1"><p className="text-sm font-medium text-gray-800">{staff.full_name || staff.email}</p><p className="text-xs text-gray-400">{staffLeads.length} leads assigned</p></div><span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${staff.is_active ? 'bg-emerald-50 text-emerald-600' : 'bg-gray-100 text-gray-500'}`}>{staff.is_active ? 'Active' : 'Inactive'}</span></div>;
            })}{staffProfiles.length === 0 && <p className="text-sm text-gray-400">No staff accounts yet. Create staff accounts from the Team page.</p>}</div>
          </div>
        </div>
      )}

      {activeTab === 'agents' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">Karachi Agent Contacts</h2>
              <p className="text-sm text-gray-500 mt-0.5">{sharedContacts.length} shared agent contacts available</p>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-gray-50">
              {sharedContacts.slice(0, 100).map((contact) => (
                <div key={contact.id} className="flex items-center gap-3 px-6 py-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
                    {contact.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-gray-800">{contact.name}</p>
                    <p className="text-xs text-gray-400">{contact.phone || 'No phone'} · {contact.area || 'No area'}</p>
                  </div>
                  {contact.company && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">{contact.company}</span>}
                </div>
              ))}
              {sharedContacts.length === 0 && <div className="p-8 text-center text-sm text-gray-400">No Karachi agent contacts imported yet.</div>}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100"><h2 className="text-lg font-bold text-gray-900">Agent Management</h2><p className="text-sm text-gray-500 mt-0.5">Activate, deactivate, and manage staff accounts with login access.</p></div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead><tr className="border-b border-gray-100 bg-gray-50/50">
                  {['Agent', 'Role', 'Phone', 'Status', 'Control'].map((h) => <th key={h} className={`text-left text-xs font-semibold text-gray-500 uppercase px-6 py-3.5 ${h === 'Control' ? 'text-right' : ''}`}>{h}</th>)}
                </tr></thead>
                <tbody className="divide-y divide-gray-50">{staffProfiles.map((staff) => (
                  <tr key={staff.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4"><div className="flex items-center gap-3">{staff.avatar_url ? <img src={staff.avatar_url} alt={staff.full_name || ''} className="w-10 h-10 rounded-full object-cover" /> : <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold text-slate-600">{(staff.full_name || staff.email).split(' ').map((n) => n[0]).join('').slice(0, 2)}</div>}<div><p className="text-sm font-medium text-gray-800">{staff.full_name || 'Unknown'}</p><p className="text-xs text-gray-400">{staff.email || 'No email'}</p></div></div></td>
                    <td className="px-6 py-4"><span className="text-sm text-gray-600">{staff.role === 'owner' ? 'Owner' : 'Staff / Agent'}</span></td>
                    <td className="px-6 py-4"><span className="text-sm text-gray-600">{staff.phone || '—'}</span></td>
                    <td className="px-6 py-4"><span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${staff.is_active ? 'bg-emerald-50 text-emerald-600' : 'bg-gray-100 text-gray-500'}`}>{staff.is_active ? 'Active' : 'Inactive'}</span></td>
                    <td className="px-6 py-4 text-right"><div className="flex items-center justify-end gap-2"><button onClick={() => toggleStaffStatus(staff.id, staff.is_active)} className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg ${staff.is_active ? 'text-red-500 hover:bg-red-50 border border-red-200' : 'text-emerald-600 hover:bg-emerald-50 border border-emerald-200'}`}>{staff.is_active ? <><UserX className="w-3.5 h-3.5" />Deactivate</> : <><UserCheck className="w-3.5 h-3.5" />Activate</>}</button><button onClick={() => deleteStaff(staff.id)} className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg border border-gray-200"><Trash2 className="w-3.5 h-3.5" /></button></div></td>
                  </tr>
                ))}</tbody>
              </table>
              {staffProfiles.length === 0 && <div className="p-8 text-center text-sm text-gray-400">No staff accounts yet. Create accounts from the Team page.</div>}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'leads' && (
        <div className="space-y-6">
          <div className="flex justify-end gap-2 flex-wrap">
            <input ref={leadFileRef} type="file" className="hidden" onChange={handleLeadBulkImport} />
            <button onClick={() => downloadTemplate('leads-template.csv', ['Name', 'Phone', 'Email', 'Interest', 'Area', 'Budget', 'Source', 'Status', 'Notes'], ['Ahmed Khan', '03001234567', 'ahmed@example.com', '3 Bed Apartment', 'DHA Phase 6', '15 million', 'Website', 'New', 'Interested in corner unit'])} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-white text-gray-600 border border-gray-200 hover:border-gray-300"><FileSpreadsheet className="w-4 h-4" />Template</button>
            <button onClick={() => leadFileRef.current?.click()} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-white text-gray-600 border border-gray-200 hover:border-gray-300"><ArrowUpToLine className="w-4 h-4" />Bulk Upload Leads</button>
            <button onClick={exportLeads} className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-white text-gray-600 border border-gray-200 hover:border-gray-300"><ArrowDownToLine className="w-4 h-4" />Export Leads</button>
          </div>
          {selectedLeadIds.size > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-sky-200 bg-sky-50 p-3">
              <span className="text-xs font-semibold text-sky-800">{selectedLeadIds.size} lead(s) selected</span>
              <select value={bulkMemberId} onChange={(e) => setBulkMemberId(e.target.value)} className="min-w-52 rounded-lg border border-sky-200 bg-white px-3 py-2 text-xs">
                <option value="">Assign selected to...</option>
                {assignableMembers.map((member) => <option key={member.key} value={member.key}>{member.name} — {member.role}</option>)}
              </select>
              <button onClick={assignSelectedLeads} disabled={!bulkMemberId} className="rounded-lg bg-slate-800 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">Assign Selected</button>
              <button onClick={() => setSelectedLeadIds(new Set())} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600">Clear</button>
            </div>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={leads.length > 0 && selectedLeadIds.size === leads.length}
                    onChange={(e) => setSelectedLeadIds(e.target.checked ? new Set(leads.map((lead) => lead.id)) : new Set())}
                    className="h-4 w-4 accent-slate-700"
                  />
                  <div><h2 className="text-lg font-bold text-gray-900">Lead Distribution</h2><p className="text-sm text-gray-500 mt-0.5">Select leads, then assign them together</p></div>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-600">{leads.filter((l) => !l.assigned_agent_id && !l.assigned_to).length} unassigned</span>
              </div>
              <div className="divide-y divide-gray-50 max-h-96 overflow-y-auto">{leads.map((lead) => (
                <div key={lead.id} className="px-6 py-3.5 flex items-center gap-3 hover:bg-gray-50">
                  <input
                    type="checkbox"
                    checked={selectedLeadIds.has(lead.id)}
                    onChange={() => setSelectedLeadIds((current) => {
                      const next = new Set(current);
                      if (next.has(lead.id)) next.delete(lead.id);
                      else next.add(lead.id);
                      return next;
                    })}
                    className="h-4 w-4 accent-slate-700"
                  />
                  <div className="w-9 h-9 rounded-full bg-slate-200 flex items-center justify-center text-xs font-semibold text-slate-600 shrink-0">{lead.name.split(' ').map((n) => n[0]).join('').slice(0, 2)}</div>
                  <div className="flex-1 min-w-0"><p className="text-sm font-medium text-gray-800">{lead.name}</p><p className="text-xs text-gray-400">Assigned: <span className="text-gray-600 font-medium">{lead.assigned_agent?.name || activeStaff.find((profile) => profile.id === lead.assigned_to)?.full_name || 'Unassigned'}</span></p>{(lead.assigned_to || lead.assigned_agent_id) && <p className={`mt-0.5 text-[10px] font-medium ${lead.assigned_seen_at ? 'text-emerald-600' : 'text-amber-600'}`}>{lead.assigned_seen_at ? `Seen by assigned agent · ${new Date(lead.assigned_seen_at).toLocaleString()}` : 'Not seen by assigned agent yet'}</p>}</div>
                  <button onClick={() => {
                    setAssignModalLead(lead);
                    setSelectedAgentId(
                      lead.assigned_agent_id
                        ? `agent:${lead.assigned_agent_id}`
                        : lead.assigned_to
                          ? `profile:${lead.assigned_to}`
                          : ''
                    );
                  }} className="text-xs font-semibold text-slate-600 hover:text-slate-800 px-3 py-1.5 rounded-lg border border-gray-200 hover:border-gray-300 whitespace-nowrap">Reassign</button>
                </div>
              ))}{leads.length === 0 && <div className="p-6 text-center text-sm text-gray-400">No leads yet.</div>}</div>
            </div>
            <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100"><h2 className="text-lg font-bold text-gray-900">Agent Workload</h2><p className="text-sm text-gray-500 mt-0.5">Current distribution and bulk assign</p></div>
              <div className="p-6 space-y-4">{assignableMembers.map((member) => {
                const memberLeads = leads.filter((l) =>
                  member.kind === 'profile'
                    ? l.assigned_to === member.id
                    : l.assigned_agent_id === member.id
                );
                const maxLeads = Math.max(1, ...assignableMembers.map((item) =>
                  leads.filter((l) => item.kind === 'profile' ? l.assigned_to === item.id : l.assigned_agent_id === item.id).length
                ));
                return <div key={member.key}>
                  <div className="flex items-center gap-3 mb-2"><div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold text-slate-600">{member.name.split(' ').map((n) => n[0]).join('').slice(0, 2)}</div><div className="flex-1"><p className="text-sm font-medium text-gray-800">{member.name}</p><p className="text-xs text-gray-400">{memberLeads.length} leads</p></div><span className="text-sm font-bold text-gray-900">{memberLeads.length}</span></div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden mb-2"><div className="h-full bg-gradient-to-r from-slate-700 to-slate-900 rounded-full" style={{ width: `${(memberLeads.length / maxLeads) * 100}%` }} /></div>
                  <div className="flex gap-1.5">
                    <input type="number" min={1} placeholder="Qty" className="w-16 px-2 py-1 text-xs rounded-lg border border-slate-200" onKeyDown={(e) => { if (e.key === 'Enter') { const val = parseInt((e.target as HTMLInputElement).value); if (val > 0) bulkAssignLeads(member, val); (e.target as HTMLInputElement).value = ''; } }} />
                    <button onClick={(e) => { const input = e.currentTarget.previousElementSibling as HTMLInputElement; const val = parseInt(input.value); if (val > 0) bulkAssignLeads(member, val); input.value = ''; }} className="text-xs font-semibold text-slate-600 px-3 py-1 rounded-lg border border-slate-200 hover:bg-slate-50">Assign N</button>
                  </div>
                </div>;
              })}{assignableMembers.length === 0 && <p className="text-sm text-gray-400">No active staff or agents. Create staff accounts or add agents first.</p>}</div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'properties' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-gray-100 p-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                value={propertySearch}
                onChange={(event) => setPropertySearch(event.target.value)}
                className="w-full border border-gray-200 rounded-xl py-3 pl-10 pr-3 text-sm outline-none focus:border-gray-400"
                placeholder="Search property, area, price, or contact phone..."
              />
            </div>
            <p className="text-[10px] text-gray-400 mt-2">Search matches contact numbers with or without spaces or punctuation.</p>
          </div>
          <p className="text-xs text-gray-500 -mt-4">{filteredProperties.length} properties</p>
          <div className="flex justify-end gap-2 flex-wrap">
            <button
              onClick={() => approveProperties([...selectedPropertyIds])}
              disabled={selectedPropertyIds.size === 0 || !pendingProperties.some((property) => selectedPropertyIds.has(property.id))}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
            ><CheckCircle2 className="w-4 h-4" />Approve Selected ({pendingProperties.filter((property) => selectedPropertyIds.has(property.id)).length})</button>
            <button
              onClick={() => approveProperties()}
              disabled={pendingProperties.length === 0}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-emerald-600 text-white border border-emerald-600 hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            ><CheckCircle2 className="w-4 h-4" />Approve All Pending ({pendingProperties.length})</button>
            <button
              onClick={() => removeProperties([...selectedPropertyIds], `Delete ${selectedPropertyIds.size} selected properties? This cannot be undone.`)}
              disabled={selectedPropertyIds.size === 0}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
            ><Trash2 className="w-4 h-4" />Delete Selected ({selectedPropertyIds.size})</button>
            <button
              onClick={() => removeProperties(properties.map((property) => property.id), `Delete all ${properties.length} properties? This cannot be undone.`)}
              disabled={properties.length === 0}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-red-600 text-white border border-red-600 hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            ><Trash2 className="w-4 h-4" />Delete All</button>
          </div>
          <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  aria-label="Select all filtered properties"
                  checked={filteredProperties.length > 0 && filteredProperties.every((property) => selectedPropertyIds.has(property.id))}
                  onChange={(event) => setSelectedPropertyIds((current) => {
                    const next = new Set(current);
                    filteredProperties.forEach((property) => {
                      if (event.target.checked) next.add(property.id);
                      else next.delete(property.id);
                    });
                    return next;
                  })}
                  className="h-4 w-4 accent-slate-700"
                />
                <div><h2 className="text-lg font-bold text-gray-900">Property Approvals</h2><p className="text-sm text-gray-500 mt-0.5">Select properties to approve or delete, or approve all pending listings together</p></div>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-600">{pendingProperties.length} pending</span>
            </div>
            <div className="divide-y divide-gray-50">{filteredProperties.map((prop) => (
              <div key={prop.id} className="px-6 py-4 flex items-center gap-4 hover:bg-gray-50">
                <input
                  type="checkbox"
                  aria-label={`Select ${prop.title}`}
                  checked={selectedPropertyIds.has(prop.id)}
                  onChange={() => setSelectedPropertyIds((current) => {
                    const next = new Set(current);
                    if (next.has(prop.id)) next.delete(prop.id);
                    else next.add(prop.id);
                    return next;
                  })}
                  className="h-4 w-4 shrink-0 accent-slate-700"
                />
                {prop.image_url
                  ? <img src={prop.image_url} alt={prop.title} className="w-16 h-16 rounded-xl object-cover shrink-0" />
                  : prop.video_url
                    ? <video src={prop.video_url} muted autoPlay loop playsInline preload="metadata" aria-label={`${prop.title} video`} className="w-16 h-16 rounded-xl object-cover shrink-0" />
                    : <div className="w-16 h-16 rounded-xl bg-slate-100 flex items-center justify-center shrink-0"><Building2 className="w-6 h-6 text-slate-400" /></div>}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1"><p className="text-sm font-medium text-gray-800 truncate">{prop.title}</p>{prop.approved ? <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600">Approved</span> : <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-600">Pending</span>}</div>
                  <div className="flex items-center gap-3 text-xs text-gray-400"><span>{prop.price || '—'}</span><span>·</span><span>{prop.location || '—'}</span></div>
                  <button
                    onClick={() => updatePropertyStatus(prop.id, prop.status)}
                    aria-label={`Change ${prop.title} status from ${prop.status}`}
                    title="Click to cycle: Available → Rented → Sold → Available"
                    className={`mt-2 text-xs font-semibold px-2.5 py-1 rounded-full capitalize ${
                      prop.status.toLowerCase() === 'available'
                        ? 'bg-green-100 text-green-700'
                        : prop.status.toLowerCase() === 'rented'
                          ? 'bg-blue-100 text-blue-700'
                          : 'bg-red-100 text-red-700'
                    }`}
                  >{prop.status}</button>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {!prop.approved && <button onClick={() => approveProperty(prop.id)} className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 border border-emerald-200 whitespace-nowrap"><CheckCircle2 className="w-3.5 h-3.5" />Approve</button>}
                  <button onClick={() => removeProperties([prop.id], `Delete "${prop.title}"? This cannot be undone.`)} aria-label={`Delete ${prop.title}`} className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))}{filteredProperties.length === 0 && <div className="p-8 text-center text-sm text-gray-400">{properties.length === 0 ? 'No properties yet.' : 'No properties match your search.'}</div>}</div>
          </div>
        </div>
      )}

      {assignModalLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setAssignModalLead(null)}>
          <div className="bg-white rounded-2xl max-w-md w-full" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100"><h2 className="text-lg font-bold text-gray-900">Assign Lead</h2><button onClick={() => setAssignModalLead(null)}><X className="w-5 h-5 text-gray-400" /></button></div>
            <div className="p-6 space-y-4">
              <div className="bg-gray-50 rounded-xl p-4"><p className="text-sm font-medium text-gray-800">{assignModalLead.name}</p><p className="text-xs text-gray-400 mt-0.5">Interest: {assignModalLead.property_interest || '—'}</p></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1.5">Assign to Agent</label>
                <select value={selectedAgentId} onChange={(e) => setSelectedAgentId(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm">
                  <option value="">Select an agent...</option>
                  {assignableMembers.map((member) => (
                    <option key={member.key} value={member.key}>
                      {member.name} — {member.role}
                    </option>
                  ))}
                </select>
              </div>
              <button onClick={assignLead} disabled={!selectedAgentId} className="w-full bg-slate-800 hover:bg-slate-900 text-white font-semibold py-3 rounded-xl disabled:opacity-50">Confirm Assignment</button>
            </div>
          </div>
        </div>
      )}

      {showAddAgent && <AgentFormModal onClose={() => setShowAddAgent(false)} onSave={handleAddAgent} />}
    </div>
  );
}

function AgentFormModal({ onClose, onSave }: { onClose: () => void; onSave: (data: { name: string; email: string; phone: string; role: string }) => void }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', role: 'Agent' });
  return <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
    <div className="bg-white rounded-2xl max-w-md w-full" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100"><h2 className="text-lg font-bold text-gray-900">Add New Agent</h2><button onClick={onClose}><X className="w-5 h-5 text-gray-400" /></button></div>
      <form className="p-6 space-y-4" onSubmit={(e) => { e.preventDefault(); if (form.name) onSave(form); }}>
        <input required placeholder="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm" />
        <div className="grid grid-cols-2 gap-4">
          <input placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm" />
          <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="px-4 py-2.5 rounded-xl border border-slate-200 bg-gray-50 text-sm" />
        </div>
        <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm">
          <option>Agent</option><option>Senior Agent</option><option>Manager</option>
        </select>
        <button type="submit" className="w-full bg-slate-800 hover:bg-slate-900 text-white font-semibold py-3 rounded-xl">Add Agent</button>
      </form>
    </div>
  </div>;
}
