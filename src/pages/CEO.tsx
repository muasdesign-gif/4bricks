import { Phone, Mail, MapPin, Award, Briefcase, Star, Users } from 'lucide-react'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { useSiteSettings } from '../hooks/useSiteSettings'

export default function CEO() {
  const settings = useSiteSettings()
  const ceoName = settings.ceo_name
  const ceoImage = settings.ceo_image_url || '/image copy copy copy copy copy.png'
  const phoneHref = `tel:${settings.contact_phone.replace(/[^+\d]/g, '')}`
  const whatsappHref = `https://wa.me/${settings.whatsapp_number.replace(/\D/g, '')}`

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />

      {/* Hero */}
      <section className="relative pt-32 pb-20 bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 overflow-hidden">
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'url(https://images.pexels.com/photos/1105766/pexels-photo-1105766.jpeg?auto=compress&cs=tinysrgb&w=1920)', backgroundSize: 'cover', backgroundPosition: 'center' }}/>
        <div className="relative max-w-5xl mx-auto px-6 md:px-10 text-center">
          <p className="text-gold-400 font-semibold uppercase tracking-widest text-sm mb-4">Meet Our Leader</p>
          <h1 className="font-heading text-4xl md:text-6xl font-bold text-white mb-4">{ceoName}</h1>
          <p className="text-gold-300 text-xl font-medium mb-6">Chief Executive Officer — 4 Bricks Marketing</p>
          <p className="text-white/70 text-lg max-w-2xl mx-auto leading-relaxed">
            A visionary real estate leader with over 10 years of experience in Karachi's property market. Dedicated to making property buying, selling, and renting simple, transparent, and rewarding.
          </p>
        </div>
      </section>

      {/* Profile */}
      <section className="py-20">
        <div className="max-w-5xl mx-auto px-6 md:px-10">
          <div className="grid md:grid-cols-2 gap-12 items-start">
            {/* Photo & contact */}
            <div className="bg-white rounded-3xl shadow-xl overflow-hidden">
              <div className="w-full overflow-hidden rounded-t-3xl">
                <img src={ceoImage} alt={ceoName} className="w-full object-cover object-top" style={{ maxHeight: '480px' }}/>
              </div>
              <div className="p-8">
                <h2 className="font-heading text-2xl font-bold text-gray-900 mb-1">{ceoName}</h2>
                <p className="text-gold-500 font-semibold mb-6">CEO &amp; Founder</p>
                <ul className="space-y-4">
                  <li className="flex items-center gap-3 text-sm text-gray-600">
                    <Phone size={16} className="text-gold-500 flex-shrink-0"/>
                    <a href={phoneHref} className="hover:text-gold-500 transition-colors">+92 344 133 4472</a>
                  </li>
                  <li className="flex items-center gap-3 text-sm text-gray-600">
                    <Mail size={16} className="text-gold-500 flex-shrink-0"/>
                    <a href="mailto:info@4bricksmarketing.com" className="hover:text-gold-500 transition-colors">info@4bricksmarketing.com</a>
                  </li>
                  <li className="flex items-start gap-3 text-sm text-gray-600">
                    <MapPin size={16} className="text-gold-500 flex-shrink-0 mt-0.5"/>
                    <p className="text-gray-500 text-xs">North Nazimabad, 2nd Floor, Suite #247, Karachi</p>
                  </li>
                </ul>
                <a href={`${whatsappHref}?text=${encodeURIComponent(`Hi ${ceoName}, I would like to connect with you.`)}`} target="_blank" rel="noopener noreferrer"
                  className="mt-6 btn-gold w-full flex items-center justify-center gap-2 py-3">
                  <Phone size={16}/> Contact CEO
                </a>
              </div>
            </div>

            {/* Bio & stats */}
            <div className="space-y-8">
              <div>
                <h3 className="font-heading text-2xl font-bold text-gray-900 mb-4">About</h3>
                <p className="text-gray-600 leading-relaxed mb-4">{settings.about_paragraph_1}</p>
                <p className="text-gray-600 leading-relaxed">{settings.about_paragraph_2}</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {[
                  { icon: Briefcase, label: 'Experience', value: '10+ Years' },
                  { icon: Star,      label: 'Properties Sold', value: '500+' },
                  { icon: Users,     label: 'Happy Clients', value: '1000+' },
                  { icon: Award,     label: 'Cities Covered', value: '20+' },
                ].map(({ icon: Icon, label, value }) => (
                  <div key={label} className="bg-white rounded-2xl p-5 shadow-md text-center">
                    <div className="w-10 h-10 bg-gold-100 rounded-xl flex items-center justify-center mx-auto mb-3">
                      <Icon size={18} className="text-gold-500"/>
                    </div>
                    <p className="font-heading text-2xl font-bold text-gray-900">{value}</p>
                    <p className="text-gray-500 text-xs mt-1">{label}</p>
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-2xl p-6 shadow-md">
                <h4 className="font-semibold text-gray-900 mb-3">Specializations</h4>
                <div className="flex flex-wrap gap-2">
                  {['Residential', 'Commercial', 'Plot & Land', 'Luxury Villas', 'Investment', 'Property Management'].map(tag => (
                    <span key={tag} className="bg-gold-50 text-gold-700 text-xs font-medium px-3 py-1.5 rounded-full border border-gold-200">{tag}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  )
}
