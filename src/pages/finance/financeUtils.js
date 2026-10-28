export const FINANCE_API = `${import.meta.env.VITE_API_URL}/finance`;

export const PAYMENT_MODES = ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Other'];
export const ACCOUNTS = ['Cash', 'Company Bank', 'Personal Bank'];

export const money = (n) => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const rupees = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-');

// Local YYYY-MM-DD (toISOString would shift the day for IST)
export const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const PERIOD_OPTIONS = [
  { label: 'This Month', value: 'month' },
  { label: 'Last Month', value: 'lastMonth' },
  { label: 'Last 3 Months', value: 'quarter' },
  { label: 'This Year', value: 'year' },
  { label: 'All Time', value: 'all' },
  { label: 'Custom Range', value: 'custom' }
];

// Period -> { from, to } query params ('' = open ended)
export const periodRange = (period, customFrom, customTo) => {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (period) {
    case 'month': return { from: ymd(new Date(y, m, 1)), to: ymd(new Date(y, m + 1, 0)) };
    case 'lastMonth': return { from: ymd(new Date(y, m - 1, 1)), to: ymd(new Date(y, m, 0)) };
    case 'quarter': return { from: ymd(new Date(y, m - 2, 1)), to: ymd(now) };
    case 'year': return { from: ymd(new Date(y, 0, 1)), to: ymd(now) };
    case 'custom': return { from: customFrom ? ymd(customFrom) : '', to: customTo ? ymd(customTo) : '' };
    default: return { from: '', to: '' };
  }
};

export const toQuery = (params) => {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== '' && v != null && v !== 'All') q.append(k, v); });
  return q.toString();
};

export const statusBadge = (status) => ({ Paid: 'badge-success', Partial: 'badge-info', Pending: 'badge-warning' }[status] || 'badge-neutral');
