import { useNotifications } from '@/hooks/useNotifications';
import { useToast } from '@/context/ToastContext';
import { PageHeader, LoadingState, EmptyState } from '@/components/ui';
import { formatDateTime, timeAgo } from '@/lib/format';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';

export function NotificationsPage({ onNavigate }: { onNavigate: (v: string) => void }) {
  const { notifications, loading, markAsRead, markAllAsRead } = useNotifications();
  const { toast } = useToast();

  async function handleDelete(id: string) {
    await supabase.from('notifications').delete().eq('id', id);
    toast('Notification deleted', 'success');
  }

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        subtitle="Your recent alerts and updates"
        actions={
          notifications.some((n) => !n.read_at) ? (
            <button onClick={markAllAsRead} className="btn-secondary">
              <CheckCheck size={18} /> Mark all read
            </button>
          ) : undefined
        }
      />

      {notifications.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications" message="You're all caught up!" />
      ) : (
        <div className="space-y-2">
          {notifications.map((notif) => (
            <div
              key={notif.id}
              className={`card p-4 flex items-start gap-4 ${!notif.read_at ? 'border-gold-300 bg-gold-50/30' : ''}`}
            >
              <div className={`p-2.5 rounded-lg shrink-0 ${!notif.read_at ? 'bg-gold-100 text-gold-700' : 'bg-brand-100 text-brand-400'}`}>
                <Bell size={20} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-brand-800">{notif.title}</p>
                {notif.body && <p className="text-sm text-brand-500 mt-0.5">{notif.body}</p>}
                <p className="text-xs text-brand-400 mt-1">{timeAgo(notif.created_at)} · {formatDateTime(notif.created_at)}</p>
              </div>
              <div className="flex gap-1 shrink-0">
                {!notif.read_at && (
                  <button onClick={() => markAsRead(notif.id)} className="btn-ghost p-2" title="Mark as read">
                    <CheckCheck size={16} />
                  </button>
                )}
                {notif.lead_id && (
                  <button onClick={() => onNavigate('clients')} className="btn-ghost p-2 text-sm" title="View lead">
                    View
                  </button>
                )}
                <button onClick={() => handleDelete(notif.id)} className="btn-ghost p-2 text-error-500" title="Delete">
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
