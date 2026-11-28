import { useState, useEffect } from 'react';
import { formatTime12Hour } from '@/lib/time';
import { useMessageNotifications } from '@/lib/hooks';
import {
  BarChart3, Bell, Building2, Calculator, CalendarDays, ChevronDown, ClipboardList, Crown, Folder, Receipt,
  LayoutDashboard, LogOut, Menu, MessageSquare, PanelLeft, Settings,
  UserRound, UsersRound, X, Clock, ContactRound,
} from 'lucide-react';
import type { Page, User } from '@/types';

interface SidebarLayoutProps { currentPage: Page; onNavigate: (page: Page) => void; onLogout: () => void; user: User; children: React.ReactNode }
type NavItem = { id: Page; label: string; icon: React.ComponentType<{ className?: string }> };
const navItems: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'leads', label: 'Leads', icon: UsersRound },
  { id: 'properties', label: 'Properties', icon: Building2 },
  { id: 'contacts', label: 'Agents', icon: ContactRound },
  { id: 'followups', label: 'Follow-ups', icon: ClipboardList },
  { id: 'pipeline', label: 'Pipeline', icon: PanelLeft },
  { id: 'visits', label: 'Site Visits', icon: CalendarDays },
  { id: 'messages', label: 'Messages', icon: MessageSquare },
  { id: 'team', label: 'Team', icon: UserRound },
  { id: 'attendance', label: 'Attendance', icon: Clock },
  { id: 'payroll', label: 'Payroll', icon: Receipt },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'account', label: 'My Account', icon: UserRound },
];

function useGreeting() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const hour = now.getHours();
  let greeting = 'Good evening';
  if (hour >= 5 && hour < 12) greeting = 'Good morning';
  else if (hour >= 12 && hour < 17) greeting = 'Good afternoon';
  else if (hour >= 17 && hour < 22) greeting = 'Good evening';
  else greeting = 'Good night';
  return { greeting, now };
}

export default function SidebarLayout({ currentPage, onNavigate, onLogout, user, children }: SidebarLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const { greeting, now } = useGreeting();
  const { notifications, unreadCount, loading: notificationsLoading, error: notificationError, markAsRead, markAllAsRead } = useMessageNotifications();
  const handleNavigate = (page: Page) => { onNavigate(page); setMobileOpen(false); setProfileOpen(false); };
  const initials = user.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();

  return <div className="min-h-screen bg-[#f5f7fb] flex text-slate-900">
    <aside className={`fixed inset-y-0 left-0 z-50 h-dvh w-[212px] min-h-0 bg-[#071225] text-white flex flex-col transition-transform duration-300 ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
      <div className="h-[58px] px-3 flex items-center gap-2 border-b border-white/5"><img src="/Isolated_4_Bricks_Marketing_logo.png" alt="4 Bricks Marketing" className="w-9 h-9 rounded-lg object-contain shrink-0" /><div className="min-w-0 flex-1"><p className="text-[13px] font-bold truncate leading-tight">4 Bricks Marketing</p><p className="text-[9px] text-amber-400 font-semibold leading-tight">Property Management</p></div><button className="ml-auto lg:hidden shrink-0" onClick={() => setMobileOpen(false)}><X className="w-4 h-4" /></button></div>
      <nav className="flex-1 min-h-0 px-2 py-4 space-y-0.5 overflow-y-auto">{navItems.map((item) => { const Icon = item.icon; const active = currentPage === item.id; const label = item.id === 'payroll' && !user.isOwner ? 'My Salary' : item.label; return <button key={item.id} onClick={() => handleNavigate(item.id)} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[12px] font-medium transition ${active ? 'bg-[#202c40] text-white shadow-sm' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`}><Icon className="w-4 h-4 shrink-0" />{label}</button>; })}{user.isOwner && <div className="pt-4 mt-3 border-t border-white/10 space-y-1"><button onClick={() => handleNavigate('commission')} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[12px] font-medium transition ${currentPage === 'commission' ? 'bg-amber-500 text-white' : 'text-amber-300 hover:bg-amber-500/10'}`}><Calculator className="w-4 h-4" />Commission Calculator</button><button onClick={() => handleNavigate('admin')} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[12px] font-medium transition ${currentPage === 'admin' ? 'bg-amber-500 text-white' : 'text-amber-300 hover:bg-amber-500/10'}`}><Crown className="w-4 h-4" />CEO Admin Panel</button></div>}</nav>
      <div className="p-2 border-t border-white/10"><div className="rounded-xl bg-[#172239] p-2.5"><div className="flex items-center gap-2">{user.avatar ? <img src={user.avatar} alt={user.name} className="w-7 h-7 rounded-full object-cover" /> : <span className="w-7 h-7 rounded-full bg-amber-500 flex items-center justify-center text-[10px] font-bold">{initials}</span>}<div className="min-w-0"><p className="text-xs font-semibold truncate">{user.name}</p><p className="text-[10px] text-slate-400">{user.role}</p></div></div><div className="mt-2 rounded-md bg-[#0d182b] px-2 py-1 text-[9px] text-slate-300 truncate">4 Bricks Marketing</div></div><button onClick={onLogout} className="w-full flex items-center gap-2 px-3 py-2 mt-1 text-[11px] text-slate-400 hover:text-white"><LogOut className="w-3.5 h-3.5" />Log out</button></div>
    </aside>
    {mobileOpen && <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setMobileOpen(false)} />}
    <div className="flex-1 min-w-0 lg:ml-[212px]">
      <header className="h-[52px] bg-white border-b border-slate-200 px-4 md:px-5 flex items-center justify-between sticky top-0 z-30">
        <button className="lg:hidden mr-3 text-slate-600" onClick={() => setMobileOpen(true)}><Menu className="w-5 h-5" /></button>
        <div className="hidden sm:block" />
        <div className="flex items-center gap-2">
          <div className="hidden sm:block relative">
            <button onClick={() => setProjectsOpen(!projectsOpen)} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-600 hover:bg-slate-50 transition">
              <Folder className="w-3.5 h-3.5" />4 Bricks Marketing<ChevronDown className={`w-3 h-3 transition ${projectsOpen ? 'rotate-180' : ''}`} />
            </button>
            {projectsOpen && <div className="absolute top-[44px] left-0 z-50 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
              <button onClick={() => { handleNavigate('dashboard'); setProjectsOpen(false); }} className="w-full rounded-lg px-3 py-2 text-left text-xs text-slate-600 hover:bg-slate-50">Dashboard</button>
              <button onClick={() => { handleNavigate('properties'); setProjectsOpen(false); }} className="w-full rounded-lg px-3 py-2 text-left text-xs text-slate-600 hover:bg-slate-50">Properties</button>
              <button onClick={() => { handleNavigate('leads'); setProjectsOpen(false); }} className="w-full rounded-lg px-3 py-2 text-left text-xs text-slate-600 hover:bg-slate-50">Leads</button>
              <button onClick={() => { handleNavigate('reports'); setProjectsOpen(false); }} className="w-full rounded-lg px-3 py-2 text-left text-xs text-slate-600 hover:bg-slate-50">Reports</button>
            </div>}
          </div>
          <div className="hidden sm:flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs">
            <Clock className="w-3.5 h-3.5 text-slate-500" /><span className="text-slate-600 font-medium">{greeting},</span>
            <span className="font-semibold text-slate-800">{user.name.split(' ')[0]}</span><span className="text-slate-400 mx-1">|</span>
            <span className="tabular-nums text-slate-600 font-medium">{formatTime12Hour(now, { seconds: true })}</span>
          </div>
          <div className="relative">
            <button onClick={() => setNotificationsOpen(!notificationsOpen)} aria-label={unreadCount ? `Open notifications, ${unreadCount} unread` : 'Open message notifications'} className="relative rounded-lg p-2 text-slate-600 transition hover:bg-slate-50">
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">{unreadCount > 9 ? '9+' : unreadCount}</span>}
            </button>
            {notificationsOpen && <div className="absolute right-0 top-[44px] z-50 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-800">New messages</p>
                {unreadCount > 0 && <button onClick={() => { void markAllAsRead(); }} className="text-[10px] font-medium text-blue-700 hover:underline">Mark all read</button>}
              </div>
              {notificationError && <p role="alert" className="mb-2 rounded-lg bg-red-50 p-2 text-xs text-red-700">{notificationError}</p>}
              {notificationsLoading ? <p className="p-3 text-center text-xs text-slate-400">Loading notifications...</p> : notifications.length === 0 ? <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">No new messages.</p> : (
                <div className="max-h-72 space-y-1 overflow-y-auto">
                  {notifications.map((notification) => <button key={notification.id} onClick={() => { void markAsRead(notification.id); handleNavigate('messages'); setNotificationsOpen(false); }} className={`w-full rounded-lg p-2.5 text-left hover:bg-slate-50 ${notification.read_at ? '' : 'bg-blue-50/70'}`}>
                    <span className="block text-xs font-semibold text-slate-800">{notification.title}</span>
                    {notification.body && <span className="mt-0.5 block truncate text-[11px] text-slate-500">{notification.body}</span>}
                    <span className="mt-1 block text-[10px] text-slate-400">{formatTime12Hour(notification.created_at)}</span>
                  </button>)}
                </div>
              )}
              <button onClick={() => { handleNavigate('messages'); setNotificationsOpen(false); }} className="mt-2 w-full rounded-lg bg-[#10213f] px-3 py-2 text-xs font-semibold text-white">Open Messages</button>
            </div>}
          </div>
          <button onClick={() => setProfileOpen(!profileOpen)} className="w-7 h-7 rounded-full bg-[#11213d] text-white text-[10px] font-bold overflow-hidden">
            {user.avatar ? <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" /> : initials}
          </button>
          {profileOpen && <div className="absolute right-4 top-[68px] z-50 w-48 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
            <button onClick={() => handleNavigate('account')} className="w-full rounded-lg px-3 py-2 text-left text-xs text-slate-600 hover:bg-slate-50">My Account</button>
            {user.isOwner && <button onClick={() => handleNavigate('admin')} className="w-full rounded-lg px-3 py-2 text-left text-xs text-slate-600 hover:bg-slate-50">CEO Admin Panel</button>}
            <button onClick={onLogout} className="w-full rounded-lg px-3 py-2 text-left text-xs text-red-500 hover:bg-red-50">Log out</button>
          </div>}
        </div>
      </header>
      <main className="p-4 md:p-5 lg:p-6">{children}</main>
    </div>
  </div>;
}
