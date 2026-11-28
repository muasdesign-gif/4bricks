import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { SiteSettings } from '../types'

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  id: 'main',
  ceo_name: 'Hafiz Asjad Sheikh',
  ceo_image_url: '',
  logo_url: '',
  about_paragraph_1: "Based in Karachi, he specializes in residential, commercial, and plot properties across North Nazimabad and surrounding areas. His deep market knowledge and client-first approach have made him one of Karachi's most trusted real estate professionals.",
  about_paragraph_2: "Under his leadership, 4 Bricks Marketing has grown into Karachi's premier real estate platform connecting thousands of buyers, sellers, and renters with verified property listings.",
  contact_intro: 'Our expert team is ready to help you with all your real estate needs across Pakistan.',
  contact_phone: '+92 344 133 4472',
  contact_email: 'info@4bricksmarketing.com',
  whatsapp_number: '923441334472',
  office_hours_weekdays: 'Mon – Sat: 9am – 7pm',
  office_hours_sunday: 'Sun: 10am – 4pm',
  rate_economy: 2500,
  rate_standard: 3500,
  rate_premium: 4500,
  rate_luxury: 6000,
  updated_at: ''
}

export function useSiteSettings(): SiteSettings {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS)

  useEffect(() => {
    let mounted = true
    supabase.from('site_settings').select('id, ceo_name, ceo_image_url, logo_url, about_paragraph_1, about_paragraph_2, contact_intro, contact_phone, contact_email, whatsapp_number, office_hours_weekdays, office_hours_sunday, rate_economy, rate_standard, rate_premium, rate_luxury, updated_at').eq('id', 'main').maybeSingle()
      .then(({ data }) => {
        if (!mounted || !data) return
        setSettings({
          ...DEFAULT_SITE_SETTINGS,
          id: typeof data.id === 'string' ? data.id : 'main',
          ceo_name: typeof data.ceo_name === 'string' && data.ceo_name.trim() ? data.ceo_name : DEFAULT_SITE_SETTINGS.ceo_name,
          ceo_image_url: typeof data.ceo_image_url === 'string' ? data.ceo_image_url : '',
          logo_url: typeof data.logo_url === 'string' ? data.logo_url : '',
          about_paragraph_1: typeof data.about_paragraph_1 === 'string' ? data.about_paragraph_1 : DEFAULT_SITE_SETTINGS.about_paragraph_1,
          about_paragraph_2: typeof data.about_paragraph_2 === 'string' ? data.about_paragraph_2 : DEFAULT_SITE_SETTINGS.about_paragraph_2,
          contact_intro: typeof data.contact_intro === 'string' ? data.contact_intro : DEFAULT_SITE_SETTINGS.contact_intro,
          contact_phone: typeof data.contact_phone === 'string' ? data.contact_phone : DEFAULT_SITE_SETTINGS.contact_phone,
          contact_email: typeof data.contact_email === 'string' ? data.contact_email : DEFAULT_SITE_SETTINGS.contact_email,
          whatsapp_number: typeof data.whatsapp_number === 'string' ? data.whatsapp_number : DEFAULT_SITE_SETTINGS.whatsapp_number,
          office_hours_weekdays: typeof data.office_hours_weekdays === 'string' ? data.office_hours_weekdays : DEFAULT_SITE_SETTINGS.office_hours_weekdays,
          office_hours_sunday: typeof data.office_hours_sunday === 'string' ? data.office_hours_sunday : DEFAULT_SITE_SETTINGS.office_hours_sunday,
          rate_economy: typeof data.rate_economy === 'number' && data.rate_economy > 0 ? data.rate_economy : DEFAULT_SITE_SETTINGS.rate_economy,
          rate_standard: typeof data.rate_standard === 'number' && data.rate_standard > 0 ? data.rate_standard : DEFAULT_SITE_SETTINGS.rate_standard,
          rate_premium: typeof data.rate_premium === 'number' && data.rate_premium > 0 ? data.rate_premium : DEFAULT_SITE_SETTINGS.rate_premium,
          rate_luxury: typeof data.rate_luxury === 'number' && data.rate_luxury > 0 ? data.rate_luxury : DEFAULT_SITE_SETTINGS.rate_luxury,
          updated_at: typeof data.updated_at === 'string' ? data.updated_at : '',
        })
      })
    return () => { mounted = false }
  }, [])

  return settings
}
