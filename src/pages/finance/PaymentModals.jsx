import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { CheckCircle, Trash2 } from 'lucide-react';
import Modal from '../../components/common/Modal';
import CustomDropdown from '../../components/common/CustomDropdown';
import CustomDatePicker from '../../components/common/CustomDatePicker';
import { FINANCE_API, PAYMENT_MODES, money, fmtDate, ymd, statusBadge } from './financeUtils';
import { useAccountBalances, accountOptions } from './AccountBalances';
import { isSuperAdmin } from '../../utils/sessionGuard';

/**
 * Record money received from a customer against a sale bill.
 * `bill` preselects the bill (row from the sale book); without it the user picks one with a due.
 */
export const RecordPaymentModal = ({ isOpen, onClose, bill, onSaved }) => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  const [dueBills, setDueBills] = useState([]);
  const [selected, setSelected] = useState(null);
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState('Cash');
  const [account, setAccount] = useState('Cash');
  const [date, setDate] = useState(new Date());
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const { accounts } = useAccountBalances(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    setSelected(bill || null);
    setAmount(bill ? String(bill.due) : '');
    setMode('Cash');
    setAccount('Cash');
    setDate(new Date());
    setReference('');
    setNotes('');
    if (!bill) {
      axios.get(`${FINANCE_API}/sale-book?status=Due`)
        .then(res => setDueBills(res.data.bills || []))
        .catch(() => setDueBills([]));
    }
  }, [isOpen, bill]);

  const billOptions = dueBills.map(b => ({ value: b._id, label: `${b.billNo} · ${b.partyName} · due ₹${money(b.due)}` }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selected) return alert('Select a bill');
    const amt = Number(amount);
    if (!(amt > 0)) return alert('Enter an amount more than 0');
    if (amt > selected.due + 0.005) return alert(`Amount cannot be more than the due ₹${money(selected.due)}`);
    setSaving(true);
    try {
      await axios.post(`${FINANCE_API}/payments`, {
        billId: selected._id,
        amount: amt,
        mode,
        account,
        paymentDate: ymd(date || new Date()),
        reference,
        notes,
        createdBy: user.name || user.email || 'Admin'
      });
      onSaved?.();
      onClose();
    } catch (err) {
      alert(err.response?.data?.message || 'Error saving collection');
    }
    setSaving(false);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      title="Record Collection"
      subtitle="Money received from a customer against a sale bill"
      onSubmit={handleSubmit}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-success" disabled={saving || !selected}>
            <CheckCircle size={16} /> {saving ? 'Saving...' : 'Save Collection'}
          </button>
        </>
      }
    >
      {!bill && (
        <div className="form-group">
          <label className="form-label">Sale Bill<span className="req">*</span></label>
          <CustomDropdown
            placement="auto"
            options={billOptions}
            value={selected?._id || ''}
            onChange={opt => {
              const b = dueBills.find(x => x._id === opt.value) || null;
              setSelected(b);
              setAmount(b ? String(b.due) : '');
            }}
            placeholder={billOptions.length ? 'Select bill with due amount' : 'No bills with due amount'}
          />
        </div>
      )}

      {selected && (
        <div className="fin-bill-box">
          <div>
            <p className="detail-label">Customer</p>
            <p className="detail-value">{selected.partyName}</p>
            <p className="cell-sub">{selected.billNo} · {fmtDate(selected.date)}</p>
          </div>
          <div className="fin-bill-nums">
            <span>Bill <strong>₹{money(selected.total)}</strong></span>
            <span>Paid <strong className="text-success">₹{money(selected.paid)}</strong></span>
            <span>Due <strong className="text-danger">₹{money(selected.due)}</strong></span>
          </div>
        </div>
      )}

      <div className="form-grid">
        <div className="form-group">
          <label className="form-label">Amount<span className="req">*</span></label>
          <div className="input-affix">
            <span className="affix">₹</span>
            <input type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} required />
          </div>
          {selected && Number(amount) !== selected.due && (
            <button type="button" className="fin-link" onClick={() => setAmount(String(selected.due))}>Full due ₹{money(selected.due)}</button>
          )}
        </div>
        <div className="form-group">
          <label className="form-label">Date<span className="req">*</span></label>
          <CustomDatePicker value={date} onChange={d => setDate(d)} placeholder="Payment date" alignRight placement="auto" />
        </div>
      </div>

      <div className="form-grid">
        <div className="form-group">
          <label className="form-label">Received In<span className="req">*</span></label>
          <CustomDropdown
            placement="auto"
            options={accountOptions(accounts)}
            value={account}
            onChange={opt => opt.value && setAccount(opt.value)}
            placeholder="Select account"
          />
        </div>
        <div className="form-group">
          <label className="form-label">Payment Mode<span className="req">*</span></label>
          <CustomDropdown
            placement="auto"
            options={PAYMENT_MODES.map(m => ({ value: m, label: m }))}
            value={mode}
            onChange={opt => {
              if (!opt.value) return;
              setMode(opt.value);
              // Cash goes to the cash box; switching away from Cash moves it to the company bank
              if (opt.value === 'Cash') setAccount('Cash');
              else if (account === 'Cash') setAccount('Company Bank');
            }}
            placeholder="Select mode"
          />
        </div>
      </div>

      <div className="form-grid">
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Reference</label>
          <input type="text" className="form-input" value={reference} onChange={e => setReference(e.target.value)} placeholder={mode === 'Cheque' ? 'Cheque no.' : 'UPI / transaction ref'} />
        </div>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Notes</label>
          <input type="text" className="form-input" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional" />
        </div>
      </div>
    </Modal>
  );
};

// All collections against one sale bill, with delete
export const BillHistoryModal = ({ bill, onClose, onChanged }) => {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(false);

  const load = () => {
    if (!bill) return;
    setLoading(true);
    axios.get(`${FINANCE_API}/payments?bill=${bill._id}`)
      .then(res => setPayments(res.data.payments || []))
      .catch(() => setPayments([]))
      .finally(() => setLoading(false));
  };

  useEffect(load, [bill]);

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete ${p.paymentId} of ₹${money(p.amount)}? The amount goes back to the bill's due.`)) return;
    try {
      await axios.delete(`${FINANCE_API}/payments/${p._id}`);
      load();
      onChanged?.();
    } catch (err) {
      alert(err.response?.data?.message || 'Error deleting payment');
    }
  };

  return (
    <Modal
      isOpen={Boolean(bill)}
      onClose={onClose}
      size="lg"
      title={bill ? `Payments · ${bill.billNo}` : ''}
      subtitle={bill ? `${bill.partyName} · bill ₹${money(bill.total)}` : ''}
      footer={<button type="button" className="btn-secondary" onClick={onClose}>Close</button>}
    >
      {bill && (
        <>
          <div className="fin-bill-box">
            <div className="fin-bill-nums">
              <span>Bill <strong>₹{money(bill.total)}</strong></span>
              <span>Paid <strong className="text-success">₹{money(bill.paid)}</strong></span>
              <span>Due <strong className="text-danger">₹{money(bill.due)}</strong></span>
            </div>
            <span className={`badge ${statusBadge(bill.status)}`}>{bill.status}</span>
          </div>
          <div className="table-card">
            <table className="data-table">
              <thead>
                <tr><th>Receipt</th><th>Received In</th><th>Notes</th><th className="text-right">Amount</th><th /></tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="5" className="cell-empty">Loading...</td></tr>
                ) : payments.length === 0 ? (
                  <tr><td colSpan="5" className="cell-empty">
                    {bill.paid > 0 ? 'Marked paid at billing (older bill, no payment entries).' : 'No payments yet.'}
                  </td></tr>
                ) : payments.map(p => (
                  <tr key={p._id}>
                    <td className="cell-primary">{p.paymentId}<span className="cell-sub" style={{ fontWeight: 400 }}>{fmtDate(p.paymentDate)}</span></td>
                    <td>
                      <span className="fw-600">{p.account || 'Cash'}</span>
                      <span className="cell-sub">{[p.mode !== p.account && p.mode, p.reference].filter(Boolean).join(' · ')}</span>
                    </td>
                    <td className="text-muted">{p.notes || '-'}</td>
                    <td className="text-right fw-600">₹{money(p.amount)}</td>
                    <td className="cell-actions">
                      {isSuperAdmin() && (
                      <button className="icon-btn delete" onClick={() => handleDelete(p)} title="Delete payment"><Trash2 size={16} /></button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Modal>
  );
};
