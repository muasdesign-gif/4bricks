import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Edit, Trash2, Eye, Search, Star } from 'lucide-react'
import AdminLayout from '../../components/AdminLayout'
import { supabase } from '../../lib/supabase'
import { Property } from '../../types'
import { formatPrice, formatAreaUnit } from '../../lib/utils'
import { matchesPropertySearch } from '../../lib/search'

interface PropertyStaffContact {
  id: string
  full_name: string | null
  phone: string | null
}

export default function AdminProperties() {
  const [properties, setProperties] = useState<(Property & {
    assigned_staff: PropertyStaffContact | null
    owner_name: string | null
    owner_phone: string | null
  })[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch]   = useState('')
  const [filter, setFilter]   = useState('')
  const [deleting, setDeleting] = useState<string | null>(null)

  useEffect(() => { fetchProperties() }, [])

  async function fetchProperties() {
    setLoading(true)
    const { data, error: fetchError } = await supabase.from('properties')
      .select('*, assigned_staff:profiles!properties_assigned_staff_id_fkey(id, full_name, phone)')
      .order('created_at',{ascending:false})
    if (fetchError) setError(fetchError.message)
    else setProperties(data ?? [])
    setLoading(false)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this property? This cannot be undone.')) return
    setDeleting(id)
    await supabase.from('properties').delete().eq('id', id)
    setProperties(prev => prev.filter(p => p.id !== id))
    setDeleting(null)
  }

  const toggleFeatured = async (p: Property) => {
    await supabase.from('properties').update({ featured: !p.featured }).eq('id', p.id)
    setProperties(prev => prev.map(x => x.id===p.id ? {...x, featured:!x.featured} : x))
  }

  const toggleStatus = async (p: Property) => {
    const next = p.status==='available' ? 'rented' : p.status==='rented' ? 'sold' : 'available'
    const { error: updateError } = await supabase.from('properties').update({ status: next }).eq('id', p.id)
    if (updateError) {
      setError(updateError.message)
      return
    }
    setProperties(prev => prev.map(x => x.id===p.id ? {...x, status:next} : x))
  }

  const filtered = properties.filter(p => {
    const ms = !search || matchesPropertySearch(p, search)
    const isStatusFilter = filter==='available' || filter==='sold' || filter==='rented'
    const mf = !filter || (isStatusFilter ? p.status===filter : p.status==='available' && (p.price_type===filter || p.property_type===filter))
    return ms && mf
  })

  return (
    <AdminLayout title="Properties">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div className="flex flex-col sm:flex-row gap-3 flex-1 max-w-xl">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"/>
            <input type="text" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search city, area, title, 2 bed..." className="input-field pl-10 py-2.5 text-sm"/>
          </div>
          <select value={filter} onChange={e=>setFilter(e.target.value)} className="input-field py-2.5 text-sm sm:w-44">
            <option value="">All Properties</option>
            <option value="available">Available</option>
            <option value="sold">Sold</option>
            <option value="rented">Rented</option>
            <option value="sale">For Sale</option>
            <option value="rent">For Rent</option>
            <option value="house">House</option>
            <option value="apartment">Apartment</option>
            <option value="residential">Residential</option>
            <option value="commercial">Commercial</option>
            <option value="plot">Plot</option>
          </select>
        </div>
        <Link to="/admin/properties/add" className="btn-gold text-sm py-2.5 px-5 flex items-center gap-1.5 flex-shrink-0"><Plus size={15}/>Add Property</Link>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {error ? (
          <div className="p-8 text-sm text-red-700">{error}</div>
        ) : loading ? (
          <div className="p-8 space-y-4">{[...Array(5)].map((_,i)=><div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse"/>)}</div>
        ) : filtered.length === 0 ? (
          <div className="py-20 text-center">
            <p className="text-gray-400 mb-4">No properties found</p>
            <Link to="/admin/properties/add" className="btn-gold text-sm py-2.5 px-5 inline-flex items-center gap-1.5"><Plus size={15}/>Add First Property</Link>
          </div>
        ) : (
          <>
            <div className="hidden md:grid grid-cols-12 gap-4 px-6 py-3 bg-gray-50 border-b border-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wider">
              <div className="col-span-1"/>
              <div className="col-span-4">Property</div>
              <div className="col-span-2">Price</div>
              <div className="col-span-2 hidden lg:block">Location</div>
              <div className="col-span-1">Status</div>
              <div className="col-span-2 text-right">Actions</div>
            </div>
            <div className="divide-y divide-gray-50">
              {filtered.map(p=>(
                <div key={p.id} className="grid grid-cols-12 gap-4 items-center px-6 py-4 hover:bg-gray-50/50 transition-colors">
                  <div className="col-span-1">
                    <div className="w-12 h-12 rounded-xl overflow-hidden bg-gray-100">
                      {p.images[0] ? <img src={p.images[0]} alt="" className="w-full h-full object-cover" onError={e=>{ (e.currentTarget as HTMLImageElement).style.display='none' }}/> : p.video_url ? <video src={p.video_url} muted autoPlay loop playsInline preload="metadata" className="w-full h-full object-cover"/> : <div className="w-full h-full flex items-center justify-center text-2xl">🏠</div>}
                    </div>
                  </div>
                  <div className="col-span-4">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <p className="font-medium text-gray-900 text-sm truncate">{p.title}</p>
                      {p.featured && <Star size={12} className="text-gold-500 flex-shrink-0" fill="currentColor"/>}
                    </div>
                    <p className="text-xs text-gray-400 capitalize">{p.price_type==='sale'?'For Sale':'For Rent'} · {p.property_type}</p>
                    {(p.assigned_staff || p.owner_name || p.owner_phone) && (
                      <div className="mt-1.5 space-y-0.5">
                        {p.assigned_staff && <p className="text-xs text-gray-500">Assigned: {p.assigned_staff.full_name || 'Unnamed staff'}{p.assigned_staff.phone ? ` · ${p.assigned_staff.phone}` : ''}</p>}
                        {(p.owner_name || p.owner_phone) && <p className="block text-xs text-blue-600">{p.owner_name ? `Owner: ${p.owner_name}` : 'Owner'}{p.owner_phone ? ` · ` : ''}{p.owner_phone && <a href={`tel:${p.owner_phone.replace(/[^\d+]/g, '')}`} className="hover:underline">{p.owner_phone}</a>}</p>}
                      </div>
                    )}
                  </div>
                  <div className="col-span-2">
                    <p className="text-sm font-semibold text-gold-600">{formatPrice(p.price)}</p>
                    <p className="text-xs text-gray-400">{p.area} {formatAreaUnit(p.area_unit)}</p>
                  </div>
                  <div className="col-span-2 hidden lg:block">
                    <p className="text-sm text-gray-600 truncate">{p.location}</p>
                    <p className="text-xs text-gray-400">{p.city}</p>
                  </div>
                  <div className="col-span-1">
                    <button onClick={()=>toggleStatus(p)} className={`text-xs px-2.5 py-1.5 rounded-full capitalize font-medium transition-all hover:opacity-80 ${p.status==='available'?'bg-green-100 text-green-700':p.status==='sold'?'bg-red-100 text-red-700':'bg-blue-100 text-blue-700'}`}>{p.status}</button>
                  </div>
                  <div className="col-span-2 flex items-center justify-end gap-1">
                    <button onClick={()=>toggleFeatured(p)} title={p.featured?'Unfeature':'Feature'} className={`p-2 rounded-lg transition-all ${p.featured?'text-gold-500 bg-gold-50 hover:bg-gold-100':'text-gray-400 hover:text-gold-500 hover:bg-gold-50'}`}><Star size={15} fill={p.featured?'currentColor':'none'}/></button>
                    <Link to={`/properties/${p.id}`} target="_blank" className="p-2 rounded-lg text-gray-400 hover:text-blue-500 hover:bg-blue-50 transition-all"><Eye size={15}/></Link>
                    <Link to={`/admin/properties/edit/${p.id}`} className="p-2 rounded-lg text-gray-400 hover:text-green-500 hover:bg-green-50 transition-all"><Edit size={15}/></Link>
                    <button onClick={()=>handleDelete(p.id)} disabled={deleting===p.id} className="p-2 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all disabled:opacity-40"><Trash2 size={15}/></button>
                  </div>
                </div>
              ))}
            </div>
            <div className="px-6 py-3 bg-gray-50 border-t border-gray-100">
              <p className="text-xs text-gray-400">{filtered.length} properties shown</p>
            </div>
          </>
        )}
      </div>
    </AdminLayout>
  )
}
