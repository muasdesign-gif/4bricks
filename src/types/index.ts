export type Page = 'dashboard' | 'leads' | 'followups' | 'pipeline' | 'visits' | 'messages' | 'team' | 'reports' | 'settings' | 'account' | 'properties' | 'contacts' | 'attendance' | 'admin' | 'commission' | 'payroll';

export type AdminTab = 'overview' | 'agents' | 'leads' | 'properties';

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  avatar: string;
  isOwner: boolean;
  agentId?: string | null;
}

export interface Message {
  id: string;
  sender_id: string;
  recipient_id: string | null;
  text: string;
  created_at: string;
  sender?: { id: string; full_name: string | null; avatar_url: string | null } | null;
}

export interface Attendance {
  id: string;
  user_id: string;
  clock_in: string;
  clock_out: string | null;
  created_at: string;
  user?: { id: string; full_name: string | null; avatar_url: string | null } | null;
}

export interface SharedContact {
  id: string;
  name: string;
  phone: string;
  area: string | null;
  block: string | null;
  company: string | null;
  notes: string | null;
  created_by: string;
  created_at: string;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  avatar_url: string | null;
  is_active: boolean;
  phone?: string | null;
  created_at?: string;
}

export interface Agent {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: string;
  status: 'Active' | 'Inactive';
  avatar_url: string | null;
  join_date: string | null;
  created_at: string;
}

export interface Lead {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  property_interest: string | null;
  area: string | null;
  budget: string | null;
  source: string | null;
  status: string;
  assigned_agent_id: string | null;
  assigned_to: string | null;
  assigned_seen_at: string | null;
  notes: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  assigned_agent?: { id: string; name: string; email: string | null } | null;
}

export interface Property {
  id: string;
  title: string;
  property_type: string;
  status: string;
  description?: string | null;
  bank_loan?: boolean;
  assigned_staff_id?: string | null;
  assigned_staff?: { id: string; full_name: string | null; phone: string | null } | null;
  owner_name?: string | null;
  owner_phone?: string | null;
  price: string | null;
  location: string | null;
  city?: string | null;
  address?: string | null;
  area_unit?: string | null;
  bedrooms: number;
  bathrooms: number;
  area: string | null;
  image_url: string | null;
  image_urls?: string[] | null;
  video_url: string | null;
  approved: boolean;
  created_by: string;
  created_at: string;
}
