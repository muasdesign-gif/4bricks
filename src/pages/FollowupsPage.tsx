import { useMemo, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useLeads } from '@/hooks/useLeads';
import { PageHeader, LoadingState, ErrorState, EmptyState } from '@/components/ui';
import { formatDate, todayInKarachi, getStatusBadgeClass } from '@/lib/format';
import { CalendarClock, AlertCircle, CheckSquare } from 'lucide-react';

export function FollowupsPage({ onNavigate }: { onNavigate: (v: string) => void }) {
  const { profile } = useAuth();
  const isCeo = profile?.role === 'ceo';
  const { leads, loading, error, overdueLeads } = useLeads();
  const [tab, setTab] = useState<'overdue' | 'today' | 'upcoming' | 'planned'>('overdue');

  const today = todayInKarachi();

  const filtered = useMemo(() => {
    return leads.filter((l) => {
      if (!l.next_follow_up) return false;
      if (['Closed Won', 'Closed Lost'].includes(l.status)) return false;
      if (tab === 'overdue') return l.next_follow_up < today;
      if (tab === 'today') return l.next_follow_up === today;
      if (tab === 'upcoming') return l.next_follow_up > today;
      if (tab === 'planned') return l.status === 'Visit Planned';
      return false;
    });
  }, [leads, tab, today]);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;

  const tabs = [
    { id: 'overdue' as const, label: 'Overdue', count: overdueLeads.length, icon: AlertCircle },
    { id: 'today' as const, label: 'Due Today', count: leads.filter((l) => l.next_follow_up === today && !['Closed Won', 'Closed Lost'].includes(l.status)).length, icon: CalendarClock },
    { id: 'upcoming' as const, label: 'Upcoming', count: leads.filter((l) => l.next_follow_up && l.next_follow_up > today && !['Closed Won', 'Closed Lost'].includes(l.status)).length, icon: CalendarClock },
    { id: 'planned' as const, label: 'Planned Visits', count: leads.filter((l) => l.status === 'Visit Planned').length, icon: CheckSquare },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Follow-ups" subtitle={isCeo ? "All team follow-ups and visits" : "Your follow-ups and visits"} />

      <div className="flex gap-2 flex-wrap">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`btn ${tab === t.id ? 'bg-brand-700 text-white' : 'bg-white text-brand-600 border border-brand-200'}`}
            >
              <Icon size={16} /> {t.label}
              <span className={`ml-1 px-1.5 py-0.5 rounded-full text-2xs font-bold ${tab === t.id ? 'bg-white/20' : 'bg-brand-100 text-brand-600'}`}>{t.count}</span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={CalendarClock} title="No follow-ups" message="There are no follow-ups in this category." />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-brand-50 text-brand-600 text-left">
              <tr>
                <th className="px-4 py-3 font-semibold">Lead ID</th>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Phone</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Follow-up Date</th>
                <th className="px-4 py-3 font-semibold">Days</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-50">
              {filtered.map((lead) => {
                const diff = Math.floor((new Date(lead.next_follow_up!).getTime() - new Date(today).getTime()) / 86400000);
                return (
                  <tr key={lead.id} className="table-row-hover cursor-pointer" onClick={() => onNavigate('clients')}>
                    <td className="px-4 py-3 font-mono text-xs text-brand-500">{lead.lead_code}</td>
                    <td className="px-4 py-3 font-medium text-brand-800">{lead.name}</td>
                    <td className="px-4 py-3 text-brand-600">{lead.phone}</td>
                    <td className="px-4 py-3"><span className={getStatusBadgeClass(lead.status)}>{lead.status}</span></td>
                    <td className="px-4 py-3 text-brand-600">{formatDate(lead.next_follow_up)}</td>
                    <td className="px-4 py-3">
                      {diff < 0 && <span className="badge-error badge">{Math.abs(diff)}d overdue</span>}
                      {diff === 0 && <span className="badge-warning badge">Today</span>}
                      {diff > 0 && <span className="badge-info badge">in {diff}d</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
