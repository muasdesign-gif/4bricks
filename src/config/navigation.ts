import {
  LayoutDashboard,
  Users,
  CalendarClock,
  Building2,
  CheckSquare,
  UserCircle,
  Briefcase,
  CalendarCheck,
  CalendarOff,
  ClipboardList,
  BarChart3,
  Wallet,
  Banknote,
  Receipt,
  Percent,
  FileText,
  Bell,
  Trash2,
  History,
  Settings,
} from 'lucide-react';

export type NavItem = {
  id: string;
  label: string;
  icon: typeof LayoutDashboard;
  ceoOnly?: boolean;
};

export const ceoNav: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'clients', label: 'Clients', icon: Users },
  { id: 'followups', label: 'Follow-ups', icon: CalendarClock },
  { id: 'properties', label: 'Properties', icon: Building2 },
  { id: 'approvals', label: 'Approvals', icon: CheckSquare },
  { id: 'agents', label: 'Agents', icon: UserCircle },
  { id: 'staff', label: 'Staff', icon: Briefcase },
  { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
  { id: 'leave', label: 'Leave', icon: CalendarOff },
  { id: 'work', label: 'Daily Work', icon: ClipboardList },
  { id: 'performance', label: 'Performance', icon: BarChart3 },
  { id: 'accounts', label: 'Accounts', icon: Wallet },
  { id: 'payments', label: 'Payments', icon: Banknote },
  { id: 'payroll', label: 'Payroll', icon: Receipt },
  { id: 'commissions', label: 'Commissions', icon: Percent },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'trash', label: 'Trash', icon: Trash2 },
  { id: 'activity', label: 'Activity', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const staffNav: NavItem[] = [
  { id: 'dashboard', label: 'My Dashboard', icon: LayoutDashboard },
  { id: 'clients', label: 'My Clients', icon: Users },
  { id: 'followups', label: 'Follow-ups', icon: CalendarClock },
  { id: 'properties', label: 'Properties', icon: Building2 },
  { id: 'agents', label: 'Agents', icon: UserCircle },
  { id: 'attendance', label: 'My Attendance', icon: CalendarCheck },
  { id: 'leave', label: 'My Leave', icon: CalendarOff },
  { id: 'work', label: 'My Work', icon: ClipboardList },
  { id: 'performance', label: 'My Performance', icon: BarChart3 },
  { id: 'salary', label: 'My Salary Slips', icon: Receipt },
  { id: 'notifications', label: 'Notifications', icon: Bell },
];
