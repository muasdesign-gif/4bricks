import { useEffect, useState, useMemo, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/context/ToastContext';
import { PageHeader, LoadingState, ErrorState, EmptyState } from '@/components/ui';
import { Modal, ConfirmDialog } from '@/components/Modal';
import { normalizePhone } from '@/lib/format';
import { matchesSearchFieldsInSameField } from '@/lib/search';
import { UserCircle, Plus, Search, Edit, Trash2, Archive, X } from 'lucide-react';
import type { Agent } from '@/types';

export function AgentsPage() {
  const { profile } = useAuth();
  const isCeo = profile?.role === 'ceo';
  const { toast } = useToast();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Agent | null>(null);
  const [showDelete, setShowDelete] = useState<Agent | null>(null);
  const [page, setPage] = useState(0);
  const pageSize = 20;

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('agents')
      .select('*')
      .is('deleted_at', null)
      .order('created_at', { ascending: false });
    if (error) setError(error.message);
    else setAgents((data || []) as Agent[]);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const areas = useMemo(() => [...new Set(agents.map((a) => a.area).filter(Boolean))] as string[], [agents]);
  const filtered = useMemo(() => {
    return agents.filter((a) => {
      const matchSearch = matchesSearchFieldsInSameField(
        [a.id, a.agent_code, a.name, a.agency, a.area, a.phone, a.alt_phone, a.source, a.notes],
        search,
      );
      const matchArea = !areaFilter || a.area === areaFilter;
      return matchSearch && matchArea;
    });
  }, [agents, search, areaFilter]);

  const paginated = filtered.slice(page * pageSize, (page + 1) * pageSize);

  async function handleSave(formData: Partial<Agent>) {
    try {
      if (editing) {
        await supabase.from('agents').update({ ...formData, phone: normalizePhone(formData.phone || ''), updated_at: new Date().toISOString() }).eq('id', editing.id);
        toast('Agent updated', 'success');
      } else {
        const { data: codeData } = await supabase.rpc('generate_agent_code');
        await supabase.from('agents').insert({
          ...formData,
          agent_code: codeData || `AGT-${Date.now()}`,
          phone: normalizePhone(formData.phone || ''),
          created_by: profile?.id,
        });
        toast('Agent added', 'success');
      }
      setShowForm(false);
      setEditing(null);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  async function handleDelete(agent: Agent) {
    await supabase.from('agents').update({ deleted_at: new Date().toISOString(), deleted_by: profile?.id }).eq('id', agent.id);
    await supabase.from('trash_items').insert({ record_type: 'agent', record_id: agent.id, record_name: agent.name, deleted_by: profile?.id });
    toast('Agent archived', 'success');
    setShowDelete(null);
    load();
  }

  async function toggleArchive(agent: Agent) {
    await supabase.from('agents').update({ archived: !agent.archived, updated_at: new Date().toISOString() }).eq('id', agent.id);
    load();
  }

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agent Directory"
        subtitle="Karachi real estate agents — read-only for staff"
        actions={isCeo && <button onClick={() => { setEditing(null); setShowForm(true); }} className="btn-gold"><Plus size={18} /> Add Agent</button>}
      />

      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <form className="flex-1 flex" role="search" onSubmit={(event) => { event.preventDefault(); setSearch(search.trim()); setPage(0); }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-400" size={18} />
            <input
              className="input pl-10 pr-10 rounded-r-none"
              aria-label="Search agents"
              placeholder="Search agents by name, area, phone, or ID..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            />
            {search && (
              <button type="button" aria-label="Clear search" onClick={() => { setSearch(''); setPage(0); }} className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-400 hover:text-brand-700">
                <X size={16} />
              </button>
            )}
          </div>
          <button type="submit" aria-label="Search" className="flex items-center justify-center gap-2 rounded-r-full border border-brand-200 bg-brand-50 px-4 text-brand-700 hover:bg-brand-100">
            <Search size={18} />
            <span className="hidden sm:inline">Search</span>
          </button>
        </form>
        <select className="input sm:w-44" value={areaFilter} onChange={(e) => { setAreaFilter(e.target.value); setPage(0); }}>
          <option value="">All areas</option>
          {areas.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        {(search || areaFilter) && (
          <button type="button" onClick={() => { setSearch(''); setAreaFilter(''); setPage(0); }} className="btn-secondary whitespace-nowrap">
            Clear filters
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={UserCircle} title="No agents found" message={search ? `No agents match "${search}". Try another name, area, phone, or ID.` : 'Adjust filters or add a new agent.'} />
      ) : (
        <>
          <p className="text-sm text-brand-400">{filtered.length} agent{filtered.length === 1 ? '' : 's'} found</p>
          <div className="card overflow-hidden hidden md:block">
            <table className="w-full text-sm">
              <thead className="bg-brand-50 text-brand-600 text-left">
                <tr>
                  <th className="px-4 py-3 font-semibold">Code</th>
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Agency</th>
                  <th className="px-4 py-3 font-semibold">Area</th>
                  <th className="px-4 py-3 font-semibold">Phone</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  {isCeo && <th className="px-4 py-3 font-semibold text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-50">
                {paginated.map((agent) => (
                  <tr key={agent.id} className="table-row-hover">
                    <td className="px-4 py-3 font-mono text-xs text-brand-500">{agent.agent_code}</td>
                    <td className="px-4 py-3 font-medium text-brand-800">{agent.name}</td>
                    <td className="px-4 py-3 text-brand-600">{agent.agency || '-'}</td>
                    <td className="px-4 py-3 text-brand-600">{agent.area || '-'}</td>
                    <td className="px-4 py-3 text-brand-600">{agent.phone}</td>
                    <td className="px-4 py-3">{agent.archived ? <span className="badge-neutral badge">Archived</span> : <span className="badge-success badge">Active</span>}</td>
                    {isCeo && (
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1">
                          <button onClick={() => toggleArchive(agent)} className="btn-ghost p-1.5" title={agent.archived ? 'Unarchive' : 'Archive'}><Archive size={16} /></button>
                          <button onClick={() => { setEditing(agent); setShowForm(true); }} className="btn-ghost p-1.5" title="Edit"><Edit size={16} /></button>
                          <button onClick={() => setShowDelete(agent)} className="btn-ghost p-1.5 text-error-500" title="Delete"><Trash2 size={16} /></button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden space-y-3">
            {paginated.map((agent) => (
              <div key={agent.id} className="card p-4">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <p className="font-medium text-brand-800">{agent.name}</p>
                    <p className="text-xs text-brand-400 font-mono">{agent.agent_code}</p>
                  </div>
                  {agent.archived ? <span className="badge-neutral badge">Archived</span> : <span className="badge-success badge">Active</span>}
                </div>
                <p className="text-sm text-brand-600">{agent.agency || '-'} · {agent.area || '-'}</p>
                <p className="text-sm text-brand-600">{agent.phone}</p>
                {isCeo && (
                  <div className="flex gap-2 mt-3">
                    <button onClick={() => { setEditing(agent); setShowForm(true); }} className="btn-secondary text-sm"><Edit size={14} /> Edit</button>
                    <button onClick={() => setShowDelete(agent)} className="btn-ghost text-sm text-error-500"><Trash2 size={14} /></button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {filtered.length > pageSize && (
            <div className="flex items-center justify-between">
              <p className="text-sm text-brand-400">Showing {page * pageSize + 1}-{Math.min((page + 1) * pageSize, filtered.length)} of {filtered.length}</p>
              <div className="flex gap-2">
                <button disabled={page === 0} onClick={() => setPage(page - 1)} className="btn-secondary text-sm">Previous</button>
                <button disabled={(page + 1) * pageSize >= filtered.length} onClick={() => setPage(page + 1)} className="btn-secondary text-sm">Next</button>
              </div>
            </div>
          )}
        </>
      )}

      {showForm && <AgentFormModal agent={editing} onClose={() => { setShowForm(false); setEditing(null); }} onSave={handleSave} />}
      <ConfirmDialog open={!!showDelete} title="Delete agent?" message={`"${showDelete?.name}" will be moved to trash.`} confirmLabel="Delete" danger onConfirm={() => showDelete && handleDelete(showDelete)} onCancel={() => setShowDelete(null)} />
    </div>
  );
}

function AgentFormModal({ agent, onClose, onSave }: { agent: Agent | null; onClose: () => void; onSave: (data: Partial<Agent>) => void }) {
  const [form, setForm] = useState({
    name: agent?.name || '',
    agency: agent?.agency || '',
    area: agent?.area || '',
    phone: agent?.phone || '',
    alt_phone: agent?.alt_phone || '',
    notes: agent?.notes || '',
    source: agent?.source || '',
  });

  return (
    <Modal open onClose={onClose} title={agent ? 'Edit Agent' : 'Add Agent'} size="md">
      <form onSubmit={(e) => { e.preventDefault(); onSave({ ...form, phone: normalizePhone(form.phone), alt_phone: form.alt_phone || null }); }} className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label className="label">Name *</label><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><label className="label">Agency / Company</label><input className="input" value={form.agency} onChange={(e) => setForm({ ...form, agency: e.target.value })} /></div>
          <div><label className="label">Area / Locality</label><input className="input" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} /></div>
          <div><label className="label">Phone *</label><input className="input" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="03XX-XXXXXXX" /></div>
          <div><label className="label">Alternate phone</label><input className="input" value={form.alt_phone} onChange={(e) => setForm({ ...form, alt_phone: e.target.value })} /></div>
          <div><label className="label">Source</label><input className="input" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} /></div>
        </div>
        <div><label className="label">Notes</label><textarea className="input min-h-[60px]" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
        <div className="flex gap-3 justify-end">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" className="btn-primary">{agent ? 'Save' : 'Add Agent'}</button>
        </div>
      </form>
    </Modal>
  );
}
