import { Phone, Mail, MapPin, Star, Award, Building2, MessageCircle, Users } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { supabase } from '../lib/supabase'
import { Agent } from '../types'

function useCountUp(target: number, duration = 1800, start = false) {
  const [count, setCount] = useState(0)
  useEffect(() => {
    if (!start) return
    let startTime: number | null = null
    const step = (ts: number) => {
      if (!startTime) startTime = ts
      const progress = Math.min((ts - startTime) / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      setCount(Math.floor(eased * target))
      if (progress < 1) requestAnimationFrame(step)
      else setCount(target)
    }
    requestAnimationFrame(step)
  }, [target, duration, start])
  return count
}

function StatItem({ value, label, suffix = '+' }: { value: number; label: string; suffix?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [started, setStarted] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setStarted(true) },
      { threshold: 0.3 }
    )
    if (ref.current) observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  const count = useCountUp(value, 1800, started)
  return (
    <div ref={ref} className="text-center">
      <p className="font-heading text-4xl font-bold text-white">
        {count.toLocaleString()}{suffix}
      </p>
      <p className="text-white/80 text-sm mt-1">{label}</p>
    </div>
  )
}

export default function Agents() {
  const [agents, setAgents] = useState<Agent[]>([])
  const [loadingAgents, setLoadingAgents] = useState(true)

  useEffect(() => {
    supabase.from('agents').select('*').order('sort_order').order('created_at', { ascending: false }).then(({ data }) => {
      setAgents(data ?? [])
      setLoadingAgents(false)
    })
  }, [])

  const specialties = [
    { icon: Building2, title:'Residential Properties', desc:'Houses, apartments, villas' },
    { icon: Award,     title:'Commercial Real Estate', desc:'Shops, offices, warehouses' },
    { icon: Star,      title:'Luxury Homes',           desc:'Premium and high-end properties' },
    { icon: MapPin,    title:'Plots & Land',           desc:'Investment and construction plots' },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      <Header/>

      <div className="relative bg-gradient-to-r from-dark via-dark-100 to-dark pt-28 pb-20 overflow-hidden">
        <div className="absolute inset-0 opacity-10 bg-cover bg-center" style={{ backgroundImage:'url(https://images.pexels.com/photos/1546168/pexels-photo-1546168.jpeg?auto=compress&cs=tinysrgb&w=1600)' }}/>
        <div className="relative max-w-4xl mx-auto px-6 text-center">
          <p className="text-gold-400 font-semibold uppercase tracking-wider text-sm mb-3">Our Expert Team</p>
          <h1 className="font-heading text-4xl md:text-6xl font-bold text-white mb-5">Meet Our Agents</h1>
          <p className="text-gray-300 text-lg max-w-3xl mx-auto">Experienced real estate professionals dedicated to helping you find your perfect property in Pakistan.</p>
        </div>
      </div>

      <div className="bg-gradient-to-r from-gold-600 to-gold-500">
        <div className="max-w-5xl mx-auto px-6 py-10 grid grid-cols-2 md:grid-cols-4 gap-8">
          <StatItem value={50}   label="Expert Agents" />
          <StatItem value={10}   label="Years Experience" />
          <StatItem value={5000} label="Successful Deals" />
          <StatItem value={15}   label="Cities Covered" />
        </div>
      </div>

      <section className="py-16">
        <div className="max-w-7xl mx-auto px-6 md:px-10">
          <div className="text-center mb-14">
            <p className="text-gold-500 font-semibold uppercase tracking-wider text-sm mb-3">Expert Guidance</p>
            <h2 className="section-title">What Our Agents Specialize In</h2>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {specialties.map(s=>(
              <div key={s.title} className="bg-white rounded-2xl p-6 shadow-sm hover:shadow-lg transition-shadow text-center">
                <div className="w-14 h-14 bg-gold-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <s.icon size={24} className="text-gold-600"/>
                </div>
                <h3 className="font-heading font-bold text-lg text-gray-900 mb-2">{s.title}</h3>
                <p className="text-gray-500 text-sm">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-12 bg-gray-100">
        <div className="max-w-7xl mx-auto px-6 md:px-10">
          <div className="text-center mb-14">
            <p className="text-gold-500 font-semibold uppercase tracking-wider text-sm mb-3">The People Behind 4 Bricks</p>
            <h2 className="section-title">Our Property Agents</h2>
          </div>
          {loadingAgents ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {[...Array(3)].map((_,i) => <div key={i} className="h-80 bg-white rounded-2xl animate-pulse"/>)}
            </div>
          ) : agents.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <Users size={40} className="mx-auto mb-4 opacity-40"/>
              <p>Our agent profiles are being updated. Check back soon.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {agents.map(a=>(
                <div key={a.id} className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all group">
                  <div className="relative h-64 overflow-hidden">
                    {a.image_url
                      ? <img src={a.image_url} alt={a.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"/>
                      : <div className="w-full h-full bg-gray-100 flex items-center justify-center"><Users size={48} className="text-gray-300"/></div>
                    }
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent"/>
                    {a.rating && (
                      <div className="absolute top-4 right-4 bg-gold-500 text-white text-xs font-bold px-2 py-1 rounded-full flex items-center gap-1">
                        <Star size={10} fill="currentColor"/>{a.rating}
                      </div>
                    )}
                  </div>
                  <div className="p-6">
                    <h3 className="font-heading font-bold text-xl text-gray-900 mb-1">{a.name}</h3>
                    <p className="text-gold-500 text-sm font-medium mb-4">{a.role}</p>
                    {a.deals && (
                      <div className="flex items-center gap-1 text-sm text-gray-500 mb-4">
                        <Award size={14} className="text-gold-500"/>{a.deals} deals
                      </div>
                    )}
                    <div className="space-y-2 text-sm">
                      {a.phone && <a href={`tel:${a.phone}`} className="flex items-center gap-2 text-gray-600 hover:text-gold-500 transition-colors">
                        <Phone size={14} className="text-gold-500"/>{a.phone}
                      </a>}
                      {a.email && <a href={`mailto:${a.email}`} className="flex items-center gap-2 text-gray-600 hover:text-gold-500 transition-colors">
                        <Mail size={14} className="text-gold-500"/>{a.email}
                      </a>}
                    </div>
                    {a.phone && <a href={`tel:${a.phone}`} className="mt-5 w-full flex items-center justify-center gap-2 bg-gold-500 hover:bg-gold-600 text-white font-semibold py-2.5 rounded-xl transition-colors">
                      <MessageCircle size={16}/>Contact Agent
                    </a>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="py-16 bg-gradient-to-br from-dark to-dark-100">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <h2 className="font-heading text-3xl md:text-4xl font-bold text-white mb-4">Need Help Finding the Right Property?</h2>
          <p className="text-gray-400 mb-8">Our agents are ready to assist you with your property search, legal matters, and investment advice.</p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <a href="tel:+923441334472" className="bg-gold-500 hover:bg-gold-600 text-white font-bold px-8 py-4 rounded-xl transition-all flex items-center justify-center gap-2">
              <Phone size={18}/>Call CEO: 0344 133 4472
            </a>
            <a href="/contact" className="border-2 border-gold-500 text-gold-400 hover:bg-gold-500 hover:text-white font-bold px-8 py-4 rounded-xl transition-all">
              Send Inquiry
            </a>
          </div>
        </div>
      </section>

      <Footer/>
    </div>
  )
}
