import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Home as HomeIcon, Building2, TreePine, TrendingUp, Shield, Users, Phone, MapPin, Star } from 'lucide-react'
import Header from '../components/Header'
import Footer from '../components/Footer'
import PropertyCard from '../components/PropertyCard'
import { supabase } from '../lib/supabase'
import { Property } from '../types'
import { PAKISTAN_CITIES } from '../lib/utils'

export default function Home() {
  const navigate = useNavigate()
  const [featured, setFeatured]   = useState<Property[]>([])
  const [recent, setRecent]       = useState<Property[]>([])
  const [loading, setLoading]     = useState(true)
  const [query, setQuery]         = useState('')
  const [city, setCity]           = useState('')
  const [priceType, setPriceType] = useState('sale')
  const [propType, setPropType]   = useState('')

  useEffect(() => {
    Promise.all([
      supabase.from('properties').select('*').eq('featured',true).eq('status','available').limit(6),
      supabase.from('properties').select('*').eq('status','available').order('created_at',{ascending:false}).limit(8),
    ]).then(([{ data: f }, { data: r }]) => {
      setFeatured(f ?? [])
      setRecent(r ?? [])
      setLoading(false)
    }).catch(() => {
      setFeatured([])
      setRecent([])
      setLoading(false)
    })
  }, [])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const p = new URLSearchParams()
    if (query) p.set('q', query)
    if (city) p.set('city', city)
    if (priceType) p.set('price_type', priceType)
    if (propType) p.set('property_type', propType)
    navigate(`/properties?${p.toString()}`)
  }

  const categories = [
    { icon: HomeIcon,   label: 'Houses',     count: '1,240+', to: '/houses', img: 'https://images.pexels.com/photos/1396122/pexels-photo-1396122.jpeg?auto=compress&cs=tinysrgb&w=400' },
    { icon: Building2,  label: 'Apartments', count: '890+',   to: '/apartments', img: 'https://images.pexels.com/photos/323780/pexels-photo-323780.jpeg?auto=compress&cs=tinysrgb&w=400' },
    { icon: Building2,  label: 'Commercial', count: '450+',   to: '/commercial',  img: 'https://images.pexels.com/photos/325185/pexels-photo-325185.jpeg?auto=compress&cs=tinysrgb&w=400' },
    { icon: TreePine,   label: 'Plots',      count: '620+',   to: '/plots',       img: 'https://images.pexels.com/photos/1707820/pexels-photo-1707820.jpeg?auto=compress&cs=tinysrgb&w=400' },
  ]

  const whyUs = [
    { icon: Shield,   title: 'Verified Listings',   desc: 'Every property is verified by our expert team before listing.' },
    { icon: TrendingUp, title: 'Best Market Value', desc: 'Accurate market valuations to help you get the best deal.' },
    { icon: Users,    title: 'Expert Agents',        desc: 'Experienced agents guide you through every step of the process.' },
    { icon: Star,     title: 'Premium Service',      desc: 'End-to-end service with complete transparency from search to possession.' },
  ]

  const showProps = featured.length > 0 ? featured : recent.slice(0,6)

  return (
    <div className="min-h-screen">
      <Header/>

      {/* ── HERO ── */}
      <section className="relative min-h-screen flex items-center overflow-hidden">
        <div className="absolute inset-0 bg-cover bg-center bg-no-repeat" style={{ backgroundImage: 'url(https://images.pexels.com/photos/1105766/pexels-photo-1105766.jpeg?auto=compress&cs=tinysrgb&w=1920)' }}/>
        <video autoPlay loop muted playsInline className="absolute inset-0 w-full h-full object-cover" poster="https://images.pexels.com/photos/1105766/pexels-photo-1105766.jpeg?auto=compress&cs=tinysrgb&w=1920">
          <source src="https://videos.pexels.com/video-files/3770359/3770359-hd_1920_1080_30fps.mp4" type="video/mp4"/>
          <source src="https://videos.pexels.com/video-files/1409899/1409899-hd_1920_1080_25fps.mp4" type="video/mp4"/>
        </video>
        <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0.60) 50%, rgba(0,0,0,0.85) 100%)' }}/>

        <div className="relative w-full max-w-7xl mx-auto px-6 md:px-10 pt-32 pb-20 text-center">
          <div className="inline-flex items-center gap-2 bg-gold-500/20 border border-gold-400/30 text-gold-300 text-sm px-4 py-2 rounded-full mb-6 backdrop-blur-sm">
            <Star size={14} fill="currentColor"/>Pakistan's Most Trusted Real Estate Platform
          </div>
          <h1 className="font-heading text-4xl md:text-6xl lg:text-7xl font-bold text-white mb-6 leading-tight">
            Find Your<span className="gold-gradient-text block">Dream Property</span>
          </h1>
          <p className="text-white/80 text-lg md:text-xl mb-10 max-w-2xl mx-auto">
            Discover verified residential, commercial and plot listings across Pakistan.
          </p>

          {/* Search */}
          <div className="bg-white/15 backdrop-blur-md border border-white/20 rounded-2xl shadow-xl p-4 max-w-3xl mx-auto">
            <div className="flex gap-1 mb-4 bg-white/20 rounded-lg p-1 w-fit mx-auto">
              {[['sale','Buy'],['rent','Rent']].map(([val,label]) => (
                <button key={val} onClick={() => setPriceType(val)}
                  className={`px-5 py-1.5 rounded-lg text-sm font-semibold transition-all ${priceType===val?'bg-gold-500 text-white shadow-sm':'text-white/80 hover:text-white'}`}>
                  {label}
                </button>
              ))}
            </div>
            <form onSubmit={handleSearch} className="flex flex-col md:flex-row gap-2.5">
              <div className="flex-1 relative">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"/>
                <input type="text" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search by city, area, society..." className="w-full pl-10 pr-3 py-2.5 border border-white/30 rounded-xl focus:outline-none focus:ring-2 focus:ring-gold-400 bg-white/90 text-gray-700 text-sm"/>
              </div>
              <select value={city} onChange={e=>setCity(e.target.value)} className="md:w-36 py-2.5 px-3 border border-white/30 rounded-xl focus:outline-none focus:ring-2 focus:ring-gold-400 bg-white/90 text-gray-600 text-sm">
                <option value="">All Cities</option>
                {PAKISTAN_CITIES.map(c=><option key={c} value={c}>{c}</option>)}
              </select>
              <select value={propType} onChange={e=>setPropType(e.target.value)} className="md:w-36 py-2.5 px-3 border border-white/30 rounded-xl focus:outline-none focus:ring-2 focus:ring-gold-400 bg-white/90 text-gray-600 text-sm">
                <option value="">All Types</option>
                <option value="house">House</option>
                <option value="apartment">Apartment</option>
                <option value="residential">Residential</option>
                <option value="commercial">Commercial</option>
                <option value="plot">Plot / Land</option>
              </select>
              <button type="submit" className="btn-gold flex items-center gap-2 px-6 py-2.5 whitespace-nowrap text-sm">
                <Search size={15}/>Search
              </button>
            </form>
          </div>

          <div className="flex flex-wrap justify-center gap-8 mt-12">
          </div>
        </div>
      </section>

      {/* ── CATEGORIES ── */}
      <section className="py-20 bg-gray-50">
        <div className="max-w-7xl mx-auto px-6 md:px-10">
          <div className="text-center mb-12">
            <p className="text-gold-500 font-semibold uppercase tracking-wider text-sm mb-2">Browse by Category</p>
            <h2 className="section-title">Property Types</h2>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {categories.map(cat=>(
              <a key={cat.label} href={cat.to} className="group relative rounded-2xl overflow-hidden h-52 card-hover">
                <img src={cat.img} alt={cat.label} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"/>
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent"/>
                <div className="absolute bottom-0 inset-x-0 p-5">
                  <div className="flex items-center gap-2 text-gold-400 mb-1"><cat.icon size={18}/><span className="text-white font-semibold text-lg">{cat.label}</span></div>
                  <p className="text-white/70 text-sm">{cat.count} listings</p>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* ── FEATURED PROPERTIES ── */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-6 md:px-10">
          <div className="flex items-end justify-between mb-12">
            <div>
              <p className="text-gold-500 font-semibold uppercase tracking-wider text-sm mb-2">Handpicked</p>
              <h2 className="section-title">Featured Properties</h2>
            </div>
            <a href="/properties" className="btn-outline-gold text-sm hidden md:block">View All</a>
          </div>
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...Array(6)].map((_,i)=><div key={i} className="bg-gray-100 rounded-2xl h-80 animate-pulse"/>)}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {showProps.map(p=><PropertyCard key={p.id} property={p}/>)}
            </div>
          )}
          <div className="text-center mt-10">
            <a href="/properties" className="btn-gold inline-block">Browse All Properties</a>
          </div>
        </div>
      </section>

      {/* ── WHY US ── */}
      <section className="py-16 bg-[#172131]">
        <div className="max-w-7xl mx-auto px-6 md:px-10">
          <div className="text-center mb-12">
            <p className="text-gold-400 font-semibold uppercase tracking-wider text-sm mb-2">Our Advantage</p>
            <h2 className="section-title text-white">Why Choose 4 Bricks?</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {whyUs.map(item=>(
              <div key={item.title} className="bg-white/[0.06] border border-white/10 rounded-2xl p-6 hover:bg-white/10 transition-colors">
                <div className="w-12 h-12 bg-gold-500/20 rounded-xl flex items-center justify-center mb-5">
                  <item.icon size={22} className="text-gold-400"/>
                </div>
                <h3 className="text-white font-semibold text-lg mb-3 font-heading">{item.title}</h3>
                <p className="text-slate-300/80 text-sm leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── RECENT LISTINGS ── */}
      {recent.length > 0 && (
        <section className="py-20 bg-gray-50">
          <div className="max-w-7xl mx-auto px-6 md:px-10">
            <div className="flex items-end justify-between mb-12">
              <div>
                <p className="text-gold-500 font-semibold uppercase tracking-wider text-sm mb-2">Just Added</p>
                <h2 className="section-title">Latest Listings</h2>
              </div>
              <a href="/properties" className="btn-outline-gold text-sm hidden md:block">View All</a>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {recent.slice(0,8).map(p=><PropertyCard key={p.id} property={p}/>)}
            </div>
          </div>
        </section>
      )}

      {/* ── CITIES ── */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-6 md:px-10">
          <div className="text-center mb-12">
            <p className="text-gold-500 font-semibold uppercase tracking-wider text-sm mb-2">Explore by City</p>
            <h2 className="section-title">Properties Across Pakistan</h2>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {[
              { city: 'Karachi',   img: 'https://images.pexels.com/photos/1105766/pexels-photo-1105766.jpeg?auto=compress&cs=tinysrgb&w=800' },
              { city: 'Lahore',    img: 'https://images.pexels.com/photos/3278215/pexels-photo-3278215.jpeg?auto=compress&cs=tinysrgb&w=800' },
              { city: 'Islamabad', img: 'https://images.pexels.com/photos/1134166/pexels-photo-1134166.jpeg?auto=compress&cs=tinysrgb&w=800' },
              { city: 'Rawalpindi',img: 'https://images.pexels.com/photos/1546168/pexels-photo-1546168.jpeg?auto=compress&cs=tinysrgb&w=800' },
              { city: 'Peshawar',  img: 'https://images.pexels.com/photos/2462015/pexels-photo-2462015.jpeg?auto=compress&cs=tinysrgb&w=800' },
              { city: 'Quetta',    img: 'https://images.pexels.com/photos/1308940/pexels-photo-1308940.jpeg?auto=compress&cs=tinysrgb&w=800' },
              { city: 'Multan',    img: 'https://images.pexels.com/photos/210617/pexels-photo-210617.jpeg?auto=compress&cs=tinysrgb&w=800' },
              { city: 'Faisalabad',img: 'https://images.pexels.com/photos/1722183/pexels-photo-1722183.jpeg?auto=compress&cs=tinysrgb&w=800' },
            ].map(({ city, img }) => (
              <button key={city} onClick={() => navigate(`/properties?city=${city}`)} className="group relative rounded-2xl overflow-hidden h-44 card-hover">
                <img src={img} alt={city} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"/>
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent"/>
                <div className="absolute bottom-0 inset-x-0 p-4 text-center">
                  <p className="text-white font-bold text-xl font-heading">{city}</p>
                  <p className="text-white/70 text-xs flex items-center justify-center gap-1 mt-0.5"><MapPin size={10}/>Pakistan</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="py-20 bg-gradient-to-r from-gold-600 to-gold-500">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <h2 className="font-heading text-4xl md:text-5xl font-bold text-white mb-5">Ready to Find Your Dream Home?</h2>
          <p className="text-white/80 text-lg mb-8">Contact our expert agents today for a free consultation.</p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <a href="/properties" className="bg-white text-gold-600 hover:bg-gray-100 font-bold px-8 py-4 rounded-xl transition-all hover:shadow-lg text-lg">Browse Properties</a>
            <a href="/contact" className="border-2 border-white text-white hover:bg-white hover:text-gold-600 font-bold px-8 py-4 rounded-xl transition-all text-lg flex items-center justify-center gap-2">
              <Phone size={20}/>Contact Us
            </a>
          </div>
        </div>
      </section>

      <Footer/>
    </div>
  )
}
