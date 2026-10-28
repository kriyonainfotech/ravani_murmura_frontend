import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { AlertTriangle, CheckCircle } from 'lucide-react';
import Modal from '../common/Modal';
import CustomDropdown from '../common/CustomDropdown';
import CustomDatePicker from '../common/CustomDatePicker';
import { useAccountBalances, OpeningBalanceModal } from '../../pages/finance/AccountBalances';
import { FINANCE_API, money, ymd } from '../../pages/finance/financeUtils';
import './PurchasePaymentFields.css';

// touched = the user changed the amount, so stop filling it with the full due
export const emptyPurchasePayment = () => ({ amount: '', paidFrom: 'Cash', reference: '', date: new Date(), touched: false });

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// Body sent to the backend; null when nothing is paid now
export const purchasePaymentPayload = (value) => (Number(value.amount) > 0
  ? { amount: Number(value.amount), paidFrom: value.paidFrom, reference: value.reference, expenseDate: ymd(value.date || new Date()) }
  : null);

// Returns an error message for the current payment fields, or ''
export const purchasePaymentError = (value, due) => {
  const amt = Number(value.amount);
  if (value.amount === '' || amt === 0) return '';
  if (!(amt > 0)) return 'Paid amount must be more than 0';
  if (amt > due + 0.005) return `Paid amount cannot be more than the due ₹${money(due)}`;
  return '';
};

/**
 * "Payment to supplier" block. One choice first — Paid full / Pay later / Part — and only the account
 * after that; date (today) and reference stay folded unless needed.
 * total = bill amount, paid = already paid before this, value / onChange = emptyPurchasePayment() shape
 */
const PurchasePaymentFields = ({ total, paid = 0, value, onChange, reloadKey, compact = false, allowLater = true }) => {
  const { accounts, openingSet } = useAccountBalances(reloadKey);
  const [openingOpen, setOpeningOpen] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [showBalance, setShowBalance] = useState(false);
  const due = Math.max(0, round2((Number(total) || 0) - (Number(paid) || 0)));
  const amt = Number(value.amount) || 0;
  const balance = accounts.find(a => a.name === value.paidFrom)?.balance;
  const set = (patch) => onChange({ ...value, ...patch });

  // Which button is on: full while untouched or equal to the due, later when empty, else part
  const [partMode, setPartMode] = useState(false);
  const mode = !value.touched ? 'full'
    : value.amount === '' && !partMode ? 'later'
    : !partMode && Math.abs(amt - due) < 0.005 ? 'full'
    : 'part';

  // Keep "Paid Now" equal to the full due (it changes with quantity / rate) until the user edits it
  useEffect(() => {
    if (value.touched) return;
    const full = due > 0 ? String(due) : '';
    if (value.amount !== full) onChange({ ...value, amount: full });
  }, [due, value, onChange]);

  const choose = (m) => {
    setPartMode(m === 'part');
    if (m === 'full') set({ amount: due > 0 ? String(due) : '', touched: false });
    if (m === 'later') set({ amount: '', touched: true });
    if (m === 'part') set({ amount: '', touched: true });
  };

  const choices = [
    { key: 'full', label: 'Paid Full' },
    ...(allowLater ? [{ key: 'later', label: 'Pay Later' }] : []),
    { key: 'part', label: 'Part' }
  ];

  return (
    <div className={`pp-box ${compact ? 'pp-compact' : ''}`}>
      <div className="pp-head">
        <p className="pp-title">Payment</p>
        <div className="pp-nums">
          <span>Due <strong className={due > 0 ? 'text-danger' : ''}>₹{money(due)}</strong></span>
          {paid > 0 && <span>Paid <strong className="text-success">₹{money(paid)}</strong></span>}
        </div>
      </div>

      <div className="pp-choice">
        {choices.map(c => (
          <button key={c.key} type="button" className={`pp-choice-btn ${mode === c.key ? 'on' : ''}`} onClick={() => choose(c.key)} disabled={due <= 0 && c.key !== 'later'}>
            {c.label}
          </button>
        ))}
      </div>

      {mode === 'part' && (
        <div className="form-group pp-field">
          <label className="form-label">Amount Paid</label>
          <div className="input-affix">
            <span className="affix">₹</span>
            <input type="number" min="0" step="0.01" value={value.amount} onChange={e => set({ amount: e.target.value, touched: true })} placeholder="0" autoFocus />
          </div>
          {amt > due + 0.005 && <p className="form-hint text-danger">More than the due ₹{money(due)}</p>}
        </div>
      )}

      {amt > 0 && (
        <>
          <div className="form-group pp-field">
            <div className="pp-label-row">
              <label className="form-label">Paid From</label>
              <button type="button" className="pp-link" onClick={() => setShowBalance(v => !v)}>
                {showBalance ? 'Hide balance' : 'Check balance'}
              </button>
            </div>
            {/* Only names here, so the balance is not mistaken for the amount to pay */}
            <CustomDropdown
              placement="auto"
              options={accounts.map(a => ({ value: a.name, label: a.name }))}
              value={value.paidFrom}
              onChange={opt => opt.value && set({ paidFrom: opt.value })}
              placeholder="Select account"
            />
            {showBalance && (
              <div className="pp-balances">
                <span>Available balance:</span>
                {accounts.map(a => (
                  <span key={a.name} className={a.name === value.paidFrom ? 'on' : ''}>
                    {a.name} <strong>₹{money(a.balance)}</strong>
                  </span>
                ))}
              </div>
            )}
            {(balance == null || amt <= balance) && (
              <p className="form-hint">₹{money(amt)} will be paid from {value.paidFrom}</p>
            )}
            {balance != null && amt > balance && (
              <p className="form-hint text-danger pp-warn">
                <AlertTriangle size={13} /> {value.paidFrom} available balance is only ₹{money(balance)}
                <button type="button" className="pp-link" onClick={() => setOpeningOpen(true)}>Add opening balance</button>
              </p>
            )}
            {!openingSet && (balance == null || amt <= balance) && (
              <p className="form-hint pp-warn">
                Opening balance not set.
                <button type="button" className="pp-link" onClick={() => setOpeningOpen(true)}>Set it</button>
              </p>
            )}
          </div>

          <button type="button" className="pp-link pp-more" onClick={() => setShowMore(v => !v)}>
            {showMore ? 'Hide date & reference' : 'Change date / add reference'}
          </button>
          {showMore && (
            <div className="form-grid pp-field">
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Payment Date</label>
                <CustomDatePicker value={value.date} onChange={d => set({ date: d })} placeholder="Today" alignRight={!compact} placement="auto" />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Reference</label>
                <input type="text" className="form-input" value={value.reference} onChange={e => set({ reference: e.target.value })} placeholder="UPI / cheque no." />
              </div>
            </div>
          )}
        </>
      )}

      {/* Rendered on the page body so its form is not nested inside this popup's form */}
      {openingOpen && createPortal(
        <OpeningBalanceModal isOpen onClose={() => setOpeningOpen(false)} />,
        document.body
      )}
    </div>
  );
};

// Pay a completed purchase bill later (from the Purchase list)
export const PayPurchaseModal = ({ purchase, onClose, onSaved }) => {
  const [value, setValue] = useState(emptyPurchasePayment());
  const [saving, setSaving] = useState(false);
  const total = Number(purchase?.totalPrice ?? purchase?.total) || 0;
  const paid = Number(purchase?.amountPaid) || 0;
  const due = Math.max(0, total - paid);

  useEffect(() => {
    if (purchase) setValue(emptyPurchasePayment());
  }, [purchase]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!(Number(value.amount) > 0)) return alert('Enter the amount paid');
    if (!value.date) return alert('Select the payment date');
    const err = purchasePaymentError(value, due);
    if (err) return alert(err);
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    setSaving(true);
    try {
      await axios.post(`${FINANCE_API}/expenses`, {
        category: 'Purchase',
        purchaseId: purchase._id || purchase.dbId,
        ...purchasePaymentPayload(value),
        createdBy: user.name || user.email || 'Admin'
      });
      onSaved?.();
      onClose();
    } catch (error) {
      alert(error.response?.data?.message || 'Error saving payment');
    }
    setSaving(false);
  };

  return (
    <Modal
      isOpen={Boolean(purchase)}
      onClose={onClose}
      size="md"
      title={purchase ? `Pay Supplier · ${purchase.purchaseId || purchase.id}` : ''}
      subtitle={purchase ? `${purchase.supplier} · ${purchase.item}` : ''}
      onSubmit={handleSubmit}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-success" disabled={saving}><CheckCircle size={16} /> {saving ? 'Saving...' : 'Save Payment'}</button>
        </>
      }
    >
      {purchase && <PurchasePaymentFields total={total} paid={paid} value={value} onChange={setValue} reloadKey={purchase._id} allowLater={false} />}
    </Modal>
  );
};

export default PurchasePaymentFields;
