import { useState, type FormEvent, type ReactNode } from 'react'
import { Lock } from 'lucide-react'

const SITE_SETTINGS_PIN = '4472'

export default function SitePinGate({ children }: { children: ReactNode }) {
  const [unlocked, setUnlocked] = useState(false)
  const [pin, setPin] = useState('')
  const [error, setError] = useState(false)

  if (unlocked) return <>{children}</>

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (pin === SITE_SETTINGS_PIN) {
      setUnlocked(true)
      return
    }
    setError(true)
    setPin('')
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm bg-white rounded-2xl border border-gray-200 p-8 shadow-sm text-center">
        <div className="w-12 h-12 bg-gold-100 rounded-xl flex items-center justify-center mx-auto mb-5">
          <Lock size={20} className="text-gold-600"/>
        </div>
        <h1 className="font-heading text-xl font-bold text-gray-900 mb-1">Site Settings Locked</h1>
        <p className="text-sm text-gray-500 mb-6">Enter the 4-digit PIN to open site settings.</p>
        <input
          type="password"
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          value={pin}
          onChange={event => { setPin(event.target.value.replace(/\D/g, '')); setError(false) }}
          className="input-field text-center text-2xl tracking-[0.5em]"
          placeholder="••••"
          autoFocus
          required
        />
        {error && <p className="text-sm text-red-600 mt-3">Incorrect PIN. Please try again.</p>}
        <button type="submit" className="btn-gold w-full mt-6 py-3">Unlock</button>
      </form>
    </div>
  )
}
