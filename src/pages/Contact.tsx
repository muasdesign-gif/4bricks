import { useState } from 'react'
import { Phone, Mail, MapPin, Clock, Send, CheckCircle, MessageCircle } from 'lucide-react'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { supabase } from '../lib/supabase'
import { useSiteSettings } from '../hooks/useSiteSettings'

export default function Contact() {
  const settings = useSiteSettings()
  const phoneHref = `tel:${settings.contact_phone.replace(/[^+\d]/g, '')}`
  const whatsappHref = `https://wa.me/${settings.whatsapp_number.replace(/\D/g, '')}`
  const [form, setForm] = useState({ name:'', email:'', phone:'', message:'' })
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error,   setError]   = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true); setError('')
    const { error: err } = await supabase.from('inquiries').insert({ property_id:null, ...form })
    setLoading(false)
    if (err) setError('Failed to send. Please try again.')
    else { setSuccess(true); setForm({ name:'', email:'', phone:'', message:'' }) }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header/>
      <div className="bg-gradient-to-r from-gray-900 to-gray-800 pt-28 pb-14">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <p className="text-gold-400 font-semibold uppercase tracking-wider text-sm mb-3">Get in Touch</p>
          <h1 className="font-heading text-4xl md:text-5xl font-bold text-white mb-4">Contact Us</h1>
          <p className="text-gray-400 text-lg">{settings.contact_intro}</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 md:px-10 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
          {/* Info */}
          <div className="space-y-5">
            <div className="bg-white rounded-2xl p-6 shadow-sm">
              <h2 className="font-heading text-xl font-bold text-gray-900 mb-6">Get in Touch</h2>
              <div className="space-y-5">
                <CItem icon={Phone} label="CEO Direct Line" value={settings.contact_phone} href={phoneHref}/>
                <CItem icon={Mail}  label="Email"  value={settings.contact_email} href={`mailto:${settings.contact_email}`}/>
                <CItem icon={MapPin} label="Office" value="Bhayani Shopping Center, Block M, North Nazimabad, 2nd Floor, Suite #247, Karachi, Pakistan"/>
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-gold-100 rounded-xl flex items-center justify-center flex-shrink-0"><Clock size={18} className="text-gold-600"/></div>
                  <div>
                    <p className="text-sm font-medium text-gray-700 mb-0.5">Office Hours</p>
                    <p className="text-sm text-gray-500">{settings.office_hours_weekdays}</p>
                    <p className="text-sm text-gray-500">{settings.office_hours_sunday}</p>
                  </div>
                </div>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 w-full bg-[#25D366] hover:bg-[#20BA5A] text-white font-semibold px-5 py-3 rounded-xl transition-colors"
                >
                  <MessageCircle size={18}/>Chat on WhatsApp
                </a>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-sm">
              <h3 className="font-semibold text-gray-900 mb-4">Our Office</h3>
              <div className="flex items-start gap-2">
                <MapPin size={14} className="text-gold-500 mt-0.5 flex-shrink-0"/>
                <div>
                  <p className="text-sm font-medium text-gray-800">Karachi (Main Office)</p>
                  <p className="text-xs text-gray-500">Bhayani Shopping Center, Block M</p>
                  <p className="text-xs text-gray-500">North Nazimabad, 2nd Floor, Suite #247</p>
                  <p className="text-xs text-gray-500">Karachi, Pakistan</p>
                </div>
              </div>
            </div>
          </div>

          {/* Form */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl shadow-sm p-8">
              {success ? (
                <div className="text-center py-12">
                  <CheckCircle size={60} className="text-green-500 mx-auto mb-5"/>
                  <h3 className="font-heading text-2xl font-bold text-gray-900 mb-3">Message Sent!</h3>
                  <p className="text-gray-600 mb-6">Our team will get back to you within 24 hours.</p>
                  <button onClick={()=>setSuccess(false)} className="btn-gold">Send Another Message</button>
                </div>
              ) : (
                <>
                  <h2 className="font-heading text-2xl font-bold text-gray-900 mb-2">Send Us a Message</h2>
                  <p className="text-gray-500 mb-7">Fill in the form and our team will respond within 24 hours.</p>
                  {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-5 text-sm">{error}</div>}
                  <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="grid md:grid-cols-2 gap-5">
                      <div><label className="label-field">Full Name *</label>
                        <input type="text" required value={form.name} onChange={e=>setForm(p=>({...p,name:e.target.value}))} className="input-field" placeholder="Your full name"/></div>
                      <div><label className="label-field">Email Address *</label>
                        <input type="email" required value={form.email} onChange={e=>setForm(p=>({...p,email:e.target.value}))} className="input-field" placeholder="your@email.com"/></div>
                    </div>
                    <div><label className="label-field">Phone Number *</label>
                      <input type="tel" required value={form.phone} onChange={e=>setForm(p=>({...p,phone:e.target.value}))} className="input-field" placeholder="+92 300 0000000"/></div>
                    <div><label className="label-field">Message *</label>
                      <textarea rows={5} required value={form.message} onChange={e=>setForm(p=>({...p,message:e.target.value}))} className="input-field resize-none" placeholder="Tell us about your requirements..."/></div>
                    <button type="submit" disabled={loading} className="btn-gold flex items-center gap-2 px-8 py-4 text-lg">
                      {loading ? <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"/> : <><Send size={18}/>Send Message</>}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="mt-10 bg-white rounded-2xl shadow-sm overflow-hidden h-64 flex items-center justify-center">
          <div className="text-center">
            <MapPin size={40} className="text-gold-500 mx-auto mb-3"/>
            <p className="text-gray-700 font-semibold">Bhayani Shopping Center, Block M, North Nazimabad</p>
            <p className="text-gray-500 text-sm mt-1">2nd Floor, Suite #247 – Karachi, Pakistan</p>
          </div>
        </div>
      </div>
      <Footer/>
    </div>
  )
}

function CItem({ icon: Icon, label, value, href }: { icon: React.ElementType; label: string; value: string; href?: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-10 h-10 bg-gold-100 rounded-xl flex items-center justify-center flex-shrink-0"><Icon size={18} className="text-gold-600"/></div>
      <div>
        <p className="text-sm font-medium text-gray-700 mb-0.5">{label}</p>
        {href ? <a href={href} className="text-sm text-gray-500 hover:text-gold-500 transition-colors">{value}</a> : <p className="text-sm text-gray-500">{value}</p>}
      </div>
    </div>
  )
}
