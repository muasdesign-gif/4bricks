import { useState, type ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import { LogoFull, Logo } from '@/components/Logo';
import { ceoNav, staffNav } from '@/config/navigation';
import { getGreeting, formatPKR } from '@/lib/format';
import { Menu, X, Bell, LogOut, ChevronLeft } from 'lucide-react';
import { useNotifications } from '@/hooks/useNotifications';

type ShellProps = {
  currentView: string;
  onNavigate: (view: string) => void;
  children: ReactNode;
};

export function AppShell({ currentView, onNavigate, children }: ShellProps) {
  const { profile, signOut } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const { unreadCount } = useNotifications();

  const isCeo = profile?.role === 'ceo';
  const nav = isCeo ? ceoNav : staffNav;
  const greeting = getGreeting();

  function handleNav(view: string) {
    onNavigate(view);
    setSidebarOpen(false);
  }

  return (
    <div className="min-h-screen bg-surface flex">
      {/* Desktop sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 h-screen bg-brand-800 text-white z-40 transition-all duration-200 flex flex-col ${
          collapsed ? 'w-20' : 'w-64'
        } ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className={`flex items-center ${collapsed ? 'justify-center p-3' : 'p-4'}`}>
          {collapsed ? <Logo size={36} /> : <LogoFull size={36} className="[&_div]:text-white" />}
        </div>
        <nav className="flex-1 overflow-y-auto px-2 py-2 space-y-0.5">
          {nav.map((item) => {
            const Icon = item.icon;
            const active = currentView === item.id;
            const showBadge = item.id === 'notifications' && unreadCount > 0;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors min-h-[44px] w-full ${
                  active ? 'bg-gold-500 text-brand-900' : 'text-brand-200 hover:bg-brand-700 hover:text-white'
                } ${collapsed ? 'justify-center' : ''}`}
                title={collapsed ? item.label : undefined}
              >
                <Icon size={20} className="shrink-0" />
                {!collapsed && <span className="flex-1 text-left">{item.label}</span>}
                {!collapsed && showBadge && (
                  <span className="bg-error-500 text-white text-2xs font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="hidden lg:flex items-center gap-2 px-4 py-3 text-brand-300 hover:text-white hover:bg-brand-700 transition-colors text-sm border-t border-brand-700"
        >
          <ChevronLeft size={18} className={`transition-transform ${collapsed ? 'rotate-180' : ''}`} />
          {!collapsed && 'Collapse'}
        </button>
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-brand-900/50 z-30 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="bg-white border-b border-brand-100 sticky top-0 z-20">
          <div className="flex items-center justify-between px-4 lg:px-6 h-16">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden btn-ghost p-2"
                aria-label="Open menu"
              >
                <Menu size={22} />
              </button>
              <div className="hidden sm:block">
                <p className="text-sm text-brand-400">{greeting},</p>
                <p className="text-sm font-semibold text-brand-800">{profile?.full_name}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleNav('notifications')}
                className="btn-ghost p-2.5 relative"
                aria-label="Notifications"
              >
                <Bell size={20} />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 bg-error-500 text-white text-2xs font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>
              <div className="h-8 w-px bg-brand-200 hidden sm:block" />
              <div className="hidden sm:flex flex-col items-end">
                <span className="text-xs font-medium text-brand-700">{profile?.full_name}</span>
                <span className="text-2xs text-gold-600 uppercase tracking-wide font-medium">
                  {isCeo ? 'CEO / Admin' : 'Staff'}
                </span>
              </div>
              <div className="h-9 w-9 rounded-full bg-brand-700 text-white flex items-center justify-center text-sm font-semibold shrink-0">
                {profile?.full_name?.charAt(0).toUpperCase() || '?'}
              </div>
              <button onClick={signOut} className="btn-ghost p-2.5" aria-label="Sign out">
                <LogOut size={20} />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 overflow-x-hidden">{children}</main>
      </div>

      {/* Mobile close button */}
      {sidebarOpen && (
        <button
          onClick={() => setSidebarOpen(false)}
          className="fixed top-4 right-4 z-50 lg:hidden text-white p-2"
          aria-label="Close menu"
        >
          <X size={24} />
        </button>
      )}
    </div>
  );
}
