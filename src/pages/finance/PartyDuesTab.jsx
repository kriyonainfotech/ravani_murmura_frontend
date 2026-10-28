import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Users, AlertCircle, Wallet } from 'lucide-react';
import { Kpi } from '../../components/common/DashboardParts';
import CustomDropdown from '../../components/common/CustomDropdown';
import Pagination from '../../components/common/Pagination';
import usePagination from '../../hooks/usePagination';
import { FINANCE_API, money, rupees, fmtDate, toQuery } from './financeUtils';

const TYPE_OPTIONS = [
  { label: 'Customers (money to get)', value: 'customer' },
  { label: 'Suppliers (money to pay)', value: 'supplier' }
];
const SHOW_OPTIONS = [
  { label: 'Only with due', value: 'true' },
  { label: 'All parties', value: 'false' }
];

const daysSince = (d) => Math.floor((Date.now() - new Date(d).getTime()) / 86400000);

// Party Dues: total unpaid per customer / supplier across all bills (all time, not the period filter)
const PartyDuesTab = ({ refreshKey }) => {
  const [data, setData] = useState({ parties: [], totals: {} });
  const [loading, setLoading] = useState(false);
  const [type, setType] = useState('customer');
  const [onlyDue, setOnlyDue] = useState('true');
  const [search, setSearch] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${FINANCE_API}/party-dues?${toQuery({ type, onlyDue, search })}`);
      setData(res.data);
    } catch (err) {
      alert(err.response?.data?.message || 'Could not load party dues');
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, [type, onlyDue, search, refreshKey]);

  const { parties, totals } = data;
  const pager = usePagination(parties, 10, `${type}|${onlyDue}|${search}`);
  const isSupplier = type === 'supplier';
  const partyWord = isSupplier ? 'Supplier' : 'Customer';

  return (
    <>
      <div className="kpi-grid">
        <Kpi
          color="var(--color-warning)"
          icon={AlertCircle}
          label={isSupplier ? 'Total To Pay' : 'Total To Collect'}
          value={rupees(totals.due)}
          meta={`${totals.withDue || 0} ${isSupplier ? 'suppliers' : 'customers'} with due`}
        />
        <Kpi color="var(--color-success)" icon={Wallet} label={isSupplier ? 'Paid' : 'Received'} value={rupees(totals.paid)} meta={`of ${rupees(totals.total)} billed`} />
        <Kpi color="var(--color-primary)" icon={Users} label={`${partyWord}s`} value={totals.parties || 0} meta="in this list" />
      </div>

      <div className="filter-bar fin-filter">
        <input
          type="text"
          className="search-input filter-grow"
          placeholder={`Search ${partyWord.toLowerCase()} name or mobile...`}
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <div className="filter-item">
          <CustomDropdown options={TYPE_OPTIONS} value={type} onChange={opt => setType(opt.value || 'customer')} placeholder="Party type" />
        </div>
        <div className="filter-item">
          <CustomDropdown options={SHOW_OPTIONS} value={onlyDue} onChange={opt => setOnlyDue(opt.value || 'true')} placeholder="Show" />
        </div>
      </div>

      <div className="table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>{partyWord}</th>
              <th>Bills</th>
              <th className="text-right">Billed</th>
              <th className="text-right">{isSupplier ? 'Paid' : 'Received'}</th>
              <th className="text-right">Due</th>
              <th>Oldest Due</th>
            </tr>
          </thead>
          <tbody>
            {loading && !parties.length ? (
              <tr><td colSpan="6" className="cell-empty">Loading party dues...</td></tr>
            ) : parties.length === 0 ? (
              <tr><td colSpan="6" className="cell-empty">{onlyDue === 'true' ? 'No pending dues.' : 'No parties found.'}</td></tr>
            ) : pager.pageItems.map(p => (
              <tr key={p.name}>
                <td data-label={partyWord} className="cell-primary">
                  {p.name}
                  {p.mobile && <span className="cell-sub" style={{ fontWeight: 400 }}>+91 {p.mobile}</span>}
                </td>
                <td data-label="Bills">
                  {p.bills}
                  {p.dueBills > 0 && <span className="cell-sub">{p.dueBills} unpaid</span>}
                </td>
                <td data-label="Billed" className="text-right cell-right">₹{money(p.total)}</td>
                <td data-label={isSupplier ? 'Paid' : 'Received'} className="text-right cell-right text-success">₹{money(p.paid)}</td>
                <td data-label="Due" className={`text-right cell-right fw-600 ${p.due > 0 ? 'text-danger' : 'text-muted'}`}>
                  {p.due > 0 ? `₹${money(p.due)}` : '-'}
                </td>
                <td data-label="Oldest Due">
                  {p.oldestDue ? (
                    <>
                      {fmtDate(p.oldestDue)}
                      <span className={`cell-sub ${daysSince(p.oldestDue) > 30 ? 'text-danger' : ''}`}>{daysSince(p.oldestDue)} days</span>
                    </>
                  ) : '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination currentPage={pager.page} totalPages={pager.totalPages} onPageChange={pager.setPage} />
    </>
  );
};

export default PartyDuesTab;
