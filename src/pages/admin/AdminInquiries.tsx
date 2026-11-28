import { useState, useEffect } from 'react'
import { Mail, Phone, MessageSquare, Check, Trash2, Eye, EyeOff, Search } from 'lucide-react'
import AdminLayout from '../../components/AdminLayout'
import { supabase } from '../../lib/supabase'
import { Inquiry } from '../../types'

export default function AdminInquiries() {
  const [inquiries, setInquiries] = useState<Inquiry[]>([])
  const [loading, setLoading]     = useState(true)
  const [selected, setSelected]   = useState<Inquiry | null>(null)
  const [tab, setTab] = useState<'all'|'unread'|'read'>('all')
  const [search, setSearch] = useState('')

  useEffect(() => {
    supabase.from('inquiries').select('*').order('created_at',{ascending:false}).then(({ data }) => {
      setInquiries(data ?? []); setLoading(false)
    })
  }, [])

  const markRead = async (id: string, is_read: boolean) => {
    await supabase.from('inquiries').update({ is_read }).eq('id', id)
    setInquiries(prev => prev.map(i => i.id===id ? {...i,is_read} : i))
    if (selected?.id===id) setSelected(p => p ? {...p,is_read} : null)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this inquiry?')) return
    await supabase.from('inquiries').delete().eq('id', id)
    setInquiries(prev => prev.filter(i => i.id!==id))
    if (selected?.id===id) setSelected(null)
  }

  const handleSelect = (inq: Inquiry) => {
    setSelected(inq)
    if (!inq.is_read) markRead(inq.id, true)
  }

  const filtered = inquiries.filter(i => {
    const mTab = tab==='all' || (tab==='unread' && !i.is_read) || (tab==='read' && i.is_read)
    const mSearch = !search || i.name.toLowerCase().includes(search.toLowerCase()) || i.email.toLowerCase().includes(search.toLowerCase())
    return mTab && mSearch
  })

  const unreadCount = inquiries.filter(i => !i.is_read).length

  return (
    <AdminLayout title="Inquiries">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
          {(['all','unread','read'] as const).map(t=>(
            <button key={t} onClick={()=>setTab(t)} className={`px-4 py-1.5 rounded-md text-sm font-medium capitalize transition-all ${tab===t?'bg-white shadow-sm text-gray-900':'text-gray-500 hover:text-gray-700'}`}>
              {t}{t==='unread' && unreadCount>0 && <span className="ml-1.5 bg-red-500 text-white text-xs w-4 h-4 rounded-full inline-flex items-center justify-center">{unreadCount}</span>}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"/>
          <input type="text" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search..." className="input-field pl-9 py-2 text-sm w-48"/>
        </div>
      </div>

      <div className="flex gap-5" style={{ height:'calc(100vh - 220px)', minHeight:'400px' }}>
        {/* List */}
        <div className="w-full md:w-80 lg:w-96 flex-shrink-0 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex flex-col">
          {loading ? (
            <div className="p-5 space-y-3">{[...Array(5)].map((_,i)=><div key={i} className="h-20 bg-gray-100 rounded-xl animate-pulse"/>)}</div>
          ) : filtered.length===0 ? (
            <div className="flex-1 flex items-center justify-center text-center text-gray-400 p-8">
              <div><MessageSquare size={36} className="mx-auto mb-3 opacity-50"/><p className="text-sm">No inquiries found</p></div>
            </div>
          ) : (
            <div className="overflow-y-auto flex-1 divide-y divide-gray-50">
              {filtered.map(inq=>(
                <div key={inq.id} onClick={()=>handleSelect(inq)}
                  className={`px-5 py-4 cursor-pointer hover:bg-gray-50 transition-colors ${selected?.id===inq.id?'bg-gold-50 border-l-2 border-gold-500':''} ${!inq.is_read?'bg-blue-50/30':''}`}>
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-sm text-gray-900">{inq.name}</p>
                      {!inq.is_read && <span className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0"/>}
                    </div>
                    <p className="text-xs text-gray-400 flex-shrink-0">{new Date(inq.created_at).toLocaleDateString('en-PK',{day:'2-digit',month:'short'})}</p>
                  </div>
                  <p className="text-xs text-gray-500 mb-1">{inq.email}</p>
                  <p className="text-xs text-gray-400 line-clamp-2">{inq.message||'No message'}</p>
                </div>
              ))}
            </div>
          )}
          <div className="px-5 py-3 bg-gray-50 border-t border-gray-100">
            <p className="text-xs text-gray-400">{filtered.length} inquiries</p>
          </div>
        </div>

        {/* Detail */}
        <div className="flex-1 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          {selected ? (
            <div className="h-full flex flex-col">
              <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                <div>
                  <h3 className="font-heading font-bold text-gray-900 text-lg">{selected.name}</h3>
                  <p className="text-sm text-gray-500">{new Date(selected.created_at).toLocaleString('en-PK',{dateStyle:'medium',timeStyle:'short'})}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={()=>markRead(selected.id,!selected.is_read)} className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-500 transition-all" title={selected.is_read?'Mark unread':'Mark read'}>
                    {selected.is_read?<EyeOff size={16}/>:<Eye size={16}/>}
                  </button>
                  <button onClick={()=>handleDelete(selected.id)} className="p-2 rounded-lg border border-red-200 hover:bg-red-50 text-red-500 transition-all"><Trash2 size={16}/></button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <InfoCard icon={Mail}  label="Email" value={selected.email} href={`mailto:${selected.email}`}/>
                  <InfoCard icon={Phone} label="Phone" value={selected.phone||'Not provided'} href={selected.phone?`tel:${selected.phone}`:undefined}/>
                </div>
                {selected.property_id && (
                  <div className="p-4 bg-gold-50 rounded-xl border border-gold-100">
                    <p className="text-xs font-medium text-gold-600 mb-1">Property Inquiry</p>
                    <a href={`/properties/${selected.property_id}`} target="_blank" className="text-sm text-gold-700 hover:underline">View Property →</a>
                  </div>
                )}
                <div className="p-5 bg-gray-50 rounded-xl">
                  <div className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-3"><MessageSquare size={15} className="text-gold-500"/>Message</div>
                  <p className="text-gray-600 leading-relaxed whitespace-pre-wrap">{selected.message||'No message provided.'}</p>
                </div>
              </div>
              <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex gap-3">
                <a href={`mailto:${selected.email}`} className="btn-gold text-sm py-2.5 px-5 flex items-center gap-1.5"><Mail size={15}/>Reply via Email</a>
                {selected.phone && <a href={`tel:${selected.phone}`} className="btn-outline-gold text-sm py-2.5 px-5 flex items-center gap-1.5"><Phone size={15}/>Call</a>}
                {!selected.is_read && <button onClick={()=>markRead(selected.id,true)} className="ml-auto flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700"><Check size={14}/>Mark Read</button>}
              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center">
              <div className="text-center text-gray-400">
                <MessageSquare size={48} className="mx-auto mb-4 opacity-30"/>
                <p className="font-medium text-gray-500 mb-1">Select an Inquiry</p>
                <p className="text-sm">Click an inquiry from the list to view details</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  )
}

function InfoCard({ icon: Icon, label, value, href }: { icon: React.ElementType; label: string; value: string; href?: string }) {
  return (
    <div className="p-4 bg-gray-50 rounded-xl">
      <div className="flex items-center gap-2 text-xs font-medium text-gray-500 mb-1.5"><Icon size={13} className="text-gold-500"/>{label}</div>
      {href ? <a href={href} className="text-sm text-blue-600 hover:underline font-medium">{value}</a> : <p className="text-sm text-gray-800 font-medium">{value}</p>}
    </div>
  )
}
