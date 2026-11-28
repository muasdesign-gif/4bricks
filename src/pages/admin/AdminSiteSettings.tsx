import { useEffect, useRef, useState } from 'react'
import { Image, Save, Upload, X } from 'lucide-react'
import AdminLayout from '../../components/AdminLayout'
import { supabase } from '../../lib/supabase'
import { resizeImage } from '../../lib/image'
import { DEFAULT_SITE_SETTINGS, useSiteSettings } from '../../hooks/useSiteSettings'

export default function AdminSiteSettings() {
  const settings = useSiteSettings()
  const [ceoName, setCeoName] = useState(DEFAULT_SITE_SETTINGS.ceo_name)
  const [ceoImageUrl, setCeoImageUrl] = useState('')
  const [logoUrl, setLogoUrl] = useState('')
  const [aboutParagraph1, setAboutParagraph1] = useState('')
  const [aboutParagraph2, setAboutParagraph2] = useState('')
  const [contactIntro, setContactIntro] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [whatsappNumber, setWhatsappNumber] = useState('')
  const [officeHoursWeekdays, setOfficeHoursWeekdays] = useState('')
  const [officeHoursSunday, setOfficeHoursSunday] = useState('')
  const [rateEconomy, setRateEconomy] = useState('2500')
  const [rateStandard, setRateStandard] = useState('3500')
  const [ratePremium, setRatePremium] = useState('4500')
  const [rateLuxury, setRateLuxury] = useState('6000')
  const [ceoFile, setCeoFile] = useState<File | null>(null)
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [ceoPreview, setCeoPreview] = useState('')
  const [logoPreview, setLogoPreview] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const ceoRef = useRef<HTMLInputElement>(null)
  const logoRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setCeoName(settings.ceo_name)
    setCeoImageUrl(settings.ceo_image_url)
    setLogoUrl(settings.logo_url)
    setAboutParagraph1(settings.about_paragraph_1)
    setAboutParagraph2(settings.about_paragraph_2)
    setContactIntro(settings.contact_intro)
    setContactPhone(settings.contact_phone)
    setContactEmail(settings.contact_email)
    setWhatsappNumber(settings.whatsapp_number)
    setOfficeHoursWeekdays(settings.office_hours_weekdays)
    setOfficeHoursSunday(settings.office_hours_sunday)
    setRateEconomy(String(settings.rate_economy))
    setRateStandard(String(settings.rate_standard))
    setRatePremium(String(settings.rate_premium))
    setRateLuxury(String(settings.rate_luxury))
  }, [settings])

  const selectFile = (file: File | undefined, type: 'ceo' | 'logo') => {
    if (!file) return
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      setError('Please choose an image smaller than 5 MB.')
      return
    }
    const preview = URL.createObjectURL(file)
    if (type === 'ceo') {
      setCeoFile(file)
      setCeoPreview(preview)
    } else {
      setLogoFile(file)
      setLogoPreview(preview)
    }
    setError('')
  }

  const uploadAsset = async (file: File, type: 'ceo' | 'logo'): Promise<string> => {
    const optimized = type === 'ceo' ? await resizeImage(file, 1200, 1200, 0.85) : file
    const extension = optimized.name.split('.').pop()?.toLowerCase() || 'jpg'
    const path = `${type}/${crypto.randomUUID()}.${extension}`
    const { error: uploadError } = await supabase.storage.from('site-assets').upload(path, optimized, { upsert: false })
    if (uploadError) throw uploadError
    return supabase.storage.from('site-assets').getPublicUrl(path).data.publicUrl
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!ceoName.trim()) {
      setError('CEO name is required.')
      return
    }
    setLoading(true)
    setError('')
    setSuccess('')
    try {
      const nextCeoImageUrl = ceoFile ? await uploadAsset(ceoFile, 'ceo') : ceoImageUrl
      const nextLogoUrl = logoFile ? await uploadAsset(logoFile, 'logo') : logoUrl
      const { error: updateError } = await supabase.from('site_settings').update({
        ceo_name: ceoName.trim(),
        ceo_image_url: nextCeoImageUrl,
        logo_url: nextLogoUrl,
        about_paragraph_1: aboutParagraph1.trim(),
        about_paragraph_2: aboutParagraph2.trim(),
        contact_intro: contactIntro.trim(),
        contact_phone: contactPhone.trim(),
        contact_email: contactEmail.trim(),
        whatsapp_number: whatsappNumber.trim(),
        office_hours_weekdays: officeHoursWeekdays.trim(),
        office_hours_sunday: officeHoursSunday.trim(),
        rate_economy: Math.max(1, parseInt(rateEconomy) || 2500),
        rate_standard: Math.max(1, parseInt(rateStandard) || 3500),
        rate_premium: Math.max(1, parseInt(ratePremium) || 4500),
        rate_luxury: Math.max(1, parseInt(rateLuxury) || 6000),
        updated_at: new Date().toISOString(),
      }).eq('id', 'main')
      if (updateError) throw updateError
      setCeoImageUrl(nextCeoImageUrl)
      setLogoUrl(nextLogoUrl)
      setCeoFile(null)
      setLogoFile(null)
      setCeoPreview('')
      setLogoPreview('')
      if (ceoRef.current) ceoRef.current.value = ''
      if (logoRef.current) logoRef.current.value = ''
      setSuccess('Site settings saved successfully.')
    } catch (cause) {
      console.error('site settings update failed', cause)
      setError('Could not save site settings. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const removeCeoImage = () => {
    setCeoFile(null)
    setCeoPreview('')
    setCeoImageUrl('')
    if (ceoRef.current) ceoRef.current.value = ''
  }

  const removeLogo = () => {
    setLogoFile(null)
    setLogoPreview('')
    setLogoUrl('')
    if (logoRef.current) logoRef.current.value = ''
  }

  return (
    <AdminLayout title="Site Settings">
      <form onSubmit={handleSubmit} className="max-w-4xl space-y-6">
        {error && <div className="bg-red-50 border border-red-200 text-red-700 px-5 py-4 rounded-xl text-sm">{error}</div>}
        {success && <div className="bg-green-50 border border-green-200 text-green-700 px-5 py-4 rounded-xl text-sm">{success}</div>}

        <div className="bg-white rounded-2xl border border-gray-200 p-6">
          <h2 className="font-heading text-xl font-bold text-gray-900 mb-1">CEO Information</h2>
          <p className="text-sm text-gray-500 mb-6">Update the name and profile photo shown on the CEO page and website header.</p>
          <label className="label-field">CEO Name *</label>
          <input value={ceoName} onChange={event => setCeoName(event.target.value)} className="input-field max-w-xl" required />

          <div className="mt-6 flex flex-col sm:flex-row items-start gap-6">
            <div className="w-36 h-44 rounded-2xl overflow-hidden bg-gray-100 border border-gray-200 flex-shrink-0">
              {(ceoPreview || ceoImageUrl) ? <img src={ceoPreview || ceoImageUrl} alt="CEO preview" className="w-full h-full object-cover object-top"/> : <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-gray-400"><Image size={28}/><span className="text-xs">No photo</span></div>}
            </div>
            <div>
              <input ref={ceoRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={event => selectFile(event.target.files?.[0], 'ceo')} className="hidden" />
              <button type="button" onClick={() => ceoRef.current?.click()} className="btn-outline-gold flex items-center gap-2"><Upload size={16}/>Upload CEO Photo</button>
              <p className="text-xs text-gray-400 mt-2">JPG, PNG or WEBP, maximum 5 MB.</p>
              {(ceoFile || ceoImageUrl) && <button type="button" onClick={removeCeoImage} className="mt-3 flex items-center gap-1 text-xs text-red-500 hover:text-red-700"><X size={13}/>Remove photo</button>}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-6">
          <h2 className="font-heading text-xl font-bold text-gray-900 mb-1">About Page Content</h2>
          <p className="text-sm text-gray-500 mb-6">Edit the two paragraphs shown in the About section of the CEO page.</p>
          <div className="space-y-5">
            <div>
              <label className="label-field">First Paragraph</label>
              <textarea value={aboutParagraph1} onChange={event => setAboutParagraph1(event.target.value)} className="input-field min-h-32 resize-y" required />
            </div>
            <div>
              <label className="label-field">Second Paragraph</label>
              <textarea value={aboutParagraph2} onChange={event => setAboutParagraph2(event.target.value)} className="input-field min-h-32 resize-y" required />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-6">
          <h2 className="font-heading text-xl font-bold text-gray-900 mb-1">Contact Details</h2>
          <p className="text-sm text-gray-500 mb-6">Update contact information and office hours. The office address stays fixed.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="md:col-span-2">
              <label className="label-field">Contact Page Intro</label>
              <textarea value={contactIntro} onChange={event => setContactIntro(event.target.value)} className="input-field min-h-24 resize-y" required />
            </div>
            <div>
              <label className="label-field">Phone Number</label>
              <input type="tel" value={contactPhone} onChange={event => setContactPhone(event.target.value)} className="input-field" required />
            </div>
            <div>
              <label className="label-field">Email Address</label>
              <input type="email" value={contactEmail} onChange={event => setContactEmail(event.target.value)} className="input-field" required />
            </div>
            <div>
              <label className="label-field">WhatsApp Number</label>
              <input type="tel" value={whatsappNumber} onChange={event => setWhatsappNumber(event.target.value)} className="input-field" required />
            </div>
            <div>
              <label className="label-field">Weekday Office Hours</label>
              <input value={officeHoursWeekdays} onChange={event => setOfficeHoursWeekdays(event.target.value)} className="input-field" required />
            </div>
            <div>
              <label className="label-field">Sunday Office Hours</label>
              <input value={officeHoursSunday} onChange={event => setOfficeHoursSunday(event.target.value)} className="input-field" required />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-6">
          <h2 className="font-heading text-xl font-bold text-gray-900 mb-1">Construction Cost Rates</h2>
          <p className="text-sm text-gray-500 mb-6">Set the per-sqft price (PKR) for each construction quality level shown in the Calculator.</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Economy (PKR/sqft)', value: rateEconomy, set: setRateEconomy },
              { label: 'Standard (PKR/sqft)', value: rateStandard, set: setRateStandard },
              { label: 'Premium (PKR/sqft)', value: ratePremium, set: setRatePremium },
              { label: 'Luxury (PKR/sqft)', value: rateLuxury, set: setRateLuxury },
            ].map(({ label, value, set }) => (
              <div key={label}>
                <label className="label-field">{label}</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs font-medium">PKR</span>
                  <input type="number" min="1" step="1" value={value}
                    onChange={ev => set(ev.target.value)}
                    className="input-field pl-11" required />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-6">
          <h2 className="font-heading text-xl font-bold text-gray-900 mb-1">Header Logo</h2>
          <p className="text-sm text-gray-500 mb-6">Upload the logo visitors see in the main website header.</p>
          <div className="flex flex-col sm:flex-row items-start gap-6">
            <div className="w-72 h-28 rounded-2xl overflow-hidden bg-gray-900 border border-gray-200 flex items-center justify-center p-4">
              {(logoPreview || logoUrl) ? <img src={logoPreview || logoUrl} alt="Logo preview" className="max-w-full max-h-full object-contain"/> : <div className="flex flex-col items-center gap-2 text-gray-400"><Image size={28}/><span className="text-xs">Current default logo</span></div>}
            </div>
            <div>
              <input ref={logoRef} type="file" accept="image/jpeg,image/png,image/webp,image/svg+xml" onChange={event => selectFile(event.target.files?.[0], 'logo')} className="hidden" />
              <button type="button" onClick={() => logoRef.current?.click()} className="btn-outline-gold flex items-center gap-2"><Upload size={16}/>Upload Header Logo</button>
              <p className="text-xs text-gray-400 mt-2">PNG, SVG, JPG or WEBP, maximum 5 MB.</p>
              {logoUrl && <button type="button" onClick={removeLogo} className="mt-3 flex items-center gap-1 text-xs text-red-500 hover:text-red-700"><X size={13}/>Use default logo</button>}
            </div>
          </div>
        </div>

        <div className="sticky bottom-0 bg-gray-50 py-4 border-t border-gray-200 flex items-center gap-4">
          <button type="submit" disabled={loading} className="btn-gold flex items-center gap-2 px-8 py-3.5">
            {loading ? <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"/> : <><Save size={18}/>Save Settings</>}
          </button>
        </div>
      </form>
    </AdminLayout>
  )
}
