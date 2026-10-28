import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Trash2, Download, CheckCircle, AlertTriangle } from 'lucide-react';
import Modal from '../../components/common/Modal';
import CustomDropdown from '../../components/common/CustomDropdown';
import CustomDatePicker from '../../components/common/CustomDatePicker';
import Pagination from '../../components/common/Pagination';
import usePagination from '../../hooks/usePagination';
import { FINANCE_API, ACCOUNTS, money, rupees, fmtDate, ymd, toQuery } from './financeUtils';
import { generateExpenseReport } from '../../utils/pdfGenerator';
import { AccountBalances, useAccountBalances, accountOptions } from './AccountBalances';
import { isSuperAdmin } from '../../utils/sessionGuard';

const DEFAULT_CATEGORIES = ['Purchase', 'Operational', 'Salary / Payout', 'Other'];
const isPurchase = (c) => String(c || '').toLowerCase() === 'purchase';

const CATEGORY_BADGE = { Purchase: 'badge-info', Operational: 'badge-warning', 'Salary / Payout': 'badge-primary' };
const categoryBadge = (c) => CATEGORY_BADGE[c] || 'badge-neutral';

const paidToLabel = (category) => {
  if (isPurchase(category)) return 'Supplier';
  if (category === 'Salary / Payout') return 'Employee / Person';
  return 'Paid To';
};

// Add an expense; category Purchase is paid against a purchase bill.
// presetBill (a purchase-book row) opens it ready to pay that bill.
export const AddExpenseModal = ({ isOpen, onClose, categories = DEFAULT_CATEGORIES, onCategoryAdded = () => {}, onSaved, presetBill = null }) => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const { accounts } = useAccountBalances(isOpen);
  const [category, setCategory] = useState('');
  const [paidFrom, setPaidFrom] = useState('Cash');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date());
  const [paidTo, setPaidTo] = useState('');
  const [description, setDescription] = useState('');
  const [reference, setReference] = useState('');
  const [dueBills, setDueBills] = useState([]);
  const [bill, setBill] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setCategory(presetBill ? 'Purchase' : '');
    setPaidFrom('Cash');
    setAmount(presetBill ? String(presetBill.due) : '');
    setDate(new Date());
    setPaidTo(presetBill ? presetBill.partyName : '');
    setDescription('');
    setReference('');
    setBill(presetBill);
  }, [isOpen, presetBill]);

  // Purchase bills with something still to pay
  useEffect(() => {
    if (!isOpen || !isPurchase(category)) return;
    axios.get(`${FINANCE_API}/purchase-book?status=Due`)
      .then(res => setDueBills(res.data.bills || []))
      .catch(() => setDueBills([]));
  }, [isOpen, category]);

  const pickCategory = (c) => {
    setCategory(c);
    if (!isPurchase(c)) setBill(null);
  };

  const pickBill = (b) => {
    setBill(b);
    setAmount(b ? String(b.due) : '');
    setPaidTo(b ? b.partyName : '');
  };

  const sourceBalance = accounts.find(a => a.name === paidFrom)?.balance;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!category) return alert('Select a category');
    if (isPurchase(category) && !bill) return alert('Select the purchase bill');
    const amt = Number(amount);
    if (!(amt > 0)) return alert('Enter an amount more than 0');
    if (bill && amt > bill.due + 0.005) return alert(`Amount cannot be more than the due ₹${money(bill.due)}`);
    setSaving(true);
    try {
      await axios.post(`${FINANCE_API}/expenses`, {
        category,
        paidFrom,
        amount: amt,
        expenseDate: ymd(date || new Date()),
        purchaseId: bill?._id,
        paidTo,
        description,
        reference,
        createdBy: user.name || user.email || 'Admin'
      });
      onSaved?.();
      onClose();
    } catch (err) {
      alert(err.response?.data?.message || 'Error saving expense');
    }
    setSaving(false);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      title="Add Expense"
      subtitle="Money paid out: purchase bills, salaries, running costs"
      onSubmit={handleSubmit}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-success" disabled={saving}>
            <CheckCircle size={16} /> {saving ? 'Saving...' : 'Save Expense'}
          </button>
        </>
      }
    >
      <div className="form-group">
        <label className="form-label">Category<span className="req">*</span></label>
        <CustomDropdown
          placement="auto"
          options={categories.map(c => ({ value: c, label: c }))}
          value={category}
          onChange={opt => pickCategory(opt.value || '')}
          onAddNew={(name) => {
            const existing = categories.find(c => c.toLowerCase() === name.toLowerCase());
            if (!existing) onCategoryAdded(name);
            pickCategory(existing || name);
          }}
          placeholder="Select category or type a new one"
        />
      </div>

      {isPurchase(category) && (
        <>
          <div className="form-group">
            <label className="form-label">Purchase Bill<span className="req">*</span></label>
            <CustomDropdown
              placement="auto"
              options={dueBills.map(b => ({ value: b._id, label: `${b.billNo} · ${b.partyName} · due ₹${money(b.due)}` }))}
              value={bill?._id || ''}
              onChange={opt => pickBill(dueBills.find(b => b._id === opt.value) || null)}
              placeholder={dueBills.length ? 'Select purchase bill with due amount' : 'No purchase bills with due amount'}
            />
          </div>
          {bill && (
            <div className="fin-bill-box">
              <div>
                <p className="detail-label">Supplier</p>
                <p className="detail-value">{bill.partyName}</p>
                <p className="cell-sub">{bill.billNo} · {bill.item} · {fmtDate(bill.date)}</p>
              </div>
              <div className="fin-bill-nums">
                <span>Bill <strong>₹{money(bill.total)}</strong></span>
                <span>Paid <strong className="text-success">₹{money(bill.paid)}</strong></span>
                <span>Due <strong className="text-danger">₹{money(bill.due)}</strong></span>
              </div>
            </div>
          )}
        </>
      )}

      <div className="form-group">
        <label className="form-label">Paid From<span className="req">*</span></label>
        <CustomDropdown
          placement="auto"
          options={accountOptions(accounts)}
          value={paidFrom}
          onChange={opt => opt.value && setPaidFrom(opt.value)}
          placeholder="Select account"
        />
        {sourceBalance != null && Number(amount) > sourceBalance && (
          <p className="form-hint text-danger fin-warn">
            <AlertTriangle size={13} /> {paidFrom} available balance is only ₹{money(sourceBalance)}. Balance will go negative.
          </p>
        )}
      </div>

      <div className="form-grid">
        <div className="form-group">
          <label className="form-label">Amount<span className="req">*</span></label>
          <div className="input-affix">
            <span className="affix">₹</span>
            <input type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} required />
          </div>
          {bill && Number(amount) !== bill.due && (
            <button type="button" className="fin-link" onClick={() => setAmount(String(bill.due))}>Full due ₹{money(bill.due)}</button>
          )}
        </div>
        <div className="form-group">
          <label className="form-label">Date<span className="req">*</span></label>
          <CustomDatePicker value={date} onChange={d => setDate(d)} placeholder="Expense date" alignRight placement="auto" />
        </div>
      </div>

      <div className="form-grid">
        <div className="form-group">
          <label className="form-label">{paidToLabel(category)}</label>
          <input type="text" className="form-input" value={paidTo} onChange={e => setPaidTo(e.target.value)} placeholder="Name" />
        </div>
        <div className="form-group">
          <label className="form-label">Reference</label>
          <input type="text" className="form-input" value={reference} onChange={e => setReference(e.target.value)} placeholder="UPI / cheque / bill no." />
        </div>
      </div>

      <div className="form-group" style={{ marginBottom: 0 }}>
        <label className="form-label">Description</label>
        <input type="text" className="form-input" value={description} onChange={e => setDescription(e.target.value)} placeholder="e.g. Electricity bill, October salary, diesel" />
      </div>
    </Modal>
  );
};

// Expense: everything paid out, by paid-from account and category
const ExpenseTab = ({ range, refreshKey, onChanged }) => {
  const [data, setData] = useState({ expenses: [], totals: { bySource: {}, byCategory: {} } });
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [purchaseDue, setPurchaseDue] = useState({ due: 0, count: 0 });
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [paidFrom, setPaidFrom] = useState('All');
  const [isAddOpen, setIsAddOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [expRes, catRes, dueRes] = await Promise.all([
        axios.get(`${FINANCE_API}/expenses?${toQuery({ ...range, category, paidFrom, search })}`),
        axios.get(`${FINANCE_API}/expense-categories`),
        axios.get(`${FINANCE_API}/purchase-book?status=Due`)
      ]);
      setData(expRes.data);
      setCategories(prev => [...new Set([...catRes.data.categories, ...prev])]);
      setPurchaseDue({ due: dueRes.data.totals.due, count: dueRes.data.totals.count });
    } catch (err) {
      alert(err.response?.data?.message || 'Could not load expenses');
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, [range.from, range.to, category, paidFrom, search, refreshKey]);

  const { expenses, totals } = data;
  const bySource = totals.bySource || {};
  const byCategory = totals.byCategory || {};
  const pager = usePagination(expenses, 10, `${category}|${paidFrom}|${search}|${range.from}|${range.to}`);

  const handleDelete = async (e) => {
    const extra = e.purchase ? ` Purchase ${e.billNo} will show this amount as due again.` : '';
    if (!window.confirm(`Delete ${e.expenseId} of ₹${money(e.amount)}?${extra}`)) return;
    try {
      await axios.delete(`${FINANCE_API}/expenses/${e._id}`);
      afterChange();
    } catch (err) {
      alert(err.response?.data?.message || 'Error deleting expense');
    }
  };

  // PDF of the entries on screen (current period + filters), oldest first
  const exportPdf = () => generateExpenseReport({
    expenses: [...expenses].sort((a, b) => new Date(a.expenseDate) - new Date(b.expenseDate)),
    categories,
    from: range.from,
    to: range.to
  });

  const afterChange = () => { load(); onChanged?.(); };

  return (
    <>
      <AccountBalances
        refreshKey={refreshKey}
        onChanged={onChanged}
        flow={bySource}
        flowLabel="spent"
        summary={{
          label: 'Total Expense',
          value: rupees(totals.amount),
          meta: `${totals.count || 0} ${totals.count === 1 ? 'entry' : 'entries'} · ${rupees(purchaseDue.due)} purchase due`
        }}
      />

      <div className="filter-bar fin-filter">
        <input
          type="text"
          className="search-input filter-grow"
          placeholder="Search expense, paid to, description, bill no..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <div className="filter-item">
          <CustomDropdown
            options={[
              { label: 'All Categories', value: 'All' },
              // period total next to each category that has spending
              ...categories.map(c => ({ label: byCategory[c] ? `${c}  ·  ${rupees(byCategory[c])}` : c, value: c }))
            ]}
            value={category}
            onChange={opt => setCategory(opt.value || 'All')}
            placeholder="Category"
          />
        </div>
        <div className="filter-item">
          <CustomDropdown
            options={[{ label: 'All Accounts', value: 'All' }, ...ACCOUNTS.map(s => ({ label: s, value: s }))]}
            value={paidFrom}
            onChange={opt => setPaidFrom(opt.value || 'All')}
            placeholder="Paid From"
          />
        </div>
        <button type="button" className="btn-outline" onClick={exportPdf} title="Download expense report (PDF)">
          <Download size={16} /> Export PDF
        </button>
        <button type="button" className="btn-primary" onClick={() => setIsAddOpen(true)}>
          <Plus size={16} /> Add Expense
        </button>
      </div>

      <div className="table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Expense</th>
              <th>Category</th>
              <th>Paid To / Details</th>
              <th>Paid From</th>
              <th className="text-right">Amount</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && !expenses.length ? (
              <tr><td colSpan="6" className="cell-empty">Loading expenses...</td></tr>
            ) : expenses.length === 0 ? (
              <tr><td colSpan="6" className="cell-empty">No expenses in this period. Click "Add Expense" to add one.</td></tr>
            ) : pager.pageItems.map(e => (
              <tr key={e._id}>
                <td data-label="Expense" className="cell-primary">
                  {e.expenseId}
                  <span className="cell-sub" style={{ fontWeight: 400 }}>{fmtDate(e.expenseDate)}</span>
                </td>
                <td data-label="Category">
                  <span className={`badge ${categoryBadge(e.category)}`}>{e.category}</span>
                  {e.billNo && <span className="cell-sub">{e.billNo}</span>}
                </td>
                <td data-label="Paid To / Details">
                  <span className="fw-600">{e.paidTo || '-'}</span>
                  {(e.description || e.reference) && (
                    <span className="cell-sub">{[e.description, e.reference && `Ref ${e.reference}`].filter(Boolean).join(' · ')}</span>
                  )}
                </td>
                <td data-label="Paid From">{e.paidFrom}</td>
                <td data-label="Amount" className="text-right cell-right fw-600 text-danger">₹{money(e.amount)}</td>
                <td data-label="Actions" className="cell-actions">
                  {isSuperAdmin() && (
                  <button className="icon-btn delete" onClick={() => handleDelete(e)} title="Delete expense">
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

      <AddExpenseModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        categories={categories}
        onCategoryAdded={(name) => setCategories(prev => (prev.some(c => c.toLowerCase() === name.toLowerCase()) ? prev : [...prev, name]))}
        onSaved={afterChange}
      />
    </>
  );
};

export default ExpenseTab;
