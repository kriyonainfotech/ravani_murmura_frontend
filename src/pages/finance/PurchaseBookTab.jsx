import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { ShoppingCart, Wallet, AlertCircle, Banknote } from 'lucide-react';
import { Kpi } from '../../components/common/DashboardParts';
import CustomDropdown from '../../components/common/CustomDropdown';
import Pagination from '../../components/common/Pagination';
import usePagination from '../../hooks/usePagination';
import { AddExpenseModal } from './ExpenseTab';
import { FINANCE_API, money, rupees, fmtDate, toQuery, statusBadge } from './financeUtils';

const STATUS_OPTIONS = [
  { label: 'All Bills', value: 'All' },
  { label: 'Due (Pending + Partial)', value: 'Due' },
  { label: 'Paid', value: 'Paid' },
  { label: 'Partial', value: 'Partial' },
  { label: 'Pending', value: 'Pending' }
];

// Purchase Book: every supplier bill with paid / due, and pay from here (saved as a Purchase expense)
const PurchaseBookTab = ({ range, refreshKey, onChanged }) => {
  const [data, setData] = useState({ bills: [], totals: {} });
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [payBill, setPayBill] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${FINANCE_API}/purchase-book?${toQuery({ ...range, status, search })}`);
      setData(res.data);
    } catch (err) {
      alert(err.response?.data?.message || 'Could not load the purchase book');
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, [range.from, range.to, status, search, refreshKey]);

  const { bills, totals } = data;
  const pager = usePagination(bills, 10, `${status}|${search}|${range.from}|${range.to}`);
  const paidPct = totals.total > 0 ? Math.round((totals.paid / totals.total) * 100) : 0;

  const afterChange = () => { load(); onChanged?.(); };

  return (
    <>
      <div className="kpi-grid">
        <Kpi color="var(--color-primary)" icon={ShoppingCart} label="Total Purchase" value={rupees(totals.total)} meta={`${totals.count || 0} bills`} />
        <Kpi color="var(--color-success)" icon={Wallet} label="Paid" value={rupees(totals.paid)} meta={`${paidPct}% of bill amount`} />
        <Kpi color="var(--color-warning)" icon={AlertCircle} label="To Pay" value={rupees(totals.due)} meta={`${bills.filter(b => b.due > 0).length} bills unpaid`} />
      </div>

      <div className="filter-bar fin-filter">
        <input
          type="text"
          className="search-input filter-grow"
          placeholder="Search bill no, supplier, mobile, item..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <div className="filter-item">
          <CustomDropdown options={STATUS_OPTIONS} value={status} onChange={opt => setStatus(opt.value || 'All')} placeholder="Payment status" />
        </div>
      </div>

      <div className="table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Bill</th>
              <th>Supplier</th>
              <th>Item</th>
              <th className="text-right">Amount</th>
              <th className="text-right">Paid</th>
              <th className="text-right">Due</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && !bills.length ? (
              <tr><td colSpan="8" className="cell-empty">Loading purchase book...</td></tr>
            ) : bills.length === 0 ? (
              <tr><td colSpan="8" className="cell-empty">No purchase bills in this period.</td></tr>
            ) : pager.pageItems.map(b => {
              const pct = b.total > 0 ? Math.min(100, (b.paid / b.total) * 100) : 0;
              return (
                <tr key={b._id}>
                  <td data-label="Bill" className="cell-primary">
                    {b.billNo}
                    {b.billNumber && (
                      <span className="cell-sub" style={{ fontWeight: 500, color: 'var(--color-primary, #e11d48)' }}>
                        Bill: {b.billNumber}
                      </span>
                    )}
                    <span className="cell-sub" style={{ fontWeight: 400 }}>{fmtDate(b.date)}</span>
                  </td>
                  <td data-label="Supplier">
                    <span className="fw-600">{b.partyName}</span>
                    {b.partyMobile && <span className="cell-sub">+91 {b.partyMobile}</span>}
                  </td>
                  <td data-label="Item">
                    {b.item}
                    <span className="cell-sub">{b.quantity} kg × ₹{money(b.rate)}</span>
                  </td>
                  <td data-label="Amount" className="text-right cell-right fw-600">₹{money(b.total)}</td>
                  <td data-label="Paid" className="text-right cell-right">
                    <span className="text-success">₹{money(b.paid)}</span>
                    <span className="fin-progress"><span style={{ width: `${pct}%` }} /></span>
                  </td>
                  <td data-label="Due" className={`text-right cell-right fw-600 ${b.due > 0 ? 'text-danger' : 'text-muted'}`}>
                    {b.due > 0 ? `₹${money(b.due)}` : '-'}
                  </td>
                  <td data-label="Status" className="cell-status">
                    <span className={`badge ${statusBadge(b.status)}`}>{b.status}</span>
                  </td>
                  <td data-label="Actions" className="cell-actions">
                    {b.due > 0 && (
                      <button className="btn-primary btn-sm" onClick={() => setPayBill(b)} title="Pay the supplier">
                        <Banknote size={14} /> Pay
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pagination currentPage={pager.page} totalPages={pager.totalPages} onPageChange={pager.setPage} />

      <AddExpenseModal isOpen={Boolean(payBill)} presetBill={payBill} onClose={() => setPayBill(null)} onSaved={afterChange} />
    </>
  );
};

export default PurchaseBookTab;
