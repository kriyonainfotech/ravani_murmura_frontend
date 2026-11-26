export const TEAM_API = `${import.meta.env.VITE_API_URL || 'http://localhost:5000/api'}/team`;

export const money = (n) => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const rupees = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

export const fmtDate = (d) => {
  if (!d) return '-';
  const date = new Date(d);
  if (isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

// Return YYYY-MM-DD in local time
export const ymd = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

// Return current month in YYYY-MM
export const currentMonthStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const formatMonthLabel = (monthStr) => {
  if (!monthStr || !monthStr.includes('-')) return '';
  const [y, m] = monthStr.split('-').map(Number);
  const date = new Date(y, m - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
};

export const DEPARTMENTS = [
  'General',
  'Packaging',
  'Roasting',
  'Dispatch',
  'Store',
  'Office'
];

export const ROLES = [
  'Worker',
  'Machine Operator',
  'Packaging Worker',
  'Roaster Incharge',
  'Helper',
  'Driver',
  'Supervisor',
  'Manager',
  'Accountant',
  'Other'
];

export const ACCOUNTS = ['Cash', 'Company Bank', 'Personal Bank'];
export const PAYMENT_MODES = ['Cash', 'UPI', 'Bank Transfer', 'Other'];

export const statusBadge = (status) => {
  switch (status) {
    case 'Paid':
    case 'Active':
    case 'Present':
      return 'badge-success';
    case 'Partial':
    case 'Partially Deducted':
    case 'Half Day':
      return 'badge-warning';
    case 'Unpaid':
    case 'Inactive':
    case 'Absent':
      return 'badge-danger';
    case 'Pending':
    case 'Paid Leave':
      return 'badge-info';
    default:
      return 'badge-neutral';
  }
};
