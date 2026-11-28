import { Link } from 'react-router-dom'
import { MapPin, Bed, Bath, Square, Tag, Video } from 'lucide-react'
import { Property } from '../types'
import { formatPrice, formatAreaUnit } from '../lib/utils'

export default function PropertyCard({ property }: { property: Property }) {
  return (
    <Link to={`/properties/${property.id}`} className="group block bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1 border border-gray-100">
      <div className="relative overflow-hidden h-52">
        {property.images?.[0] ? (
          <img src={property.images[0]} alt={property.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none' }} />
        ) : property.video_url ? (
          <>
            <video src={property.video_url} muted autoPlay loop playsInline preload="metadata"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              onError={e => { (e.currentTarget as HTMLVideoElement).style.display = 'none' }} />
            <span className="absolute bottom-3 left-3 flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-xs font-medium text-white"><Video size={12}/>Video</span>
          </>
        ) : (
          <div className="w-full h-full bg-gray-100 flex items-center justify-center text-gray-400 text-sm">No image available</div>
        )}
        <div className="absolute top-3 left-3 flex gap-2">
          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${property.price_type==='sale'?'bg-gold-100 text-gold-700':'bg-purple-100 text-purple-700'}`}>
            For {property.price_type==='sale'?'Sale':'Rent'}
          </span>
          {property.featured && <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-gold-500 text-white">Featured</span>}
          {property.bank_loan && <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-600 text-white">Bank Loan</span>}
        </div>
        <span className={`absolute top-3 right-3 text-xs font-semibold px-2.5 py-1 rounded-full capitalize ${property.status==='available'?'bg-green-100 text-green-700':property.status==='sold'?'bg-red-100 text-red-700':'bg-blue-100 text-blue-700'}`}>
          {property.status}
        </span>
        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/70 to-transparent px-4 py-3">
          <p className="text-white font-bold text-lg">
            {formatPrice(property.price)}
            {property.price_type==='rent' && <span className="text-sm font-normal opacity-80"> /mo</span>}
          </p>
        </div>
      </div>

      <div className="p-5">
        <h3 className="font-heading font-semibold text-gray-900 text-lg mb-2 line-clamp-1 group-hover:text-gold-600 transition-colors">{property.title}</h3>
        <div className="flex items-center gap-1 text-gray-500 text-sm mb-4">
          <MapPin size={14} className="text-gold-500 flex-shrink-0"/>
          <span className="truncate">{property.location}, {property.city}</span>
        </div>
        <div className="flex items-center gap-4 text-sm text-gray-600 pt-3 border-t border-gray-100">
          {property.bedrooms!==null && <div className="flex items-center gap-1"><Bed size={15} className="text-gold-500"/>{property.bedrooms} Beds</div>}
          {property.bathrooms!==null && <div className="flex items-center gap-1"><Bath size={15} className="text-gold-500"/>{property.bathrooms} Baths</div>}
          <div className="flex items-center gap-1 ml-auto"><Square size={15} className="text-gold-500"/>{property.area} {formatAreaUnit(property.area_unit)}</div>
        </div>
        <div className="mt-3 flex items-center gap-1 text-xs text-gray-400">
          <Tag size={11}/><span className="capitalize">{property.property_type}</span>
        </div>
      </div>
    </Link>
  )
}
