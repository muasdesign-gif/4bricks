import { useState } from 'react'
import { X, Send, CheckCircle } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { Property } from '../types'

export default function InquiryModal({ property, onClose }: { property: Property | null; onClose: () => void }) {
  const [form, setForm] = useState({ name:'', email:'', phone:'', message:'' })
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true); setError('')
    const { error: err } = await supabase.from('inquiries').insert({
      property_id: property?.id ?? null,
      name: form.name,
      email: form.email,
      phone: form.phone,
      message: form.message || `Inquiry about: ${property?.title ?? 'General Inquiry'}`,
    })
    setLoading(false)
    if (err) setError('Failed to send inquiry. Please try again.')
    else setSuccess(true)
  }

  if (success) return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl p-10 max-w-md w-full text-center shadow-2xl">
        <CheckCircle size={60} className="text-green-500 mx-auto mb-5"/>
        <h3 className="font-heading text-2xl font-bold text-gray-900 mb-3">Inquiry Sent!</h3>
        <p className="text-gray-600 mb-6">Our team will contact you shortly.</p>
        <button onClick={onClose} className="btn-gold w-full">Close</button>
      </div>
    </div>
  )

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl p-8 max-w-lg w-full shadow-2xl relative">
        <button onClick={onClose} className="absolute top-5 right-5 p-1.5 rounded-lg hover:bg-gray-100"><X size={20}/></button>
        <h3 className="font-heading text-2xl font-bold text-gray-900 mb-1">Send Inquiry</h3>
        {property && <p className="text-sm text-gray-500 mb-6">About: <span className="text-gold-600 font-medium">{property.title}</span></p>}
        {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-5 text-sm">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label-field">Full Name *</label>
            <input type="text" required value={form.name} onChange={e=>setForm(p=>({...p,name:e.target.value}))} className="input-field" placeholder="Your full name"/>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label-field">Email *</label>
              <input type="email" required value={form.email} onChange={e=>setForm(p=>({...p,email:e.target.value}))} className="input-field" placeholder="your@email.com"/>
            </div>
            <div>
              <label className="label-field">Phone *</label>
              <input type="tel" required value={form.phone} onChange={e=>setForm(p=>({...p,phone:e.target.value}))} className="input-field" placeholder="+92 300 0000000"/>
            </div>
          </div>
          <div>
            <label className="label-field">Message</label>
            <textarea rows={3} value={form.message} onChange={e=>setForm(p=>({...p,message:e.target.value}))} className="input-field resize-none" placeholder="Your requirements..."/>
          </div>
          <button type="submit" disabled={loading} className="btn-gold w-full flex items-center justify-center gap-2">
            {loading ? <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"/> : <><Send size={16}/>Send Inquiry</>}
          </button>
        </form>
      </div>
    </div>
  )
}
