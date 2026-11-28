import { useState, type FormEvent } from 'react';
import { supabase } from '@/lib/supabase';
import { LogoFull } from '@/components/Logo';
import { isValidPhone, normalizePhone } from '@/lib/format';
import { Loader2, CheckCircle2, Send } from 'lucide-react';

const PROPERTY_TYPES = ['Flat', 'House', 'Portion', 'Plot', 'Shop', 'Office', 'Other'];
const INTENTS = [
  { value: 'rent', label: 'Rent' },
  { value: 'purchase', label: 'Purchase' },
  { value: 'sell', label: 'Sell' },
];

export function PublicFormPage() {
  const [form, setForm] = useState({
    name: '',
    phone: '',
    intent: 'rent' as 'rent' | 'purchase' | 'sell',
    area: '',
    property_type: '',
    budget: '',
    notes: '',
    consent: false,
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [reference, setReference] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!form.name.trim()) return setError('Please enter your name.');
    if (!isValidPhone(form.phone)) return setError('Please enter a valid Pakistani phone number (e.g. 03XX-XXXXXXX).');
    if (!form.consent) return setError('Please agree to the privacy notice to submit.');

    setLoading(true);
    const { data, error: insertError } = await supabase
      .from('leads')
      .insert({
        name: form.name.trim(),
        phone: normalizePhone(form.phone),
        intent: form.intent,
        area: form.area.trim() || null,
        property_type: form.property_type || null,
        budget_max: form.budget ? parseFloat(form.budget) : null,
        notes: form.notes.trim() || null,
        source: 'Public Form',
        status: 'Incoming',
      })
      .select('lead_code')
      .maybeSingle();

    if (insertError || !data) {
      setError('Could not submit your requirement. Please try again or contact us directly.');
      setLoading(false);
      return;
    }

    setReference(data.lead_code);
    setSuccess(true);
    setLoading(false);
  }

  if (success) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-4">
        <div className="card p-8 max-w-lg w-full text-center animate-slide-up">
          <CheckCircle2 className="text-success-500 mx-auto mb-4" size={56} />
          <h1 className="text-2xl font-serif font-semibold text-brand-800">Requirement Submitted</h1>
          <p className="text-brand-500 mt-3">
            Thank you, {form.name}! Your property requirement has been received.
          </p>
          <div className="bg-brand-50 rounded-lg p-4 mt-6">
            <p className="text-xs text-brand-400 uppercase tracking-wide">Your reference number</p>
            <p className="text-xl font-serif font-bold text-gold-600 mt-1">{reference}</p>
          </div>
          <p className="text-sm text-brand-400 mt-4">
            Keep this reference for your records. Our team will review your requirement and contact you soon.
          </p>
          <button
            onClick={() => {
              setSuccess(false);
              setForm({ name: '', phone: '', intent: 'rent', area: '', property_type: '', budget: '', notes: '', consent: false });
            }}
            className="btn-secondary mt-6"
          >
            Submit another requirement
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface">
      <div className="bg-brand-800 text-white py-8 px-4">
        <div className="max-w-2xl mx-auto">
          <LogoFull size={40} className="[&_div]:text-white mb-6" />
          <h1 className="text-3xl font-serif font-semibold">Property Requirement Form</h1>
          <p className="text-brand-200 mt-2">
            Tell us what you're looking for and we'll get back to you. Your Property, Our Priority!
          </p>
        </div>
      </div>

      <div className="max-w-2xl mx-auto p-4 -mt-4">
        <div className="card p-6 sm:p-8 animate-slide-up">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="label" htmlFor="name">Full name *</label>
              <input
                id="name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="input"
                placeholder="Your full name"
              />
            </div>
            <div>
              <label className="label" htmlFor="phone">Phone number *</label>
              <input
                id="phone"
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="input"
                placeholder="03XX-XXXXXXX"
              />
            </div>
            <div>
              <label className="label">I want to *</label>
              <div className="grid grid-cols-3 gap-2">
                {INTENTS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setForm({ ...form, intent: opt.value as 'rent' | 'purchase' | 'sell' })}
                    className={`btn ${
                      form.intent === opt.value ? 'bg-brand-700 text-white' : 'bg-brand-100 text-brand-600'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="label" htmlFor="area">Preferred area</label>
                <input
                  id="area"
                  type="text"
                  value={form.area}
                  onChange={(e) => setForm({ ...form, area: e.target.value })}
                  className="input"
                  placeholder="e.g. DHA, Gulshan, Clifton"
                />
              </div>
              <div>
                <label className="label" htmlFor="ptype">Property type</label>
                <select
                  id="ptype"
                  value={form.property_type}
                  onChange={(e) => setForm({ ...form, property_type: e.target.value })}
                  className="input"
                >
                  <option value="">Select type</option>
                  {PROPERTY_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="label" htmlFor="budget">Budget (PKR)</label>
              <input
                id="budget"
                type="number"
                value={form.budget}
                onChange={(e) => setForm({ ...form, budget: e.target.value })}
                className="input"
                placeholder="e.g. 5000000"
              />
            </div>
            <div>
              <label className="label" htmlFor="notes">Additional notes</label>
              <textarea
                id="notes"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="input min-h-[100px]"
                placeholder="Bedrooms, specific requirements, timeline, etc."
              />
            </div>
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={form.consent}
                onChange={(e) => setForm({ ...form, consent: e.target.checked })}
                className="mt-1 w-4 h-4 accent-gold-500"
              />
              <span className="text-sm text-brand-500">
                I agree that 4 Bricks Marketing may contact me regarding this requirement. My information will be kept private and used only for property matching purposes.
              </span>
            </label>
            {error && (
              <div className="rounded-lg bg-error-50 text-error-700 text-sm px-4 py-3 animate-slide-up">
                {error}
              </div>
            )}
            <button type="submit" disabled={loading} className="btn-gold w-full">
              {loading ? <Loader2 className="animate-spin" size={18} /> : <><Send size={18} /> Submit Requirement</>}
            </button>
          </form>
        </div>
        <p className="text-center text-brand-400 text-xs mt-6 pb-6">
          4 Bricks Marketing - Property Management | Your Property, Our Priority!
        </p>
      </div>
    </div>
  );
}
