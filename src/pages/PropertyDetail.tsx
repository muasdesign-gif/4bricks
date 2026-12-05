import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { MapPin, Bed, Bath, Square, Phone, MessageSquare, ArrowLeft, Check, Share2, ChevronLeft, ChevronRight, Video, Copy, CheckCircle2, MessageCircle, Facebook, Instagram } from 'lucide-react'
import Header from '../components/Header'
import Footer from '../components/Footer'
import InquiryModal from '../components/InquiryModal'
import PropertyCard from '../components/PropertyCard'
import PropertyImageLightbox from '../components/PropertyImageLightbox'
import { supabase } from '../lib/supabase'
import { useSiteSettings } from '../hooks/useSiteSettings'
import { Property } from '../types'
import { formatPrice, formatAreaUnit } from '../lib/utils'

export default function PropertyDetail() {
  const { id } = useParams<{ id: string }>()
  const [property, setProperty] = useState<Property | null>(null)
  const [related, setRelated]   = useState<Property[]>([])
  const [loading, setLoading]   = useState(true)
  const [activeImg, setActiveImg] = useState(0)
  const [showInquiry, setShowInquiry] = useState(false)
  const [showShare, setShowShare] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)
  const settings = useSiteSettings()

  useEffect(() => {
    if (!id) return
    supabase.from('properties').select('*').eq('id', id).maybeSingle().then(({ data }) => {
      setProperty(data)
      if (data) {
        supabase.from('properties').select('*').eq('city', data.city).eq('price_type', data.price_type).neq('id', data.id).eq('status','available').limit(4)
          .then(({ data: rel }) => setRelated(rel ?? []))
      }
      setLoading(false)
    })
  }, [id])

  if (loading) return (
    <div className="min-h-screen bg-gray-50"><Header/>
      <div className="max-w-7xl mx-auto px-6 md:px-10 pt-32 pb-20 animate-pulse space-y-6">
        <div className="h-96 bg-gray-200 rounded-2xl"/><div className="h-8 bg-gray-200 rounded w-2/3"/><div className="h-4 bg-gray-200 rounded w-1/3"/>
      </div>
    </div>
  )

  if (!property) return (
    <div className="min-h-screen bg-gray-50"><Header/>
      <div className="max-w-7xl mx-auto px-6 pt-32 text-center">
        <h1 className="font-heading text-3xl font-bold mb-4">Property Not Found</h1>
        <Link to="/properties" className="btn-gold inline-flex items-center gap-2"><ArrowLeft size={16}/>Back to Listings</Link>
      </div>
    </div>
  )

  const hasImages = property.images.length > 0
  const hasVideo = !!property.video_url
  type Media = { type: 'image'; url: string } | { type: 'video'; url: string } | { type: 'empty'; url: '' }
  const media: Media[] = [
    ...(hasImages ? property.images.map(url => ({ type: 'image' as const, url })) : []),
    ...(hasVideo ? [{ type: 'video' as const, url: property.video_url! }] : []),
  ]
  const gallery: Media[] = media.length > 0 ? media : [{ type: 'empty', url: '' }]
  const active = gallery[activeImg] ?? gallery[0]
  const prev = () => setActiveImg(i => (i - 1 + gallery.length) % gallery.length)
  const next = () => setActiveImg(i => (i + 1) % gallery.length)
  const shareUrl = window.location.href
  const shareText = `${property.title} - ${shareUrl}`
  const canNativeShare = 'share' in navigator

  const copyShareLink = async () => {
    await navigator.clipboard.writeText(shareUrl)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  const useNativeShare = async () => {
    if (!canNativeShare) return
    await navigator.share({ title: property.title, text: property.title, url: shareUrl })
  }

  const openShareWindow = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header/>
      <div className="max-w-7xl mx-auto px-6 md:px-10 pt-28 pb-16">

        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
          <Link to="/" className="hover:text-gold-500">Home</Link><span>/</span>
          <Link to="/properties" className="hover:text-gold-500">Properties</Link><span>/</span>
          <span className="text-gray-800 truncate max-w-48">{property.title}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main */}
          <div className="lg:col-span-2 space-y-6">
            {/* Gallery */}
            <div className="bg-white rounded-2xl overflow-hidden shadow-sm">
              <div className="relative h-72 md:h-96 group bg-black">
                {active.type === 'image' ? (
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(activeImg)}
                    aria-label={`Open image ${activeImg + 1} of ${property.title}`}
                    className="h-full w-full cursor-zoom-in"
                  >
                    <img src={active.url} alt={property.title} className="w-full h-full object-cover"
                      onError={e=>{ (e.currentTarget as HTMLImageElement).style.display = 'none' }}/>
                  </button>
                ) : active.type === 'video' ? (
                  <video src={active.url} controls autoPlay loop muted playsInline className="w-full h-full object-contain" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-400 text-sm">No image or video available</div>
                )}
                {gallery.length > 1 && (
                  <>
                    <button onClick={prev} className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-black/50 hover:bg-black/70 rounded-full flex items-center justify-center text-white transition-all"><ChevronLeft size={20}/></button>
                    <button onClick={next} className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-black/50 hover:bg-black/70 rounded-full flex items-center justify-center text-white transition-all"><ChevronRight size={20}/></button>
                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                      {gallery.map((_,i)=><button key={i} onClick={()=>setActiveImg(i)} className={`w-2 h-2 rounded-full transition-all ${i===activeImg?'bg-white scale-125':'bg-white/50'}`}/>)}
                    </div>
                    <div className="absolute top-3 right-3 bg-black/50 text-white text-xs px-2.5 py-1 rounded-full">{activeImg+1}/{gallery.length}</div>
                  </>
                )}
                {active.type === 'video' && (
                  <span className="absolute top-3 left-3 bg-gold-500 text-white text-xs px-2.5 py-1 rounded-full font-medium flex items-center gap-1"><Video size={12}/>Video</span>
                )}
              </div>
              {gallery.length > 1 && (
                <div className="flex gap-2 p-4 overflow-x-auto">
                  {gallery.map((m,i)=>(
                    <button key={i} onClick={()=>setActiveImg(i)} className={`flex-shrink-0 w-20 h-16 rounded-lg overflow-hidden border-2 transition-all relative ${i===activeImg?'border-gold-500':'border-transparent opacity-60 hover:opacity-90'}`}>
                      {m.type === 'image' ? (
                        <img src={m.url} alt="" className="w-full h-full object-cover" onError={e=>{ (e.currentTarget as HTMLImageElement).style.display = 'none' }}/>
                      ) : m.type === 'video' ? (
                        <div className="w-full h-full bg-gray-900 flex items-center justify-center"><Video size={18} className="text-white"/></div>
                      ) : (
                        <div className="w-full h-full bg-gray-100 flex items-center justify-center text-gray-400 text-[10px]">No media</div>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Title */}
            <div className="bg-white rounded-2xl p-6 shadow-sm">
              <div className="flex items-start justify-between gap-4 mb-3">
                <div className="flex-1">
                  <div className="flex flex-wrap gap-2 mb-3">
                    <span className={`text-xs font-semibold px-3 py-1.5 rounded-full ${property.price_type==='sale'?'bg-gold-100 text-gold-700':'bg-purple-100 text-purple-700'}`}>For {property.price_type==='sale'?'Sale':'Rent'}</span>
                    <span className={`text-xs font-semibold px-3 py-1.5 rounded-full capitalize ${property.status==='available'?'bg-green-100 text-green-700':property.status==='sold'?'bg-red-100 text-red-700':'bg-blue-100 text-blue-700'}`}>{property.status}</span>
                    <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-gray-100 text-gray-600 capitalize">{property.property_type}</span>
                    {property.bank_loan && <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-700">Bank Loan Available</span>}
                  </div>
                  <h1 className="font-heading text-2xl md:text-3xl font-bold text-gray-900 mb-2">{property.title}</h1>
                  <div className="flex items-center gap-1.5 text-gray-500"><MapPin size={16} className="text-gold-500"/>{property.address||`${property.location}, ${property.city}`}</div>
                </div>
                <button onClick={() => setShowShare(true)} aria-label="Share property" className="p-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors"><Share2 size={18} className="text-gray-500"/></button>
              </div>
              <div className="mt-4 p-4 bg-gold-50 rounded-xl border border-gold-100">
                <p className="text-sm text-gray-500 mb-1">Price</p>
                <p className="font-heading text-3xl font-bold text-gold-600">
                  {formatPrice(property.price)}
                  {property.price_type==='rent' && <span className="text-lg font-normal text-gray-500"> /month</span>}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-4 mt-4">
                {property.bedrooms!==null && <StatBox icon={Bed} val={property.bedrooms} label="Bedrooms"/>}
                {property.bathrooms!==null && <StatBox icon={Bath} val={property.bathrooms} label="Bathrooms"/>}
                <StatBox icon={Square} val={property.area} label={formatAreaUnit(property.area_unit)}/>
              </div>
            </div>

            {/* Description */}
            {property.description && (
              <div className="bg-white rounded-2xl p-6 shadow-sm">
                <h2 className="font-heading text-xl font-bold text-gray-900 mb-4">Description</h2>
                <p className="text-gray-600 leading-relaxed whitespace-pre-wrap">{property.description}</p>
              </div>
            )}

            {/* Features */}
            {property.features.length > 0 && (
              <div className="bg-white rounded-2xl p-6 shadow-sm">
                <h2 className="font-heading text-xl font-bold text-gray-900 mb-4">Features & Amenities</h2>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {property.features.map(feat=>(
                    <div key={feat} className="flex items-center gap-2 text-sm text-gray-700">
                      <div className="w-5 h-5 bg-gold-100 rounded-full flex items-center justify-center flex-shrink-0"><Check size={11} className="text-gold-600"/></div>{feat}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-5">
            <div className="bg-white rounded-2xl p-6 shadow-sm sticky top-24">
              <div className="flex items-center gap-4 mb-6 pb-6 border-b border-gray-100">
                <div className="w-14 h-14 bg-gold-100 rounded-full flex items-center justify-center overflow-hidden">
                  <img src={settings.logo_url || '/WhatsApp_Image_2026-07-07_at_2.04.44_PM-removebg-preview.png'} alt="4 Bricks" className="w-9 h-9 object-contain"/>
                </div>
                <div>
                  <p className="font-semibold text-gray-900">4 Bricks Marketing</p>
                  <p className="text-sm text-gray-500">Verified Agent</p>
                </div>
              </div>
              <div className="space-y-3">
                <a href="tel:+923001234567" className="btn-gold flex items-center justify-center gap-2 w-full"><Phone size={16}/>Call Agent</a>
                <button onClick={()=>setShowInquiry(true)} className="btn-outline-gold flex items-center justify-center gap-2 w-full"><MessageSquare size={16}/>Send Inquiry</button>
              </div>
              <div className="mt-5 space-y-2 text-sm text-gray-600">
                <div className="flex items-center gap-2"><MapPin size={14} className="text-gold-500"/>{property.city}, Pakistan</div>
                <div className="flex items-center gap-2"><Check size={14} className="text-green-500"/>Verified Listing</div>
              </div>
            </div>
            <div className="bg-gradient-to-br from-gold-500 to-gold-600 rounded-2xl p-5 text-white">
              <h3 className="font-heading font-bold text-lg mb-2">Calculate EMI</h3>
              <p className="text-white/80 text-sm mb-4">Estimate your monthly mortgage payments.</p>
              <Link to="/calculator" className="block bg-white text-gold-600 font-semibold text-center py-2.5 rounded-xl hover:bg-gold-50 transition-colors text-sm">Open Calculator</Link>
            </div>
          </div>
        </div>

        {related.length > 0 && (
          <div className="mt-16">
            <h2 className="section-title mb-8">Similar Properties in {property.city}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {related.map(p=><PropertyCard key={p.id} property={p}/>)}
            </div>
          </div>
        )}
      </div>
      <Footer/>

      {showShare && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4" onClick={() => setShowShare(false)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="font-heading text-xl font-bold text-gray-900">Share Property</h2>
                <p className="text-sm text-gray-500 mt-1">Share this listing with anyone</p>
              </div>
              <button onClick={() => setShowShare(false)} className="text-gray-400 hover:text-gray-700 text-2xl leading-none" aria-label="Close share options">×</button>
            </div>

            {canNativeShare && (
              <button onClick={useNativeShare} className="w-full flex items-center justify-center gap-2 rounded-xl bg-gold-500 px-4 py-3 font-semibold text-white hover:bg-gold-600 transition-colors mb-4">
                <Share2 size={18}/>Share from your phone
              </button>
            )}

            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => openShareWindow(`https://wa.me/?text=${encodeURIComponent(shareText)}`)} className="flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-3 py-3 font-semibold text-white hover:brightness-95 transition-all">
                <MessageCircle size={18}/>WhatsApp
              </button>
              <button onClick={() => openShareWindow(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`)} className="flex items-center justify-center gap-2 rounded-xl bg-[#1877F2] px-3 py-3 font-semibold text-white hover:brightness-95 transition-all">
                <Facebook size={18}/>Facebook
              </button>
              <button onClick={copyShareLink} className="flex items-center justify-center gap-2 rounded-xl border border-pink-200 bg-pink-50 px-3 py-3 font-semibold text-pink-700 hover:bg-pink-100 transition-all">
                <Instagram size={18}/>Instagram link
              </button>
              <button onClick={copyShareLink} className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 py-3 font-semibold text-gray-700 hover:bg-gray-100 transition-all">
                {copied ? <CheckCircle2 size={18}/> : <Copy size={18}/>} {copied ? 'Copied' : 'Copy link'}
              </button>
            </div>
            <p className="text-xs text-gray-400 mt-4">Instagram does not provide a website share window, so its link is copied for you to paste into Instagram.</p>
          </div>
        </div>
      )}

      {showInquiry && <InquiryModal property={property} onClose={()=>setShowInquiry(false)}/>}
      {lightboxIndex !== null && (
        <PropertyImageLightbox
          images={property.images}
          initialIndex={lightboxIndex}
          title={property.title}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </div>
  )
}

function StatBox({ icon: Icon, val, label }: { icon: React.ElementType; val: number; label: string }) {
  return (
    <div className="text-center p-3 bg-gray-50 rounded-xl">
      <Icon size={20} className="text-gold-500 mx-auto mb-1.5"/>
      <p className="font-semibold text-gray-900">{val}</p>
      <p className="text-xs text-gray-500 capitalize">{label}</p>
    </div>
  )
}
