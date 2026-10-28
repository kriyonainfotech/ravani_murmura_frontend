import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Trash2, Download } from 'lucide-react';
import { AccountBalances } from './AccountBalances';
import CustomDropdown from '../../components/common/CustomDropdown';
import Pagination from '../../components/common/Pagination';
import usePagination from '../../hooks/usePagination';
import { RecordPaymentModal } from './PaymentModals';
import { FINANCE_API, ACCOUNTS, money, rupees, fmtDate, toQuery } from './financeUtils';
import { generateCollectionReport } from '../../utils/pdfGenerator';
import { isSuperAdmin } from '../../utils/sessionGuard';

const ACCOUNT_FILTER = [{ label: 'All Accounts', value: 'All' }, ...ACCOUNTS.map(a => ({ label: a, value: a }))];

// Collection: money received from customers against sale bills
const CollectionTab = ({ range, refreshKey, onChanged }) => {
  const [data, setData] = useState({ payments: [], totals: { byAccount: {} } });
  const [pendingDue, setPendingDue] = useState({ due: 0, count: 0 });
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [account, setAccount] = useState('All');
  const [isAddOpen, setIsAddOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [payRes, dueRes] = await Promise.all([
        axios.get(`${FINANCE_API}/payments?${toQuery({ ...range, account, search })}`),
        axios.get(`${FINANCE_API}/sale-book?status=Due`)
      ]);
      setData(payRes.data);
      setPendingDue({ due: dueRes.data.totals.due, count: dueRes.data.totals.count });
    } catch (err) {
      alert(err.response?.data?.message || 'Could not load collections');
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, [range.from, range.to, account, search, refreshKey]);

  const { payments, totals } = data;
  const byAccount = totals.byAccount || {};
  const pager = usePagination(payments, 10, `${account}|${search}|${range.from}|${range.to}`);

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete receipt ${p.paymentId} of ₹${money(p.amount)}? Bill ${p.billNo} will show this amount as due again.`)) return;
    try {
      await axios.delete(`${FINANCE_API}/payments/${p._id}`);
      afterChange();
    } catch (err) {
      alert(err.response?.data?.message || 'Error deleting payment');
    }
  };

  // PDF of the receipts on screen (current period + filters), oldest first
  const exportPdf = () => generateCollectionReport({
    payments: [...payments].sort((a, b) => new Date(a.paymentDate) - new Date(b.paymentDate)),
    stillDue: pendingDue.due,
    from: range.from,
    to: range.to
  });

  const afterChange = () => { load(); onChanged?.(); };

  return (
    <>
      <AccountBalances
        refreshKey={refreshKey}
        onChanged={onChanged}
        flow={byAccount}
        flowLabel="collected"
        summary={{
          label: 'Collected',
          value: rupees(totals.amount),
          meta: `${totals.count || 0} ${totals.count === 1 ? 'receipt' : 'receipts'} · ${rupees(pendingDue.due)} still due`
        }}
      />

      <div className="filter-bar fin-filter">
        <input
          type="text"
          className="search-input filter-grow"
          placeholder="Search receipt, bill no, customer, reference..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <div className="filter-item">
          <CustomDropdown options={ACCOUNT_FILTER} value={account} onChange={opt => setAccount(opt.value || 'All')} placeholder="Received In" />
        </div>
        <button type="button" className="btn-outline" onClick={exportPdf} title="Download collection report (PDF)">
          <Download size={16} /> Export PDF
        </button>
        <button type="button" className="btn-primary" onClick={() => setIsAddOpen(true)}>
          <Plus size={16} /> Record Collection
        </button>
      </div>

      <div className="table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Receipt</th>
              <th>Sale Bill</th>
              <th>Customer</th>
              <th>Received In</th>
              <th>Notes</th>
              <th className="text-right">Amount</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && !payments.length ? (
              <tr><td colSpan="7" className="cell-empty">Loading collections...</td></tr>
            ) : payments.length === 0 ? (
              <tr><td colSpan="7" className="cell-empty">No collections in this period. Use "Record Collection" or "Collect" in the Sale Book.</td></tr>
            ) : pager.pageItems.map(p => (
              <tr key={p._id}>
                <td data-label="Receipt" className="cell-primary">
                  {p.paymentId}
                  <span className="cell-sub" style={{ fontWeight: 400 }}>{fmtDate(p.paymentDate)}</span>
                </td>
                <td data-label="Sale Bill" className="fw-600">{p.billNo}</td>
                <td data-label="Customer">{p.partyName}</td>
                <td data-label="Received In">
                  <span className={`badge ${p.account === 'Cash' ? 'badge-success' : p.account === 'Personal Bank' ? 'badge-warning' : 'badge-info'}`}>{p.account || 'Cash'}</span>
                  {/* mode only when it adds something (Cash into Cash is obvious) */}
                  <span className="cell-sub">{[p.mode !== p.account && p.mode, p.reference].filter(Boolean).join(' · ')}</span>
                </td>
                <td data-label="Notes" className="text-muted">{p.notes || '-'}</td>
                <td data-label="Amount" className="text-right cell-right fw-600 text-success">₹{money(p.amount)}</td>
                <td data-label="Actions" className="cell-actions">
                  {isSuperAdmin() && (
                  <button className="icon-btn delete" onClick={() => handleDelete(p)} title="Delete receipt">
                    <Trash2 size={16} />
                  </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination currentPage={pager.page} totalPages={pager.totalPages} onPageChange={pager.setPage} />

      <RecordPaymentModal isOpen={isAddOpen} bill={null} onClose={() => setIsAddOpen(false)} onSaved={afterChange} />
    </>
  );
};

export default CollectionTab;
