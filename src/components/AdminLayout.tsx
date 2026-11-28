import { ReactNode, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LayoutDashboard, Building2, MessageSquare, LogOut, Menu, Plus, ExternalLink, Users, Settings } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useSiteSettings } from '../hooks/useSiteSettings'

export default function AdminLayout({ children, title }: { children: ReactNode; title: string }) {
  const location  = useLocation()
  const navigate  = useNavigate()
  const { signOut, user } = useAuth()
  const settings = useSiteSettings()
  const [open, setOpen] = useState(false)

  const handleSignOut = async () => { await signOut(); navigate('/admin/login') }

  const navItems = [
    { icon: LayoutDashboard, label: 'Dashboard',  to: '/admin' },
    { icon: Building2,       label: 'Properties', to: '/admin/properties' },
    { icon: Users,           label: 'Agents',     to: '/admin/agents' },
    { icon: MessageSquare,   label: 'Inquiries',  to: '/admin/inquiries' },
    { icon: Settings,        label: 'Site Settings', to: '/admin/settings' },
  ]

  const Sidebar = () => (
    <div className="flex flex-col h-full">
      <div className="p-6 border-b border-gray-800">
        <img src={settings.logo_url || '/WhatsApp_Image_2026-07-07_at_2.04.44_PM-removebg-preview.png'} alt="4 Bricks" className="h-10 max-w-full object-contain brightness-0 invert"/>
        <p className="text-gray-400 text-xs mt-1">Admin Portal</p>
      </div>
      <nav className="flex-1 p-4 space-y-1">
        {navItems.map(item => {
          const active = location.pathname === item.to || (item.to !== '/admin' && location.pathname.startsWith(item.to))
          return (
            <Link key={item.to} to={item.to} onClick={() => setOpen(false)}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-medium text-sm transition-all ${active ? 'bg-gold-500 text-white' : 'text-gray-400 hover:text-white hover:bg-white/10'}`}>
              <item.icon size={18}/>{item.label}
            </Link>
          )
        })}
      </nav>
      <div className="p-4 border-t border-gray-800">
        <Link to="/admin/properties/add" className="flex items-center gap-2 bg-gold-500/10 hover:bg-gold-500/20 text-gold-400 px-4 py-3 rounded-xl text-sm font-medium w-full transition-all">
          <Plus size={16}/>Add New Property
        </Link>
      </div>
      <div className="p-4 border-t border-gray-800">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-8 h-8 bg-gold-500 rounded-full flex items-center justify-center text-white text-sm font-bold">A</div>
          <div className="flex-1 min-w-0">
            <p className="text-white text-sm font-medium truncate">{user?.email}</p>
            <p className="text-gray-500 text-xs">Administrator</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link to="/" target="_blank" className="flex-1 flex items-center justify-center gap-1 text-gray-400 hover:text-white text-xs py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 transition-all">
            <ExternalLink size={12}/>Site
          </Link>
          <button onClick={handleSignOut} className="flex-1 flex items-center justify-center gap-1 text-gray-400 hover:text-red-400 text-xs py-2 px-3 rounded-lg bg-white/5 hover:bg-red-500/10 transition-all">
            <LogOut size={12}/>Logout
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <aside className="hidden lg:flex flex-col w-60 bg-gray-900 fixed inset-y-0 left-0 z-30"><Sidebar/></aside>
      {open && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setOpen(false)}/>
          <aside className="relative flex flex-col w-64 bg-gray-900 z-10"><Sidebar/></aside>
        </div>
      )}
      <div className="flex-1 lg:ml-60 flex flex-col min-h-screen">
        <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button onClick={() => setOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-gray-100"><Menu size={20}/></button>
            <h1 className="font-heading text-xl font-bold text-gray-900">{title}</h1>
          </div>
          <Link to="/admin/properties/add" className="btn-gold text-sm py-2 px-4 hidden md:flex items-center gap-1.5"><Plus size={15}/>Add Property</Link>
        </header>
        <main className="flex-1 p-6 md:p-8">{children}</main>
      </div>
    </div>
  )
}
