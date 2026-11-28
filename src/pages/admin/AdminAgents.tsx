import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Edit, Trash2, Users } from 'lucide-react'
import AdminLayout from '../../components/AdminLayout'
import { supabase } from '../../lib/supabase'
import { Agent } from '../../types'

export default function AdminAgents() {
  const [agents, setAgents] = useState<Agent[]>([])
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState<string | null>(null)

  useEffect(() => { fetchAgents() }, [])

  async function fetchAgents() {
    setLoading(true)
    const { data } = await supabase.from('agents').select('*').order('sort_order').order('created_at', { ascending: false })
    setAgents(data ?? [])
    setLoading(false)
  }

  const handleDelete = async (id: string, imageUrl: string) => {
    if (!confirm('Delete this agent? This cannot be undone.')) return
    setDeleting(id)
    if (imageUrl) {
      const path = imageUrl.split('/agent-images/')[1]
      if (path) await supabase.storage.from('agent-images').remove([path])
    }
    await supabase.from('agents').delete().eq('id', id)
    setAgents(prev => prev.filter(a => a.id !== id))
    setDeleting(null)
  }

  return (
    <AdminLayout title="Agents">
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-gray-500">{agents.length} agent{agents.length !== 1 ? 's' : ''}</p>
        <Link to="/admin/agents/add" className="btn-gold text-sm py-2.5 px-5 flex items-center gap-1.5">
          <Plus size={15}/>Add Agent
        </Link>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-4">{[...Array(4)].map((_,i) => <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse"/>)}</div>
        ) : agents.length === 0 ? (
          <div className="py-20 text-center">
            <Users size={40} className="mx-auto text-gray-300 mb-4"/>
            <p className="text-gray-400 mb-4">No agents added yet</p>
            <Link to="/admin/agents/add" className="btn-gold text-sm py-2.5 px-5 inline-flex items-center gap-1.5"><Plus size={15}/>Add First Agent</Link>
          </div>
        ) : (
          <>
            <div className="hidden md:grid grid-cols-12 gap-4 px-6 py-3 bg-gray-50 border-b border-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wider">
              <div className="col-span-1"/>
              <div className="col-span-4">Name</div>
              <div className="col-span-3">Contact</div>
              <div className="col-span-2">Deals / Rating</div>
              <div className="col-span-2 text-right">Actions</div>
            </div>
            <div className="divide-y divide-gray-50">
              {agents.map(a => (
                <div key={a.id} className="grid grid-cols-12 gap-4 items-center px-6 py-4 hover:bg-gray-50/50 transition-colors">
                  <div className="col-span-1">
                    <div className="w-12 h-12 rounded-xl overflow-hidden bg-gray-100">
                      {a.image_url
                        ? <img src={a.image_url} alt={a.name} className="w-full h-full object-cover"/>
                        : <div className="w-full h-full flex items-center justify-center text-gray-300"><Users size={20}/></div>
                      }
                    </div>
                  </div>
                  <div className="col-span-4">
                    <p className="font-medium text-gray-900 text-sm">{a.name}</p>
                    <p className="text-xs text-gray-400">{a.role}</p>
                  </div>
                  <div className="col-span-3">
                    <p className="text-sm text-gray-600 truncate">{a.phone}</p>
                    <p className="text-xs text-gray-400 truncate">{a.email}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-sm text-gray-700">{a.deals} deals</p>
                    <p className="text-xs text-gold-500">★ {a.rating}</p>
                  </div>
                  <div className="col-span-2 flex items-center justify-end gap-1">
                    <Link to={`/admin/agents/edit/${a.id}`} className="p-2 rounded-lg text-gray-400 hover:text-green-500 hover:bg-green-50 transition-all"><Edit size={15}/></Link>
                    <button onClick={() => handleDelete(a.id, a.image_url)} disabled={deleting === a.id} className="p-2 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all disabled:opacity-40"><Trash2 size={15}/></button>
                  </div>
                </div>
              ))}
            </div>
            <div className="px-6 py-3 bg-gray-50 border-t border-gray-100">
              <p className="text-xs text-gray-400">{agents.length} agents total</p>
            </div>
          </>
        )}
      </div>
    </AdminLayout>
  )
}
