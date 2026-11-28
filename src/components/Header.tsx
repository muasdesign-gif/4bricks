import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Menu, X, Phone, ChevronDown } from 'lucide-react'
import { useSiteSettings } from '../hooks/useSiteSettings'

export default function Header() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [scrolled, setScrolled]     = useState(false)
  const [dropdown, setDropdown]     = useState(false)
  const location = useLocation()
  const settings = useSiteSettings()
  const phoneHref = `tel:${settings.contact_phone.replace(/[^+\d]/g, '')}`
  const isHome   = location.pathname === '/'

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', fn)
    return () => window.removeEventListener('scroll', fn)
  }, [])

  useEffect(() => { setMobileOpen(false); setDropdown(false) }, [location])

  const solid  = scrolled || !isHome
  const bg     = solid ? 'bg-white shadow-md' : 'bg-transparent'
  const txt    = solid ? 'text-gray-800' : 'text-white'
  const logoF  = solid ? '' : 'brightness-0 invert'

  const propLinks = [
    { label: 'Buy Property',  to: '/buy' },
    { label: 'Rent Property', to: '/rent' },
    { label: 'Residential',   to: '/residential' },
    { label: 'Commercial',    to: '/commercial' },
    { label: 'Plots & Land',  to: '/plots' },
  ]

  return (
    <header className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${bg}`}>
      {/* Top strip */}
      <div className={`hidden md:flex items-center justify-between px-8 py-1.5 text-xs border-b ${solid ? 'border-gray-100 bg-gray-50' : 'border-white/20 bg-black/20'}`}>
        <span className={solid ? 'text-gray-500' : 'text-white/80'}>Pakistan's Trusted Real Estate Partner</span>
        <div className="flex items-center gap-5">
          <Link to="/ceo" className={`flex items-center gap-2 hover:text-gold-500 transition-colors ${solid ? 'text-gray-600' : 'text-white/80'}`}>
            <img src={settings.ceo_image_url || '/image copy.png'} alt="CEO" className="w-5 h-5 rounded-full object-cover object-top border border-gold-400"/>
            CEO: {settings.ceo_name}
          </Link>
          <a href={phoneHref} className={`flex items-center gap-1 hover:text-gold-500 transition-colors ${solid ? 'text-gray-600' : 'text-white/80'}`}>
            <Phone size={12} /> {settings.contact_phone}
          </a>
          <Link to="/admin/login" className={`hover:text-gold-500 transition-colors ${solid ? 'text-gray-600' : 'text-white/80'}`}>Admin</Link>
        </div>
      </div>

      {/* Main bar */}
      <nav className="flex items-center justify-between px-6 md:px-10 py-3">
        <Link to="/"><img src={settings.logo_url || '/WhatsApp_Image_2026-07-07_at_2.04.44_PM-removebg-preview.png'} alt="4 Bricks" className={`h-12 md:h-14 max-w-[220px] object-contain transition-all drop-shadow-[0_2px_6px_rgba(0,0,0,0.7)] ${logoF}`} /></Link>

        {/* Desktop */}
        <div className="hidden md:flex items-center gap-1">
          {[['/', 'Home'], ['/calculator', 'Calculator'], ['/agents', 'Agents'], ['/contact', 'Contact']].map(([to, label]) => (
            <Link key={to} to={to} className={`px-4 py-2 rounded-lg font-medium transition-colors hover:text-gold-500 ${txt} ${location.pathname === to ? '!text-gold-500' : ''}`}>{label}</Link>
          ))}

          <div className="relative" onMouseEnter={() => setDropdown(true)} onMouseLeave={() => setDropdown(false)}>
            <button className={`flex items-center gap-1 px-4 py-2 rounded-lg font-medium transition-colors hover:text-gold-500 ${txt}`}>
              Properties <ChevronDown size={14} className={`transition-transform ${dropdown ? 'rotate-180' : ''}`} />
            </button>
            {dropdown && (
              <div className="absolute top-full left-0 bg-white shadow-xl rounded-xl py-2 min-w-48 border border-gray-100">
                {propLinks.map(l => (
                  <Link key={l.to} to={l.to} className="block px-5 py-2.5 text-gray-700 hover:bg-gold-50 hover:text-gold-600 text-sm font-medium transition-colors">{l.label}</Link>
                ))}
              </div>
            )}
          </div>

        </div>

        <button onClick={() => setMobileOpen(v => !v)} className={`md:hidden p-2 rounded-lg ${txt}`}>
          {mobileOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </nav>

      {/* Mobile */}
      {mobileOpen && (
        <div className="md:hidden bg-white border-t border-gray-100 shadow-xl">
          <div className="px-6 py-4 space-y-1">
            {[['/', 'Home'], ['/calculator', 'Calculator'], ['/agents', 'Agents'], ['/contact', 'Contact'], ['/ceo', 'About CEO']].map(([to, label]) => (
              <Link key={to} to={to} className="block py-3 text-gray-700 font-medium border-b border-gray-50 hover:text-gold-500">{label}</Link>
            ))}
            <div className="py-2 border-b border-gray-50">
              <p className="text-xs text-gray-400 uppercase tracking-wider mb-2">Properties</p>
              {propLinks.map(l => <Link key={l.to} to={l.to} className="block py-2 pl-3 text-gray-600 hover:text-gold-500 text-sm">{l.label}</Link>)}
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
