import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Building2, MessageSquare, TrendingUp, Eye, Plus, ArrowRight } from 'lucide-react'
import AdminLayout from '../../components/AdminLayout'
import { supabase } from '../../lib/supabase'
import { Property, Inquiry } from '../../types'
import { formatPrice } from '../../lib/utils'

export default function AdminDashboard() {
  const [stats, setStats] = useState({ total:0, available:0, sold:0, rented:0, inquiries:0, unread:0 })
  const [recentProps, setRecentProps] = useState<Property[]>([])
  const [recentInqs,  setRecentInqs]  = useState<Inquiry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      supabase.from('properties').select('*').order('created_at',{ascending:false}),
      supabase.from('inquiries').select('*').order('created_at',{ascending:false}),
    ]).then(([{ data: props }, { data: inqs }]) => {
      const p = props ?? [], q = inqs ?? []
      setStats({ total:p.length, available:p.filter(x=>x.status==='available').length, sold:p.filter(x=>x.status==='sold').length, rented:p.filter(x=>x.status==='rented').length, inquiries:q.length, unread:q.filter(x=>!x.is_read).length })
      setRecentProps(p.slice(0,5)); setRecentInqs(q.slice(0,5))
      setLoading(false)
    })
  }, [])

  const cards = [
    { label:'Total Properties', value:stats.total,                  icon:Building2,     color:'bg-blue-500',   sub:'All listings' },
    { label:'Available',         value:stats.available,              icon:Eye,           color:'bg-green-500',  sub:'Active listings' },
    { label:'Sold / Rented',     value:stats.sold+stats.rented,      icon:TrendingUp,    color:'bg-gold-500',   sub:'Completed deals' },
    { label:'Inquiries',         value:stats.inquiries,              icon:MessageSquare, color:'bg-purple-500', sub:`${stats.unread} unread` },
  ]

  return (
    <AdminLayout title="Dashboard">
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5 animate-pulse">
          {[...Array(4)].map((_,i)=><div key={i} className="h-28 bg-white rounded-2xl"/>)}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5 mb-8">
            {cards.map(c=>(
              <div key={c.label} className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <div className={`w-10 h-10 ${c.color} rounded-xl flex items-center justify-center mb-4`}><c.icon size={18} className="text-white"/></div>
                <p className="text-3xl font-bold text-gray-900 font-heading">{c.value}</p>
                <p className="text-sm font-medium text-gray-600 mt-0.5">{c.label}</p>
                <p className="text-xs text-gray-400 mt-1">{c.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Recent Properties */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                <h2 className="font-semibold text-gray-900">Recent Properties</h2>
                <Link to="/admin/properties" className="text-sm text-gold-500 hover:text-gold-600 flex items-center gap-1">View All<ArrowRight size={14}/></Link>
              </div>
              <div className="divide-y divide-gray-50">
                {recentProps.map(p=>(
                  <div key={p.id} className="flex items-center gap-4 px-6 py-4 hover:bg-gray-50 transition-colors">
                    <div className="w-12 h-12 rounded-xl overflow-hidden flex-shrink-0 bg-gray-100">
                      {p.images[0] ? <img src={p.images[0]} alt="" className="w-full h-full object-cover" onError={e=>{ (e.currentTarget as HTMLImageElement).style.display='none' }}/> : p.video_url ? <video src={p.video_url} muted autoPlay loop playsInline preload="metadata" className="w-full h-full object-cover"/> : <div className="w-full h-full flex items-center justify-center text-gray-300 text-xl">🏠</div>}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 text-sm truncate">{p.title}</p>
                      <p className="text-xs text-gray-500">{p.location}, {p.city}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-sm font-semibold text-gold-600">{formatPrice(p.price)}</p>
                      <span className={`text-xs px-2 py-0.5 rounded-full capitalize ${p.status==='available'?'bg-green-100 text-green-700':p.status==='sold'?'bg-red-100 text-red-700':'bg-blue-100 text-blue-700'}`}>{p.status}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="px-6 py-4 bg-gray-50 border-t border-gray-100">
                <Link to="/admin/properties/add" className="btn-gold text-sm py-2 px-4 flex items-center gap-1.5 w-fit"><Plus size={15}/>Add New Property</Link>
              </div>
            </div>

            {/* Recent Inquiries */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <h2 className="font-semibold text-gray-900">Recent Inquiries</h2>
                  {stats.unread>0 && <span className="bg-red-500 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center">{stats.unread}</span>}
                </div>
                <Link to="/admin/inquiries" className="text-sm text-gold-500 hover:text-gold-600 flex items-center gap-1">View All<ArrowRight size={14}/></Link>
              </div>
              <div className="divide-y divide-gray-50">
                {recentInqs.map(inq=>(
                  <div key={inq.id} className={`px-6 py-4 hover:bg-gray-50 transition-colors ${!inq.is_read?'bg-blue-50/50':''}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-medium text-gray-900 text-sm">{inq.name}</p>
                          {!inq.is_read && <span className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0"/>}
                        </div>
                        <p className="text-xs text-gray-500">{inq.email}</p>
                        <p className="text-xs text-gray-400 mt-1 line-clamp-1">{inq.message}</p>
                      </div>
                      <p className="text-xs text-gray-400 flex-shrink-0">{new Date(inq.created_at).toLocaleDateString('en-PK',{day:'2-digit',month:'short'})}</p>
                    </div>
                  </div>
                ))}
                {recentInqs.length===0 && <div className="px-6 py-10 text-center text-gray-400 text-sm">No inquiries yet</div>}
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-4">
            {([{ label:'Add Property', to:'/admin/properties/add', icon:Plus }, { label:'All Properties', to:'/admin/properties', icon:Building2 }, { label:'Inquiries', to:'/admin/inquiries', icon:MessageSquare }, { label:'View Website', to:'/', icon:Eye }] as const).map(a=>(
              <Link key={a.to} to={a.to} className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 hover:border-gold-200 hover:shadow-md transition-all flex items-center gap-3 text-sm font-medium text-gray-700 group">
                <div className="w-9 h-9 bg-gold-100 group-hover:bg-gold-500 rounded-lg flex items-center justify-center transition-colors">
                  <a.icon size={16} className="text-gold-600 group-hover:text-white transition-colors"/>
                </div>{a.label}
              </Link>
            ))}
          </div>
        </>
      )}
    </AdminLayout>
  )
}
