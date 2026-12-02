import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, SlidersHorizontal, X, ChevronDown, ChevronUp } from 'lucide-react'
import Header from '../components/Header'
import Footer from '../components/Footer'
import PropertyCard from '../components/PropertyCard'
import { supabase } from '../lib/supabase'
import { Property } from '../types'
import { PAKISTAN_CITIES } from '../lib/utils'
import { parseSearchQuery } from '../lib/search'

interface Props { defaultPriceType?: string; defaultPropType?: string }

export default function Properties({ defaultPriceType, defaultPropType }: Props) {
  const [searchParams] = useSearchParams()
  const [properties, setProperties] = useState<Property[]>([])
  const [loading, setLoading]       = useState(true)
  const [showFilters, setShowFilters] = useState(false)
  const [total, setTotal]           = useState(0)

  const [f, setF] = useState({
    query:         searchParams.get('q') || '',
    city:          searchParams.get('city') || '',
    price_type:    searchParams.get('price_type') || defaultPriceType || '',
    property_type: searchParams.get('property_type') || defaultPropType || '',
    min_price:     '',
    max_price:     '',
    bedrooms:      '',
    bank_loan:     '',
    sort:          'newest',
  })

  useEffect(() => { fetchProperties() }, [f])

  async function fetchProperties() {
    setLoading(true)
    let q = supabase.from('properties').select('*', { count: 'exact' }).eq('status', 'available')
    const parsed = parseSearchQuery(f.query)
    if (parsed.words.length > 0) {
      const fields = ['title', 'location', 'city', 'address', 'description', 'property_type']
      const fieldMatches = fields.map((field) =>
        `and(${parsed.words.map((word) => `${field}.ilike.%${word}%`).join(',')})`
      )
      q = q.or(fieldMatches.join(','))
    }
    if (f.city)          q = q.eq('city', f.city)
    if (f.price_type)    q = q.eq('price_type', f.price_type)
    if (f.property_type) q = q.eq('property_type', f.property_type)
    if (f.bank_loan)     q = q.eq('bank_loan', true)
    if (f.min_price)     q = q.gte('price', parseFloat(f.min_price))
    if (f.max_price)     q = q.lte('price', parseFloat(f.max_price))
    const bedrooms = f.bedrooms ? parseInt(f.bedrooms) : parsed.bedrooms
    if (bedrooms)        q = q.eq('bedrooms', bedrooms)
    if (f.sort === 'price_asc')  q = q.order('price', { ascending: true })
    else if (f.sort === 'price_desc') q = q.order('price', { ascending: false })
    else q = q.order('created_at', { ascending: false })
    const { data, count } = await q.limit(50)
    setProperties(data ?? [])
    setTotal(count ?? 0)
    setLoading(false)
  }

  const upd = (key: string, val: string) => setF(p => ({ ...p, [key]: val }))
  const clear = () => setF({ query:'', city:'', price_type: defaultPriceType||'', property_type: defaultPropType||'', min_price:'', max_price:'', bedrooms:'', bank_loan:'', sort:'newest' })

  const activeCount = [f.city, f.price_type, f.property_type, f.min_price, f.max_price, f.bedrooms, f.bank_loan].filter(Boolean).length

  const pageTitle = defaultPropType
    ? `${defaultPropType.charAt(0).toUpperCase()+defaultPropType.slice(1)} Properties`
    : defaultPriceType === 'sale' ? 'Properties for Sale'
    : defaultPriceType === 'rent' ? 'Properties for Rent'
    : 'All Properties'

  return (
    <div className="min-h-screen bg-gray-50">
      <Header/>

      <div className="bg-gradient-to-r from-gray-900 to-gray-800 pt-28 pb-12">
        <div className="max-w-7xl mx-auto px-6 md:px-10">
          <h1 className="font-heading text-3xl md:text-4xl font-bold text-white mb-2">{pageTitle}</h1>
          <p className="text-gray-400">{loading ? 'Loading...' : `${total} properties found`}</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 md:px-10 py-8">
        {/* Search row */}
        <div className="flex flex-col md:flex-row gap-3 mb-6">
          <div className="flex-1 relative">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"/>
            <input type="text" value={f.query} onChange={e=>upd('query',e.target.value)} placeholder="Search by city, area, title..."
              className="w-full pl-11 pr-4 py-3.5 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-gold-400"/>
          </div>
          <select value={f.sort} onChange={e=>upd('sort',e.target.value)} className="md:w-48 py-3.5 px-4 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-gold-400 text-gray-600">
            <option value="newest">Newest First</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
          <button onClick={()=>setShowFilters(v=>!v)} className={`flex items-center gap-2 px-5 py-3.5 rounded-xl border font-medium transition-all ${showFilters?'bg-gold-500 text-white border-gold-500':'bg-white border-gray-200 text-gray-700 hover:border-gold-400'}`}>
            <SlidersHorizontal size={17}/>Filters
            {activeCount>0 && <span className="bg-red-500 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center">{activeCount}</span>}
            {showFilters?<ChevronUp size={15}/>:<ChevronDown size={15}/>}
          </button>
        </div>

        {/* Filter panel */}
        {showFilters && (
          <div className="bg-white rounded-2xl border border-gray-200 p-6 mb-6 shadow-sm">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-4">
              <div><label className="label-field">City</label>
                <select value={f.city} onChange={e=>upd('city',e.target.value)} className="input-field">
                  <option value="">All Cities</option>
                  {PAKISTAN_CITIES.map(c=><option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div><label className="label-field">Purpose</label>
                <select value={f.price_type} onChange={e=>upd('price_type',e.target.value)} className="input-field">
                  <option value="">Any</option>
                  <option value="sale">For Sale</option>
                  <option value="rent">For Rent</option>
                </select>
              </div>
              <div><label className="label-field">Type</label>
                <select value={f.property_type} onChange={e=>upd('property_type',e.target.value)} className="input-field">
                  <option value="">All Types</option>
                  <option value="house">House</option>
                  <option value="apartment">Apartment</option>
                  <option value="residential">Residential (legacy)</option>
                  <option value="commercial">Commercial</option>
                  <option value="plot">Plot</option>
                </select>
              </div>
              <div><label className="label-field">Min Price</label>
                <input type="number" value={f.min_price} onChange={e=>upd('min_price',e.target.value)} className="input-field" placeholder="PKR"/>
              </div>
              <div><label className="label-field">Max Price</label>
                <input type="number" value={f.max_price} onChange={e=>upd('max_price',e.target.value)} className="input-field" placeholder="PKR"/>
              </div>
              <div><label className="label-field">Bedrooms</label>
                <select value={f.bedrooms} onChange={e=>upd('bedrooms',e.target.value)} className="input-field">
                  <option value="">Any</option>
                  {[1,2,3,4,5].map(n=><option key={n} value={n}>{n}{n===5?'+':''}</option>)}
                </select>
              </div>
              <div><label className="label-field">Bank Loan</label>
                <select value={f.bank_loan} onChange={e=>upd('bank_loan',e.target.value)} className="input-field">
                  <option value="">Any</option>
                  <option value="yes">Bank Loan Available</option>
                </select>
              </div>
            </div>
            {activeCount>0 && <button onClick={clear} className="mt-4 flex items-center gap-1.5 text-sm text-red-500 hover:text-red-700"><X size={14}/>Clear All</button>}
          </div>
        )}

        {/* Active chips */}
        {activeCount>0 && (
          <div className="flex flex-wrap gap-2 mb-5">
            {f.city && <Chip label={`City: ${f.city}`} onRemove={()=>upd('city','')}/>}
            {f.price_type && <Chip label={`For ${f.price_type==='sale'?'Sale':'Rent'}`} onRemove={()=>upd('price_type','')}/>}
            {f.property_type && <Chip label={`Type: ${f.property_type}`} onRemove={()=>upd('property_type','')}/>}
            {f.min_price && <Chip label={`Min PKR ${Number(f.min_price).toLocaleString()}`} onRemove={()=>upd('min_price','')}/>}
            {f.max_price && <Chip label={`Max PKR ${Number(f.max_price).toLocaleString()}`} onRemove={()=>upd('max_price','')}/>}
            {f.bedrooms && <Chip label={`${f.bedrooms} Beds`} onRemove={()=>upd('bedrooms','')}/>}
            {f.bank_loan && <Chip label="Bank Loan" onRemove={()=>upd('bank_loan','')}/>}
          </div>
        )}

        {/* Results */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {[...Array(8)].map((_,i)=><div key={i} className="bg-white rounded-2xl h-80 animate-pulse"/>)}
          </div>
        ) : properties.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-5"><Search size={32} className="text-gray-400"/></div>
            <h3 className="font-heading text-2xl font-bold text-gray-900 mb-3">No Properties Found</h3>
            <p className="text-gray-500 mb-6">Try adjusting your filters or search criteria.</p>
            <button onClick={clear} className="btn-gold">Clear Filters</button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {properties.map(p=><PropertyCard key={p.id} property={p}/>)}
          </div>
        )}
      </div>
      <Footer/>
    </div>
  )
}

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="flex items-center gap-1.5 bg-gold-100 text-gold-700 text-sm px-3 py-1.5 rounded-full border border-gold-200">
      {label}<button onClick={onRemove} className="hover:text-gold-900"><X size={13}/></button>
    </span>
  )
}
