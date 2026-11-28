import { useState, useEffect, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Save, Upload, X } from 'lucide-react'
import AdminLayout from '../../components/AdminLayout'
import { supabase } from '../../lib/supabase'
import { resizeImage } from '../../lib/image'

export default function AdminEditAgent() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [form, setForm] = useState<Record<string, string> | null>(null)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(true)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!id) return
    supabase.from('agents').select('*').eq('id', id).maybeSingle().then(({ data }) => {
      if (data) {
        setForm({
          name: data.name,
          role: data.role,
          phone: data.phone,
          email: data.email,
          deals: data.deals,
          rating: data.rating,
          image_url: data.image_url,
          sort_order: String(data.sort_order),
        })
        if (data.image_url) setPreview(data.image_url)
      }
      setFetching(false)
    })
  }, [id])

  if (fetching || !form) return (
    <AdminLayout title="Edit Agent">
      <div className="animate-pulse space-y-4 max-w-2xl">
        {[...Array(2)].map((_,i) => <div key={i} className="h-48 bg-white rounded-2xl"/>)}
      </div>
    </AdminLayout>
  )

  const set = (k: string, v: string) => setForm(p => p ? { ...p, [k]: v } : null)

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImageFile(file)
    setPreview(URL.createObjectURL(file))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    let image_url = form.image_url
    if (imageFile) {
      if (image_url) {
        const oldPath = image_url.split('/agent-images/')[1]
        if (oldPath) await supabase.storage.from('agent-images').remove([oldPath])
      }
      const optimized = await resizeImage(imageFile, 600, 600, 0.85)
      const ext = optimized.name.split('.').pop()
      const path = `${crypto.randomUUID()}.${ext}`
      const { error: uploadErr } = await supabase.storage.from('agent-images').upload(path, optimized)
      if (uploadErr) { setError(uploadErr.message); setLoading(false); return }
      const { data: { publicUrl } } = supabase.storage.from('agent-images').getPublicUrl(path)
      image_url = publicUrl
    }

    const { error: err } = await supabase.from('agents').update({
      name: form.name,
      role: form.role,
      phone: form.phone,
      email: form.email,
      deals: form.deals,
      rating: form.rating,
      image_url,
      sort_order: parseInt(form.sort_order) || 0,
    }).eq('id', id!)

    setLoading(false)
    if (err) setError(err.message)
    else navigate('/admin/agents')
  }

  return (
    <AdminLayout title="Edit Agent">
      <form onSubmit={handleSubmit} className="max-w-2xl">
        {error && <div className="bg-red-50 border border-red-200 text-red-700 px-5 py-4 rounded-xl mb-6 text-sm">{error}</div>}

        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-6">
            <h3 className="font-semibold text-gray-900 mb-5 pb-3 border-b border-gray-100">Agent Photo</h3>
            <div className="flex items-start gap-6">
              <div className="w-28 h-28 rounded-2xl overflow-hidden bg-gray-100 flex-shrink-0 border-2 border-gray-200">
                {preview
                  ? <img src={preview} alt="Preview" className="w-full h-full object-cover"/>
                  : <div className="w-full h-full flex flex-col items-center justify-center text-gray-300 gap-1"><Upload size={24}/><span className="text-xs">No photo</span></div>
                }
              </div>
              <div className="flex-1">
                <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} className="hidden"/>
                <button type="button" onClick={() => fileRef.current?.click()}
                  className="btn-outline-gold text-sm py-2.5 px-5 flex items-center gap-2">
                  <Upload size={15}/>Change Photo
                </button>
                <p className="text-xs text-gray-400 mt-2">JPG, PNG, WEBP. Recommended: portrait/square crop.</p>
                {imageFile && (
                  <button type="button" onClick={() => {
                    setImageFile(null)
                    setPreview(form.image_url)
                    if (fileRef.current) fileRef.current.value = ''
                  }} className="mt-2 flex items-center gap-1 text-xs text-red-400 hover:text-red-600">
                    <X size={12}/>Revert
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-6">
            <h3 className="font-semibold text-gray-900 mb-5 pb-3 border-b border-gray-100">Agent Details</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="md:col-span-2">
                <label className="label-field">Full Name *</label>
                <input type="text" required value={form.name} onChange={e => set('name', e.target.value)} className="input-field"/>
              </div>
              <div className="md:col-span-2">
                <label className="label-field">Role / Title *</label>
                <input type="text" required value={form.role} onChange={e => set('role', e.target.value)} className="input-field"/>
              </div>
              <div>
                <label className="label-field">Phone</label>
                <input type="text" value={form.phone} onChange={e => set('phone', e.target.value)} className="input-field"/>
              </div>
              <div>
                <label className="label-field">Email</label>
                <input type="email" value={form.email} onChange={e => set('email', e.target.value)} className="input-field"/>
              </div>
              <div>
                <label className="label-field">Deals</label>
                <input type="text" value={form.deals} onChange={e => set('deals', e.target.value)} className="input-field" placeholder="e.g. 120+"/>
              </div>
              <div>
                <label className="label-field">Rating</label>
                <input type="text" value={form.rating} onChange={e => set('rating', e.target.value)} className="input-field" placeholder="e.g. 4.8"/>
              </div>
              <div>
                <label className="label-field">Sort Order</label>
                <input type="number" value={form.sort_order} onChange={e => set('sort_order', e.target.value)} className="input-field" min="0"/>
                <p className="text-xs text-gray-400 mt-1">Lower number = shown first</p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 mt-8 sticky bottom-0 bg-gray-50 py-4 -mx-8 px-8 border-t border-gray-200">
          <button type="submit" disabled={loading} className="btn-gold flex items-center gap-2 px-8 py-3.5 text-base">
            {loading ? <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"/> : <><Save size={18}/>Update Agent</>}
          </button>
          <button type="button" onClick={() => navigate('/admin/agents')} className="btn-outline-gold py-3.5 px-6">Cancel</button>
        </div>
      </form>
    </AdminLayout>
  )
}
