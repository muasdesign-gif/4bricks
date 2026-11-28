import { Link } from 'react-router-dom'
import { Phone, Mail, MapPin, Facebook, Instagram, Youtube, MessageCircle } from 'lucide-react'
import { useSiteSettings } from '../hooks/useSiteSettings'

export default function Footer() {
  const settings = useSiteSettings()
  const phoneHref = `tel:${settings.contact_phone.replace(/[^+\d]/g, '')}`
  const whatsappHref = `https://wa.me/${settings.whatsapp_number.replace(/\D/g, '')}`

  return (
    <footer className="bg-gray-900 text-gray-300">
      <div className="max-w-7xl mx-auto px-6 md:px-10 py-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        {/* Brand */}
        <div>
          <img src={settings.logo_url || '/WhatsApp_Image_2026-07-07_at_2.04.44_PM-removebg-preview.png'} alt="4 Bricks" className="h-14 mb-5 max-w-[220px] object-contain brightness-0 invert opacity-100 drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]" />
          <p className="text-sm text-gray-400 leading-relaxed mb-5">4 Bricks Marketing is Pakistan's trusted real estate partner. We help you find, buy, sell and rent properties with ease and confidence.</p>
          <div className="flex gap-3">
            <a href="https://www.facebook.com/share/1J2vSLiciY/" target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="w-9 h-9 bg-gray-800 hover:bg-gold-500 rounded-lg flex items-center justify-center transition-colors">
              <Facebook size={16} />
            </a>
            <a href="https://www.instagram.com/4bricks_marketing?stkn=MnBhanV4dGR6b3Zn" target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="w-9 h-9 bg-gray-800 hover:bg-gold-500 rounded-lg flex items-center justify-center transition-colors">
              <Instagram size={16} />
            </a>
            <a href="https://www.youtube.com/channel/UC8QNpi9OKTpgL6CCtUvMGmw" target="_blank" rel="noopener noreferrer" aria-label="YouTube" className="w-9 h-9 bg-gray-800 hover:bg-gold-500 rounded-lg flex items-center justify-center transition-colors">
              <Youtube size={16} />
            </a>
            <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="w-9 h-9 bg-gray-800 hover:bg-[#25D366] rounded-lg flex items-center justify-center transition-colors">
              <MessageCircle size={16} />
            </a>
          </div>
        </div>

        {/* Quick Links */}
        <div>
          <h4 className="text-white font-semibold text-lg mb-5">Quick Links</h4>
          <ul className="space-y-3 text-sm">
            {[['/', 'Home'],['/buy','Buy Property'],['/rent','Rent Property'],['/commercial','Commercial'],['/plots','Plots'],['/agents','Agents'],['/contact','Contact Us']].map(([to, label]) => (
              <li key={to}><Link to={to} className="hover:text-gold-400 transition-colors flex items-center gap-1.5"><span className="w-1 h-1 bg-gold-500 rounded-full"/>{label}</Link></li>
            ))}
          </ul>
        </div>

        {/* Property Types */}
        <div>
          <h4 className="text-white font-semibold text-lg mb-5">Property Types</h4>
          <ul className="space-y-3 text-sm">
            {[['Residential Houses','/houses'],['Apartments','/apartments'],['Commercial Shops','/commercial'],['Office Spaces','/commercial'],['Plots & Land','/plots'],['Luxury Villas','/residential']].map(([label, to]) => (
              <li key={label}><Link to={to} className="hover:text-gold-400 transition-colors flex items-center gap-1.5"><span className="w-1 h-1 bg-gold-500 rounded-full"/>{label}</Link></li>
            ))}
          </ul>
        </div>

        {/* Contact */}
        <div>
          <h4 className="text-white font-semibold text-lg mb-5">Contact Us</h4>
          <ul className="space-y-4 text-sm">
            <li className="flex items-start gap-3">
              <MapPin size={16} className="text-gold-500 mt-0.5 flex-shrink-0"/>
              <span>Bhayani Shopping Center, Block M, North Nazimabad, 2nd Floor, Suite No# 247, Karachi, Pakistan</span>
            </li>
            <li className="flex items-center gap-3">
              <Phone size={16} className="text-gold-500 flex-shrink-0"/>
              <a href={phoneHref} className="hover:text-gold-400">+92 344 133 4472</a>
            </li>
            <li className="flex items-center gap-3">
              <MessageCircle size={16} className="text-[#25D366] flex-shrink-0"/>
              <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="hover:text-[#25D366] transition-colors">WhatsApp: {settings.contact_phone}</a>
            </li>
            <li className="flex items-center gap-3">
              <Mail size={16} className="text-gold-500 flex-shrink-0"/>
              <a href={`mailto:${settings.contact_email}`} className="hover:text-gold-400">{settings.contact_email}</a>
            </li>
          </ul>
          <div className="mt-5 p-4 bg-gray-800 rounded-xl">
            <p className="text-xs text-gray-400 mb-1">CEO</p>
            <p className="text-sm text-white font-semibold">{settings.ceo_name}</p>
            <a href={phoneHref} className="text-gold-400 text-sm hover:text-gold-300 transition-colors">{settings.contact_phone}</a>
          </div>
        </div>
      </div>

      <div className="border-t border-gray-800">
        <div className="max-w-7xl mx-auto px-6 md:px-10 py-5 flex flex-col md:flex-row items-center justify-between gap-3 text-sm text-gray-500">
          <p>© {new Date().getFullYear()} 4 Bricks Marketing – Builder &amp; Developers. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link to="/agents" className="hover:text-gold-400">Privacy Policy</Link>
            <span>|</span>
            <Link to="/agents" className="hover:text-gold-400">Terms of Use</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
