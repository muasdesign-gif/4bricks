import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Lock, Mail, Eye, EyeOff, Building2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useSiteSettings } from '../../hooks/useSiteSettings'

export default function AdminLogin() {
  const navigate = useNavigate()
  const { signIn, session } = useAuth()
  const settings = useSiteSettings()
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [showPwd, setShowPwd]   = useState(false)
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState('')

  useEffect(() => { if (session) navigate('/admin', { replace: true }) }, [session])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true); setError('')
    const { error: err } = await signIn(email, password)
    setLoading(false)
    if (err) setError('Invalid email or password. Please try again.')
    else navigate('/admin', { replace: true })
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <img src={settings.logo_url || '/WhatsApp_Image_2026-07-07_at_2.04.44_PM-removebg-preview.png'} alt="4 Bricks" className="h-16 mx-auto mb-4 object-contain brightness-0 invert"/>
          <p className="text-gray-400 text-sm">Admin Portal</p>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl p-8">
          <div className="flex items-center gap-3 mb-7">
            <div className="w-10 h-10 bg-gold-100 rounded-xl flex items-center justify-center"><Lock size={18} className="text-gold-600"/></div>
            <div>
              <h1 className="font-heading text-xl font-bold text-gray-900">Admin Login</h1>
              <p className="text-xs text-gray-500">4 Bricks Marketing Dashboard</p>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-5 text-sm flex items-center gap-2">
              <Lock size={14}/>{error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="label-field">Email Address</label>
              <div className="relative">
                <Mail size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"/>
                <input type="email" required value={email} onChange={e=>setEmail(e.target.value)} className="input-field pl-11" placeholder="admin@4bricksmarketing.com"/>
              </div>
            </div>
            <div>
              <label className="label-field">Password</label>
              <div className="relative">
                <Lock size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"/>
                <input type={showPwd?'text':'password'} required value={password} onChange={e=>setPassword(e.target.value)} className="input-field pl-11 pr-11" placeholder="••••••••••"/>
                <button type="button" onClick={()=>setShowPwd(v=>!v)} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showPwd?<EyeOff size={17}/>:<Eye size={17}/>}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading} className="btn-gold w-full py-4 text-base flex items-center justify-center gap-2 disabled:opacity-60">
              {loading ? <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"/> : <><Building2 size={18}/>Sign In to Dashboard</>}
            </button>
          </form>

          <div className="mt-6 p-4 bg-gray-50 rounded-xl">
            <p className="text-xs text-gray-400 text-center">Secured admin portal for 4 Bricks Marketing staff only.</p>
          </div>
        </div>

        <p className="text-center text-gray-600 text-sm mt-6">
          <Link to="/" className="hover:text-gold-400 transition-colors">← Back to Website</Link>
        </p>
      </div>
    </div>
  )
}
