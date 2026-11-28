import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/context/ToastContext';
import { PageHeader, LoadingState } from '@/components/ui';
import { Settings as SettingsIcon, Save, Clock, Building } from 'lucide-react';

const DEFAULT_SETTINGS: Record<string, unknown> = {
  company_name: '4 Bricks Marketing',
  company_subtitle: 'Property Management',
  tagline: 'Your Property, Our Priority!',
  timezone: 'Asia/Karachi',
  currency: 'PKR',
  reminder_schedule: '09:00',
  reminder_enabled: false,
  work_cutoff_time: '18:00',
  grace_period_minutes: 15,
  working_days: 'mon,tue,wed,thu,fri,sat',
  trash_retention_days: 90,
  max_upload_size_mb: 25,
  finance_basis: 'cash',
  opening_balance: 0,
};

export function SettingsPage() {
  const { profile } = useAuth();
  const isCeo = profile?.role === 'ceo';
  const { toast } = useToast();
  const [settings, setSettings] = useState<Record<string, unknown>>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.from('settings').select('*');
    const loaded: Record<string, unknown> = { ...DEFAULT_SETTINGS };
    (data || []).forEach((s: { key: string; value: unknown }) => { loaded[s.key] = s.value; });
    setSettings(loaded);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleSave() {
    setSaving(true);
    const entries = Object.entries(settings).map(([key, value]) => ({
      key,
      value: JSON.stringify(value),
      updated_by: profile?.id,
    }));
    for (const entry of entries) {
      await supabase.from('settings').upsert({ key: entry.key, value: entry.value, updated_by: entry.updated_by, updated_at: new Date().toISOString() }, { onConflict: 'key' });
    }
    toast('Settings saved', 'success');
    setSaving(false);
  }

  function update(key: string, value: unknown) {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }

  if (!isCeo) {
    return (
      <div className="space-y-6">
        <PageHeader title="Settings" subtitle="View company configuration" />
        <div className="card p-6">
          <SettingsSection title="Company" settings={settings} fields={['company_name', 'company_subtitle', 'tagline']} readOnly />
          <SettingsSection title="Regional" settings={settings} fields={['timezone', 'currency']} readOnly />
        </div>
      </div>
    );
  }

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" subtitle="Configure CRM policies and preferences" actions={<button onClick={handleSave} disabled={saving} className="btn-gold"><Save size={18} /> {saving ? 'Saving...' : 'Save Settings'}</button>} />

      <div className="card p-6 space-y-6">
        <SettingsSection title="Company" icon={Building} settings={settings} fields={['company_name', 'company_subtitle', 'tagline']} onChange={update} />
        <SettingsSection title="Regional" icon={Clock} settings={settings} fields={['timezone', 'currency']} onChange={update} />
        <SettingsSection title="Follow-up Reminders" icon={Clock} settings={settings} fields={['reminder_schedule', 'reminder_enabled']} onChange={update} />
        <SettingsSection title="Attendance" icon={Clock} settings={settings} fields={['work_cutoff_time', 'grace_period_minutes', 'working_days']} onChange={update} />
        <SettingsSection title="Data & Storage" icon={SettingsIcon} settings={settings} fields={['trash_retention_days', 'max_upload_size_mb']} onChange={update} />
        <SettingsSection title="Finance" icon={SettingsIcon} settings={settings} fields={['finance_basis', 'opening_balance']} onChange={update} />
      </div>

      <div className="card p-4 border-warning-500/30 bg-warning-50/30">
        <p className="text-sm text-warning-700">
          <strong>Pending CEO Approval:</strong> Reminder email schedule, working hours/leave rules, finance basis, commission rates, file upload limits, and trash retention policy must be confirmed before production use.
        </p>
      </div>
    </div>
  );
}

function SettingsSection({ title, icon: Icon, settings, fields, onChange, readOnly }: {
  title: string;
  icon?: typeof Clock;
  settings: Record<string, unknown>;
  fields: string[];
  onChange?: (key: string, value: unknown) => void;
  readOnly?: boolean;
}) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-brand-700 mb-3 flex items-center gap-2">{Icon && <Icon size={16} />} {title}</h3>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {fields.map((field) => {
          const value = settings[field];
          const isBool = typeof value === 'boolean';
          return (
            <div key={field}>
              <label className="label capitalize">{field.replace(/_/g, ' ')}</label>
              {isBool ? (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={!!value} disabled={readOnly} onChange={(e) => onChange?.(field, e.target.checked)} className="w-4 h-4 accent-gold-500" />
                  <span className="text-sm text-brand-700">{value ? 'Enabled' : 'Disabled'}</span>
                </label>
              ) : typeof value === 'number' ? (
                <input className="input" type="number" value={value} readOnly={readOnly} onChange={(e) => onChange?.(field, parseFloat(e.target.value) || 0)} />
              ) : (
                <input className="input" value={String(value || '')} readOnly={readOnly} onChange={(e) => onChange?.(field, e.target.value)} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
