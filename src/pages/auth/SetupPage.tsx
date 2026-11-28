import { useState, type FormEvent } from 'react';
import { supabase } from '@/lib/supabase';
import { Logo } from '@/components/Logo';
import { Loader2, ShieldCheck } from 'lucide-react';

export function SetupPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setLoading(true);
    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    if (signUpError) {
      setError(signUpError.message);
      setLoading(false);
      return;
    }
    if (data.user) {
      const { error: profileError } = await supabase.from('staff_profiles').insert({
        id: data.user.id,
        email,
        full_name: fullName,
        role: 'ceo',
        permissions: {},
        is_active: true,
        created_by: data.user.id,
      });
      if (profileError) {
        setError(`Account created but profile setup failed: ${profileError.message}. Contact support.`);
        setLoading(false);
        return;
      }
      setDone(true);
      setTimeout(() => window.location.reload(), 2000);
    }
  }

  if (done) {
    return (
      <div className="min-h-screen bg-brand-800 flex items-center justify-center p-4">
        <div className="card p-8 max-w-md text-center animate-slide-up">
          <ShieldCheck className="text-success-500 mx-auto mb-4" size={48} />
          <h2 className="text-xl font-serif font-semibold text-brand-800">CEO account created</h2>
          <p className="text-sm text-brand-500 mt-2">Redirecting you to sign in...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-brand-800 flex items-center justify-center p-4">
      <div className="w-full max-w-md animate-fade-in">
        <div className="flex flex-col items-center mb-6">
          <Logo size={56} />
          <h1 className="text-white font-serif text-2xl mt-4">First-Time Setup</h1>
          <p className="text-gold-400 text-sm mt-1">Create the CEO / Admin account</p>
        </div>
        <div className="card p-8">
          <p className="text-sm text-brand-500 mb-6">
            This one-time setup creates the primary CEO account with full access. After this, the CEO can create staff accounts from within the CRM.
          </p>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label" htmlFor="fullName">Full name</label>
              <input
                id="fullName"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="input"
                placeholder="CEO full name"
                autoFocus
              />
            </div>
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input"
                placeholder="ceo@4bricks.com"
              />
            </div>
            <div>
              <label className="label" htmlFor="password">Password (min 8 characters)</label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input"
                placeholder="••••••••"
              />
            </div>
            <div>
              <label className="label" htmlFor="confirmPassword">Confirm password</label>
              <input
                id="confirmPassword"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="input"
                placeholder="••••••••"
              />
            </div>
            {error && (
              <div className="rounded-lg bg-error-50 text-error-700 text-sm px-4 py-3 animate-slide-up">
                {error}
              </div>
            )}
            <button type="submit" disabled={loading} className="btn-gold w-full">
              {loading ? <Loader2 className="animate-spin" size={18} /> : 'Create CEO Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
