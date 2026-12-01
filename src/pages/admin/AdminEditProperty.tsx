import { useState, useEffect, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Save, X, Plus, Upload, Image as ImageIcon, Video } from 'lucide-react'
import AdminLayout from '../../components/AdminLayout'
import { supabase } from '../../lib/supabase'
import { PAKISTAN_CITIES, PROPERTY_FEATURES } from '../../lib/utils'
import { resizeImage } from '../../lib/image'

type Form = Record<string, unknown>

interface ImageSlot {
  file: File | null
  preview: string
  existingUrl: string
}

interface StaffOption { id: string; full_name: string | null; phone: string | null }

export default function AdminEditProperty() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [form, setForm] = useState<Form | null>(null)
  const [images, setImages] = useState<ImageSlot[]>([])
  const [removedUrls, setRemovedUrls] = useState<string[]>([])
  const [videoFile, setVideoFile] = useState<File | null>(null)
  const [videoPreview, setVideoPreview] = useState('')
  const [videoRemoved, setVideoRemoved] = useState(false)
  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(true)
  const [error, setError] = useState('')
  const [staff, setStaff] = useState<StaffOption[]>([])
  const fileRefs = useRef<(HTMLInputElement | null)[]>([])
  const videoRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    supabase.from('profiles').select('id, full_name, phone').neq('role', 'owner').order('full_name')
      .then(({ data, error: staffError }) => {
        if (staffError) setError(`Could not load staff: ${staffError.message}`)
        else setStaff(data ?? [])
      })
  }, [])

  useEffect(() => {
    if (!id) return
    supabase.from('properties').select('*').eq('id', id).maybeSingle().then(({ data }) => {
      if (data) {
        setForm({
          ...data,
          price: String(data.price),
          area: String(data.area),
          bedrooms: data.bedrooms !== null ? String(data.bedrooms) : '',
          bathrooms: data.bathrooms !== null ? String(data.bathrooms) : '',
          assigned_staff_id: data.assigned_staff_id ?? '',
          owner_name: data.owner_name ?? '',
          owner_phone: data.owner_phone ?? '',
        })
        const existing: ImageSlot[] = (data.images as string[]).map(url => ({ file: null, preview: url, existingUrl: url }))
        setImages(existing.length > 0 ? existing : [{ file: null, preview: '', existingUrl: '' }])
        if (data.video_url) setVideoPreview(data.video_url)
      }
      setFetching(false)
    })
  }, [id])

  if (fetching || !form) return (
    <AdminLayout title="Edit Property">
      <div className="animate-pulse space-y-4 max-w-4xl">
        {[...Array(4)].map((_,i) => <div key={i} className="h-40 bg-white rounded-2xl"/>)}
      </div>
    </AdminLayout>
  )

  const set = (k: string, v: unknown) => setForm(p => p ? { ...p, [k]: v } : null)
  const toggleFeature = (f: string) => {
    const feats = form.features as string[]
    set('features', feats.includes(f) ? feats.filter(x => x !== f) : [...feats, f])
  }

  const handleFile = (i: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImages(prev => prev.map((s, idx) => idx === i ? { ...s, file, preview: URL.createObjectURL(file) } : s))
  }

  const addSlot = () => setImages(prev => [...prev, { file: null, preview: '', existingUrl: '' }])

  const removeSlot = (i: number) => {
    const slot = images[i]
    if (slot.existingUrl) setRemovedUrls(prev => [...prev, slot.existingUrl])
    setImages(prev => prev.filter((_, idx) => idx !== i))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    for (const url of removedUrls) {
      const path = url.split('/property-images/')[1]
      if (path) await supabase.storage.from('property-images').remove([path])
    }

    const finalUrls: string[] = []
    for (const slot of images) {
      if (slot.file) {
        const optimized = await resizeImage(slot.file)
        const ext = optimized.name.split('.').pop()
        const path = `${crypto.randomUUID()}.${ext}`
        const { error: uploadErr } = await supabase.storage.from('property-images').upload(path, optimized)
        if (uploadErr) { setError(uploadErr.message); setLoading(false); return }
        const { data: { publicUrl } } = supabase.storage.from('property-images').getPublicUrl(path)
        finalUrls.push(publicUrl)
      } else if (slot.existingUrl) {
        finalUrls.push(slot.existingUrl)
      }
    }

    let videoUrl: string | null = videoRemoved ? null : (form.video_url as string | null) ?? null
    if (videoFile) {
      if (form.video_url) {
        const oldVPath = (form.video_url as string).split('/property-videos/')[1]
        if (oldVPath) await supabase.storage.from('property-videos').remove([oldVPath])
      }
      const vExt = videoFile.name.split('.').pop()
      const vPath = `${crypto.randomUUID()}.${vExt}`
      const { error: vErr } = await supabase.storage.from('property-videos').upload(vPath, videoFile)
      if (vErr) { setError(vErr.message); setLoading(false); return }
      videoUrl = supabase.storage.from('property-videos').getPublicUrl(vPath).data.publicUrl
    } else if (videoRemoved && form.video_url) {
      const oldVPath = (form.video_url as string).split('/property-videos/')[1]
      if (oldVPath) await supabase.storage.from('property-videos').remove([oldVPath])
    }

    const { error: err } = await supabase.from('properties').update({
      title: form.title, description: form.description,
      price: parseFloat(form.price as string), price_type: form.price_type, property_type: form.property_type,
      bedrooms: form.bedrooms ? parseInt(form.bedrooms as string) : null,
      bathrooms: form.bathrooms ? parseInt(form.bathrooms as string) : null,
      area: parseFloat(form.area as string), area_unit: form.area_unit,
      location: form.location, city: form.city, address: form.address,
      images: finalUrls, video_url: videoUrl, features: form.features,
      status: form.status, featured: form.featured, bank_loan: form.bank_loan,
      assigned_staff_id: form.assigned_staff_id || null,
      owner_name: typeof form.owner_name === 'string' ? form.owner_name.trim() || null : null,
      owner_phone: typeof form.owner_phone === 'string' ? form.owner_phone.trim() || null : null,
      updated_at: new Date().toISOString(),
    }).eq('id', id!)

    setLoading(false)
    if (err) setError(err.message)
    else navigate('/admin/properties')
  }

  const propType = form.property_type as string
  const feats = form.features as string[]

  return (
    <AdminLayout title="Edit Property">
      <form onSubmit={handleSubmit} className="max-w-4xl">
        {error && <div className="bg-red-50 border border-red-200 text-red-700 px-5 py-4 rounded-xl mb-6 text-sm">{error}</div>}

        <div className="space-y-6">
          <Sec title="Basic Information">
            <div className="col-span-2"><label className="label-field">Title *</label>
              <input type="text" required value={form.title as string} onChange={e=>set('title',e.target.value)} className="input-field"/></div>
            <div><label className="label-field">Price (PKR) *</label>
              <input type="number" required value={form.price as string} onChange={e=>set('price',e.target.value)} className="input-field"/></div>
            <div><label className="label-field">Purpose</label>
              <select value={form.price_type as string} onChange={e=>set('price_type',e.target.value)} className="input-field">
                <option value="sale">For Sale</option><option value="rent">For Rent</option>
              </select></div>
            <div><label className="label-field">Property Type</label>
              <select value={propType} onChange={e=>set('property_type',e.target.value)} className="input-field">
                <option value="house">House</option><option value="apartment">Apartment</option><option value="residential">Residential (legacy)</option><option value="commercial">Commercial</option><option value="plot">Plot / Land</option>
              </select></div>
            <div><label className="label-field">Status</label>
              <select value={form.status as string} onChange={e=>set('status',e.target.value)} className="input-field">
                <option value="available">Available</option><option value="sold">Sold</option><option value="rented">Rented</option>
              </select></div>
          </Sec>

          <Sec title="Property Details">
            <div><label className="label-field">Area *</label>
              <input type="number" required value={form.area as string} onChange={e=>set('area',e.target.value)} className="input-field"/></div>
            <div><label className="label-field">Area Unit</label>
              <select value={form.area_unit as string} onChange={e=>set('area_unit',e.target.value)} className="input-field">
                <option value="marla">Marla</option><option value="kanal">Kanal</option><option value="sqft">Sq. Ft.</option><option value="sqyard">Sq. Yard</option>
              </select></div>
            {propType !== 'plot' && <>
              <div><label className="label-field">Bedrooms</label>
                <input type="number" value={form.bedrooms as string} onChange={e=>set('bedrooms',e.target.value)} className="input-field" min="0"/></div>
              <div><label className="label-field">Bathrooms</label>
                <input type="number" value={form.bathrooms as string} onChange={e=>set('bathrooms',e.target.value)} className="input-field" min="0"/></div>
            </>}
            <div className="col-span-2"><label className="label-field">Description</label>
              <textarea rows={4} value={form.description as string} onChange={e=>set('description',e.target.value)} className="input-field resize-none"/></div>
          </Sec>

          <Sec title="Location">
            <div><label className="label-field">City *</label>
              <select required value={form.city as string} onChange={e=>set('city',e.target.value)} className="input-field">
                <option value="">Select City</option>
                {PAKISTAN_CITIES.map(c=><option key={c} value={c}>{c}</option>)}
              </select></div>
            <div><label className="label-field">Area / Society *</label>
              <input type="text" required value={form.location as string} onChange={e=>set('location',e.target.value)} className="input-field"/></div>
            <div className="col-span-2"><label className="label-field">Full Address</label>
              <input type="text" value={form.address as string} onChange={e=>set('address',e.target.value)} className="input-field"/></div>
          </Sec>

          <Sec title="Property Contact">
            <div><label className="label-field">Assigned Staff Member</label>
              <select value={form.assigned_staff_id as string} onChange={e=>set('assigned_staff_id',e.target.value)} className="input-field">
                <option value="">Select staff member (optional)</option>
                {staff.map(member=><option key={member.id} value={member.id}>{member.full_name || 'Unnamed staff'}{member.phone ? ` · ${member.phone}` : ''}</option>)}
              </select>
            </div>
            <div><label className="label-field">Owner / Contact Phone</label>
              <input type="tel" value={form.owner_phone as string} onChange={e=>set('owner_phone',e.target.value)} className="input-field" placeholder="e.g. 03xx xxxxxxx"/>
            </div>
            <div className="col-span-2"><label className="label-field">Owner Name</label>
              <input type="text" value={form.owner_name as string} onChange={e=>set('owner_name',e.target.value)} className="input-field" placeholder="e.g. Ahmad Khan"/>
            </div>
          </Sec>

          <div className="bg-white rounded-2xl border border-gray-200 p-6">
            <h3 className="font-semibold text-gray-900 mb-1 pb-3 border-b border-gray-100">Property Images & Video</h3>
            <p className="text-xs text-gray-400 mb-4 mt-2">Click an image to replace it, or add new photos. First image is the cover photo. You can also add a property tour video.</p>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {images.map((slot, i) => (
                <div key={i} className="relative group">
                  <input
                    ref={el => { fileRefs.current[i] = el }}
                    type="file" accept="image/*"
                    onChange={e => handleFile(i, e)}
                    className="hidden"
                  />
                  <div
                    onClick={() => fileRefs.current[i]?.click()}
                    className={`w-full aspect-square rounded-xl border-2 border-dashed cursor-pointer flex flex-col items-center justify-center overflow-hidden transition-all
                      ${slot.preview ? 'border-transparent' : 'border-gray-200 hover:border-gold-400 bg-gray-50 hover:bg-gold-50'}`}
                  >
                    {slot.preview
                      ? <img src={slot.preview} alt="" className="w-full h-full object-cover"/>
                      : <><Upload size={20} className="text-gray-300 mb-1"/><span className="text-xs text-gray-400">Click to upload</span></>
                    }
                  </div>
                  {i === 0 && slot.preview && (
                    <span className="absolute top-1.5 left-1.5 bg-gold-500 text-white text-xs px-2 py-0.5 rounded-full font-medium pointer-events-none">Cover</span>
                  )}
                  {images.length > 1 && (
                    <button type="button" onClick={() => removeSlot(i)}
                      className="absolute top-1.5 right-1.5 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10">
                      <X size={12}/>
                    </button>
                  )}
                  {slot.preview && (
                    <button type="button" onClick={e => { e.stopPropagation(); fileRefs.current[i]?.click() }}
                      className="absolute bottom-1.5 right-1.5 w-6 h-6 bg-black/60 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10">
                      <ImageIcon size={11}/>
                    </button>
                  )}
                </div>
              ))}
              <button type="button" onClick={addSlot}
                className="aspect-square rounded-xl border-2 border-dashed border-gray-200 hover:border-gold-400 hover:bg-gold-50 flex flex-col items-center justify-center text-gray-400 hover:text-gold-500 transition-all">
                <Plus size={20}/>
                <span className="text-xs mt-1">Add More</span>
              </button>
              <input ref={videoRef} type="file" accept="video/*" onChange={e => {
                const f = e.target.files?.[0]
                if (!f) return
                setVideoFile(f)
                setVideoPreview(URL.createObjectURL(f))
                setVideoRemoved(false)
              }} className="hidden" />
              {videoPreview ? (
                <div className="relative group aspect-square rounded-xl overflow-hidden bg-black">
                  <video src={videoPreview} muted className="w-full h-full object-cover" />
                  <span className="absolute inset-0 flex items-center justify-center text-white"><Video size={28}/></span>
                  <button type="button" onClick={() => {
                    setVideoFile(null)
                    setVideoPreview('')
                    setVideoRemoved(true)
                    if (videoRef.current) videoRef.current.value = ''
                  }} className="absolute top-1.5 right-1.5 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center z-10"><X size={12}/></button>
                  <span className="absolute bottom-1.5 left-1.5 bg-black/70 text-white text-xs px-2 py-0.5 rounded-full">Video</span>
                </div>
              ) : (
                <button type="button" onClick={() => videoRef.current?.click()} className="aspect-square rounded-xl border-2 border-dashed border-gray-200 hover:border-gold-400 hover:bg-gold-50 flex flex-col items-center justify-center text-gray-400 hover:text-gold-500 transition-all">
                  <Video size={20}/><span className="text-xs mt-1">Add Video</span>
                </button>
              )}
            </div>
          </div>

          <Sec title="Features & Amenities">
            <div className="col-span-2">
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                {PROPERTY_FEATURES.map(f=>(
                  <label key={f} className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all text-sm ${feats.includes(f)?'bg-gold-50 border-gold-300 text-gold-700':'border-gray-200 text-gray-600 hover:border-gray-300'}`}>
                    <input type="checkbox" checked={feats.includes(f)} onChange={()=>toggleFeature(f)} className="accent-gold-500"/>{f}
                  </label>
                ))}
              </div>
            </div>
          </Sec>

          <div className="bg-white rounded-2xl border border-gray-200 p-6">
            <label className="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" checked={form.featured as boolean} onChange={e=>set('featured',e.target.checked)} className="w-5 h-5 accent-gold-500"/>
              <div><p className="font-medium text-gray-900">Mark as Featured</p><p className="text-xs text-gray-500">Appears prominently on the homepage.</p></div>
            </label>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-6">
            <label className="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" checked={form.bank_loan as boolean} onChange={e=>set('bank_loan',e.target.checked)} className="w-5 h-5 accent-gold-500"/>
              <div><p className="font-medium text-gray-900">Bank Loan Available</p><p className="text-xs text-gray-500">Show this property as eligible for bank financing.</p></div>
            </label>
          </div>
        </div>

        <div className="flex items-center gap-4 mt-8 sticky bottom-0 bg-gray-50 py-4 -mx-8 px-8 border-t border-gray-200">
          <button type="submit" disabled={loading} className="btn-gold flex items-center gap-2 px-8 py-3.5 text-base">
            {loading ? <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"/> : <><Save size={18}/>Update Property</>}
          </button>
          <button type="button" onClick={()=>navigate('/admin/properties')} className="btn-outline-gold py-3.5 px-6">Cancel</button>
        </div>
      </form>
    </AdminLayout>
  )
}

function Sec({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-6">
      <h3 className="font-semibold text-gray-900 mb-5 pb-3 border-b border-gray-100">{title}</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">{children}</div>
    </div>
  )
}
