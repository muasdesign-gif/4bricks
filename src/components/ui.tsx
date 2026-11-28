import { type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
      <div>
        <h1 className="text-2xl font-serif font-semibold text-brand-800">{title}</h1>
        {subtitle && <p className="text-sm text-brand-400 mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  icon: Icon,
  accent = 'brand',
  onClick,
}: {
  label: string;
  value: string | number;
  icon: typeof Loader2;
  accent?: 'brand' | 'gold' | 'success' | 'warning' | 'error' | 'info';
  onClick?: () => void;
}) {
  const accentMap = {
    brand: 'bg-brand-100 text-brand-700',
    gold: 'bg-gold-100 text-gold-700',
    success: 'bg-success-50 text-success-700',
    warning: 'bg-warning-50 text-warning-700',
    error: 'bg-error-50 text-error-700',
    info: 'bg-info-50 text-info-700',
  };
  return (
    <div
      className={`card p-5 ${onClick ? 'cursor-pointer hover:shadow-card-hover transition-shadow' : ''}`}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => e.key === 'Enter' && onClick() : undefined}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-2xs font-semibold uppercase tracking-wide text-brand-400">{label}</p>
          <p className="text-2xl font-serif font-semibold text-brand-800 mt-1">{value}</p>
        </div>
        <div className={`p-3 rounded-lg ${accentMap[accent]}`}>
          <Icon size={22} />
        </div>
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, message }: { icon: typeof Loader2; title: string; message?: string }) {
  return (
    <div className="card p-12 text-center">
      <div className="inline-flex p-4 rounded-full bg-brand-100 text-brand-400 mb-4">
        <Icon size={32} />
      </div>
      <h3 className="text-lg font-medium text-brand-700">{title}</h3>
      {message && <p className="text-sm text-brand-400 mt-2 max-w-sm mx-auto">{message}</p>}
    </div>
  );
}

export function LoadingState({ message = 'Loading...' }: { message?: string }) {
  return (
    <div className="flex items-center justify-center py-16">
      <Loader2 className="animate-spin text-gold-500" size={28} />
      <span className="ml-3 text-brand-500 text-sm">{message}</span>
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div className="card p-6 border-error-500/30 bg-error-50/50">
      <p className="text-sm text-error-700">{message}</p>
    </div>
  );
}
