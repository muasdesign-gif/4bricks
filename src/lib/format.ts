export const TIMEZONE = 'Asia/Karachi';

export function formatPKR(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return '-';
  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(date: string | null | undefined): string {
  if (!date) return '-';
  const d = new Date(date);
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: TIMEZONE,
  });
}

export function formatDateTime(date: string | null | undefined): string {
  if (!date) return '-';
  const d = new Date(date);
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: TIMEZONE,
  });
}

export function timeAgo(date: string): string {
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(date);
}

export function getGreeting(): string {
  const hour = new Date().toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: TIMEZONE });
  const h = parseInt(hour, 10);
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function normalizePhone(phone: string): string {
  let p = phone.trim().replace(/\s+/g, '');
  if (p.startsWith('+92')) p = '0' + p.slice(3);
  else if (p.startsWith('92') && p.length === 12) p = '0' + p.slice(2);
  return p;
}

export function isValidPhone(phone: string): boolean {
  const p = normalizePhone(phone);
  return /^03\d{9}$/.test(p) || /^0\d{10}$/.test(p);
}

export function todayInKarachi(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: TIMEZONE });
}

export function getStatusBadgeClass(status: string): string {
  const map: Record<string, string> = {
    'Closed Won': 'badge-success',
    'Closed Lost': 'badge-error',
    Approved: 'badge-success',
    Rejected: 'badge-error',
    Pending: 'badge-warning',
    'Pending Review': 'badge-warning',
    'Changes Requested': 'badge-warning',
    Available: 'badge-success',
    Sold: 'badge-error',
    Rented: 'badge-info',
    'On Hold': 'badge-warning',
    Archived: 'badge-neutral',
    Draft: 'badge-neutral',
    Incoming: 'badge-info',
    Assigned: 'badge-info',
    Contacted: 'badge-neutral',
    'Follow-up Required': 'badge-warning',
    'Visit Planned': 'badge-info',
    'Visit Completed': 'badge-neutral',
    Negotiation: 'badge-warning',
    Paid: 'badge-success',
    Unpaid: 'badge-warning',
    'Partially Paid': 'badge-info',
    Payable: 'badge-warning',
    Posted: 'badge-success',
    Reversed: 'badge-error',
  };
  return map[status] || 'badge-neutral';
}
