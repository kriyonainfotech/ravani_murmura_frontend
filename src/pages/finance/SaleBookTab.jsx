import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Receipt, Wallet, AlertCircle, TrendingUp, HandCoins, History, Download } from 'lucide-react';
import { Kpi } from '../../components/common/DashboardParts';
import CustomDropdown from '../../components/common/CustomDropdown';
import Pagination from '../../components/common/Pagination';
import usePagination from '../../hooks/usePagination';
import { RecordPaymentModal, BillHistoryModal } from './PaymentModals';
import { FINANCE_API, money, rupees, fmtDate, toQuery, statusBadge } from './financeUtils';
import { generateSaleBookReport } from '../../utils/pdfGenerator';

const STATUS_OPTIONS = [
  { label: 'All Bills', value: 'All' },
  { label: 'Due (Pending + Partial)', value: 'Due' },
  { label: 'Paid', value: 'Paid' },
  { label: 'Partial', value: 'Partial' },
  { label: 'Pending', value: 'Pending' }
];

// Sale Book: register of every sale bill with received / due, and collect from here
const SaleBookTab = ({ range, refreshKey, onChanged }) => {
  const [data, setData] = useState({ bills: [], totals: {} });
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [collectBill, setCollectBill] = useState(null);
  const [historyId, setHistoryId] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${FINANCE_API}/sale-book?${toQuery({ ...range, status, search })}`);
      setData(res.data);
    } catch (err) {
      alert(err.response?.data?.message || 'Could not load the sale book');
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, [range.from, range.to, status, search, refreshKey]);

  const { bills, totals } = data;
  const pager = usePagination(bills, 10, `${status}|${search}|${range.from}|${range.to}`);
  const historyBill = bills.find(b => b._id === historyId) || null;
  const collectedPct = totals.total > 0 ? Math.round((totals.paid / totals.total) * 100) : 0;

  // PDF of the bills on screen (current period + filters), oldest first
  const exportPdf = () => generateSaleBookReport({
    bills: [...bills].sort((a, b) => new Date(a.date) - new Date(b.date)),
    from: range.from,
    to: range.to
  });

  const afterChange = () => { load(); onChanged?.(); };

  return (
    <>
      <div className="kpi-grid">
        <Kpi color="var(--color-primary)" icon={Receipt} label="Total Sales" value={rupees(totals.total)} meta={`${totals.count || 0} bills`} />
        <Kpi color="var(--color-success)" icon={Wallet} label="Received" value={rupees(totals.paid)} meta={`${collectedPct}% of billed amount`} />
        <Kpi color="var(--color-warning)" icon={AlertCircle} label="Due" value={rupees(totals.due)} meta={`${bills.filter(b => b.due > 0).length} bills to collect`} />
        <Kpi color="#2a78d6" icon={TrendingUp} label="Profit" value={rupees(totals.profit)} meta="on these bills" />
      </div>

      <div className="filter-bar fin-filter">
        <input
          type="text"
          className="search-input filter-grow"
          placeholder="Search bill no, customer, mobile..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <div className="filter-item">
          <CustomDropdown options={STATUS_OPTIONS} value={status} onChange={opt => setStatus(opt.value || 'All')} placeholder="Payment status" />
        </div>
        <button type="button" className="btn-outline" onClick={exportPdf} title="Download sale book (PDF)">
          <Download size={16} /> Export PDF
        </button>
      </div>

      <div className="table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Bill</th>
              <th>Customer</th>
              <th>Sold From</th>
              <th className="text-right">Amount</th>
              <th className="text-right">Received</th>
              <th className="text-right">Due</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && !bills.length ? (
              <tr><td colSpan="8" className="cell-empty">Loading sale book...</td></tr>
            ) : bills.length === 0 ? (
              <tr><td colSpan="8" className="cell-empty">No sale bills in this period.</td></tr>
            ) : pager.pageItems.map(b => {
              const pct = b.total > 0 ? Math.min(100, (b.paid / b.total) * 100) : 0;
              return (
                <tr key={b._id}>
                  <td data-label="Bill" className="cell-primary">
                    {b.billNo}
                    <span className="cell-sub" style={{ fontWeight: 400 }}>{fmtDate(b.date)}</span>
                  </td>
                  <td data-label="Customer">
                    <span className="fw-600">{b.partyName}</span>
                    {b.partyMobile && <span className="cell-sub">+91 {b.partyMobile}</span>}
                  </td>
                  <td data-label="Sold From">
                    <span className={`badge ${b.sellFrom === 'Packaging Godown' ? 'badge-info' : 'badge-primary'}`}>
                      {b.sellFrom === 'Packaging Godown' ? 'Godown' : 'Store'}
                    </span>
                  </td>
                  <td data-label="Amount" className="text-right cell-right fw-600">₹{money(b.total)}</td>
                  <td data-label="Received" className="text-right cell-right">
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
                    <div className="action-group">
                      {b.due > 0 && (
                        <button className="btn-primary btn-sm" onClick={() => setCollectBill(b)} title="Record money received">
                          <HandCoins size={14} /> Collect
                        </button>
                      )}
                      <button className="icon-btn view" onClick={() => setHistoryId(b._id)} title="Payment history">
                        <History size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pagination currentPage={pager.page} totalPages={pager.totalPages} onPageChange={pager.setPage} />

      <RecordPaymentModal isOpen={Boolean(collectBill)} bill={collectBill} onClose={() => setCollectBill(null)} onSaved={afterChange} />
      <BillHistoryModal bill={historyBill} onClose={() => setHistoryId(null)} onChanged={afterChange} />
    </>
  );
};

export default SaleBookTab;
