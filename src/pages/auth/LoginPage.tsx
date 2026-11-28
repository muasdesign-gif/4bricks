import { useState, type FormEvent } from 'react';
import { supabase } from '@/lib/supabase';
import { Logo } from '@/components/Logo';
import { Lock, Mail, Loader2 } from 'lucide-react';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setError(error.message);
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-brand-800 flex items-center justify-center p-4">
      <div className="w-full max-w-md animate-fade-in">
        <div className="flex flex-col items-center mb-8">
          <Logo size={56} />
          <h1 className="text-white font-serif text-2xl mt-4">4 Bricks Marketing</h1>
          <p className="text-gold-400 text-sm mt-1 tracking-wide uppercase">Property Management CRM</p>
          <p className="text-brand-300 text-sm mt-2 italic">Your Property, Our Priority!</p>
        </div>
        <div className="card p-8">
          <h2 className="text-xl font-serif font-semibold text-brand-800 mb-1">Sign in</h2>
          <p className="text-sm text-brand-400 mb-6">Enter your credentials to access the CRM.</p>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label" htmlFor="email">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-400" size={18} />
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input pl-10"
                  placeholder="you@4bricks.com"
                  autoFocus
                />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-400" size={18} />
                <input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input pl-10"
                  placeholder="••••••••"
                />
              </div>
            </div>
            {error && (
              <div className="rounded-lg bg-error-50 text-error-700 text-sm px-4 py-3 animate-slide-up">
                {error}
              </div>
            )}
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? <Loader2 className="animate-spin" size={18} /> : 'Sign in'}
            </button>
          </form>
        </div>
        <p className="text-center text-brand-400 text-xs mt-6">
          Authorized personnel only. All actions are logged.
        </p>
      </div>
    </div>
  );
}
