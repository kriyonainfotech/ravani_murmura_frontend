import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { Banknote, Building2, User, Pencil, CheckCircle } from 'lucide-react';
import Modal from '../../components/common/Modal';
import CustomDatePicker from '../../components/common/CustomDatePicker';
import { FINANCE_API, ACCOUNTS, money, rupees, ymd, fmtDate } from './financeUtils';
import './AccountBalances.css';
import { isSuperAdmin } from '../../utils/sessionGuard';

export const ACCOUNT_ICON = { Cash: Banknote, 'Company Bank': Building2, 'Personal Bank': User };

// Fired after opening balances change so every balance on screen reloads
const ACCOUNTS_CHANGED = 'finance-accounts-changed';

// Current balance of Cash / Company Bank / Personal Bank; reloads when refreshKey changes
export const useAccountBalances = (refreshKey) => {
  const [accounts, setAccounts] = useState(ACCOUNTS.map(name => ({ name, opening: 0, received: 0, spent: 0, balance: 0 })));
  const [openingSet, setOpeningSet] = useState(true);
  const load = useCallback(() => {
    axios.get(`${FINANCE_API}/accounts`)
      .then(res => {
        setAccounts(res.data.accounts || []);
        setOpeningSet(res.data.openingSet !== false);
      })
      .catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load, refreshKey]);
  useEffect(() => {
    window.addEventListener(ACCOUNTS_CHANGED, load);
    return () => window.removeEventListener(ACCOUNTS_CHANGED, load);
  }, [load]);
  return { accounts, openingSet, reload: load };
};

// Dropdown options that show the balance next to each account
export const accountOptions = (accounts) => accounts.map(a => ({ value: a.name, label: `${a.name}  (Available balance ₹${money(a.balance)})` }));

/**
 * Opening entry: how much money Cash, Company Bank and Personal Bank had on the day you start
 * using the app. Collections add to it and expenses (incl. purchase payments) take from it.
 */
export const OpeningBalanceModal = ({ isOpen, onClose, onSaved }) => {
  const { accounts } = useAccountBalances(isOpen);
  const [values, setValues] = useState({});
  const [date, setDate] = useState(new Date());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const v = {};
    accounts.forEach(a => { v[a.name] = a.opening ? String(a.opening) : ''; });
    setValues(v);
    const saved = accounts.find(a => a.openingDate)?.openingDate;
    setDate(saved ? new Date(saved) : new Date());
  }, [isOpen, accounts]);

  const totalOpening = ACCOUNTS.reduce((s, n) => s + (Number(values[n]) || 0), 0);

  const handleSave = async (e) => {
    e.preventDefault();
    // Can be opened from inside another popup's form (purchase payment): don't submit that one too
    e.stopPropagation();
    if (ACCOUNTS.some(n => values[n] !== '' && values[n] !== undefined && !(Number(values[n]) >= 0))) {
      alert('Opening balance cannot be negative');
      return;
    }
    setSaving(true);
    try {
      const balances = {};
      ACCOUNTS.forEach(n => { balances[n] = Number(values[n]) || 0; });
      await axios.put(`${FINANCE_API}/accounts/opening`, { balances, date: ymd(date || new Date()) });
      window.dispatchEvent(new Event(ACCOUNTS_CHANGED));
      onSaved?.();
      onClose();
    } catch (err) {
      alert(err.response?.data?.message || 'Error saving opening balances');
    }
    setSaving(false);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      title="Opening Balance"
      subtitle="Money in each account on the day you start entries here"
      onSubmit={handleSave}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-success" disabled={saving}><CheckCircle size={16} /> {saving ? 'Saving...' : 'Save Opening Balance'}</button>
        </>
      }
    >
      <div className="form-group">
        <label className="form-label">Balance as on<span className="req">*</span></label>
        <CustomDatePicker value={date} onChange={d => setDate(d)} placeholder="Select date" placement="auto" />
      </div>

      <div className="ob-list">
        {accounts.map(a => {
          const Icon = ACCOUNT_ICON[a.name] || Banknote;
          const opening = Number(values[a.name]) || 0;
          return (
            <div key={a.name} className="ob-row">
              <span className="ob-icon"><Icon size={16} /></span>
              <div className="ob-name">
                <span className="fw-600">{a.name}</span>
                {(a.received > 0 || a.spent > 0) && (
                  <span className="cell-sub">available balance ₹{money(opening + a.received - a.spent)}</span>
                )}
              </div>
              <div className="input-affix ob-input">
                <span className="affix">₹</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={values[a.name] ?? ''}
                  onChange={e => setValues(v => ({ ...v, [a.name]: e.target.value }))}
                  placeholder="0"
                />
              </div>
            </div>
          );
        })}
        <div className="ob-row ob-total">
          <span className="fw-600">Total opening</span>
          <strong>₹{money(totalOpening)}</strong>
        </div>
      </div>
      <p className="form-hint" style={{ marginBottom: 0 }}>
        Collections are added to these accounts and expenses / purchase payments are taken from them.
        You can change the opening balance any time.
      </p>
    </Modal>
  );
};

/**
 * History of one account: every collection in and expense out with the balance after it,
 * so a minus balance can be traced to the entry that caused it.
 */
export const AccountLedgerModal = ({ name, onClose, onSetOpening }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!name) return;
    setData(null);
    setError('');
    axios.get(`${FINANCE_API}/accounts/${encodeURIComponent(name)}/ledger`)
      .then(res => setData(res.data))
      .catch(err => setError(err.response?.data?.message || 'Could not load the history'));
  }, [name]);

  // Entry that took the balance below 0 (last time it crossed), entries come newest first
  const wentMinus = (() => {
    if (!data || data.balance >= 0) return null;
    const list = data.entries;
    for (let i = 0; i < list.length; i++) {
      const before = i + 1 < list.length ? list[i + 1].balance : data.opening;
      if (list[i].balance < 0 && before >= 0) return list[i];
    }
    return list[list.length - 1] || null;
  })();

  return (
    <Modal
      isOpen={!!name}
      onClose={onClose}
      size="lg"
      title={name ? `${name} · History` : ''}
      subtitle="Every rupee in and out, newest first"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onSetOpening}>Set Opening Balance</button>
          <button type="button" className="btn-primary" onClick={onClose}>Close</button>
        </>
      }
    >
      {error && <div className="alert alert-error">{error}</div>}
      {!data && !error && <p className="text-muted">Loading...</p>}
      {data && (
        <>
          <div className="lg-head">
            <div><span className="cell-sub">Available balance</span><strong className={data.balance < 0 ? 'text-danger' : ''}>{rupees(data.balance)}</strong></div>
            <div><span className="cell-sub">Opening</span><strong>{rupees(data.opening)}</strong>{data.openingDate && <span className="cell-sub">{fmtDate(data.openingDate)}</span>}</div>
          </div>

          {wentMinus && (
            <div className="alert alert-error lg-why">
              <strong>Why minus?</strong> {name} had only {rupees(wentMinus.balance + wentMinus.amount)} when
              {' '}<strong>{wentMinus.ref}</strong> ({wentMinus.title}) paid {rupees(wentMinus.amount)} on {fmtDate(wentMinus.date)}.
              <br />Fix: set the right opening balance, or delete that entry in Expense and pay it from another account.
            </div>
          )}

          {data.entries.length === 0 ? (
            <p className="text-muted">No entries yet.</p>
          ) : (
            <ul className="lg-list">
              {data.entries.map(e => (
                <li key={`${e.kind}-${e._id}`} className={`lg-row ${e === wentMinus ? 'lg-cause' : ''}`}>
                  <div className="lg-main">
                    <span className="fw-600">{e.title}</span>
                    <span className="cell-sub">{fmtDate(e.date)} · {e.ref}{e.sub ? ` · ${e.sub}` : ''}</span>
                  </div>
                  <span className={`lg-amt ${e.kind === 'IN' ? 'in' : 'out'}`}>{e.kind === 'IN' ? '+' : '−'}{rupees(e.amount)}</span>
                  <span className={`lg-bal ${e.balance < 0 ? 'text-danger' : ''}`}>{rupees(e.balance)}</span>
                </li>
              ))}
              <li className="lg-row lg-opening">
                <div className="lg-main"><span className="fw-600">Opening balance</span></div>
                <span className="lg-amt" />
                <span className="lg-bal">{rupees(data.opening)}</span>
              </li>
            </ul>
          )}
        </>
      )}
    </Modal>
  );
};

/**
 * One row of cards: Cash / Company Bank / Personal Bank (balance + edit opening) and a summary card.
 * flow / flowLabel: this tab's amount per account for the period, e.g. { Cash: 500 } + 'collected'
 * summary: { label, value, meta } for the last card (defaults to the total balance)
 */
export const AccountBalances = ({ refreshKey, onChanged, flow, flowLabel, summary }) => {
  const { accounts } = useAccountBalances(refreshKey);
  const [editing, setEditing] = useState(false);
  const [ledgerFor, setLedgerFor] = useState(null);
  const total = accounts.reduce((s, a) => s + a.balance, 0);

  return (
    <>
      <div className="fin-accounts">
        {accounts.map(a => {
          const Icon = ACCOUNT_ICON[a.name] || Banknote;
          return (
            <div
              key={a.name}
              className="fin-account fin-account-click"
              role="button"
              tabIndex={0}
              onClick={() => setLedgerFor(a.name)}
              onKeyDown={e => { if (e.key === 'Enter') setLedgerFor(a.name); }}
              title="See every entry of this account"
            >
              <span className="fin-account-icon"><Icon size={16} /></span>
              <div className="fin-account-main">
                <span className="fin-account-name">{a.name}</span>
                <span className="cell-sub">Available balance</span>
                <strong className={a.balance < 0 ? 'text-danger' : ''}>{rupees(a.balance)}</strong>
                <span className="cell-sub">
                  {flow ? `${rupees(flow[a.name])} ${flowLabel} this period` : `+${rupees(a.received)} in · -${rupees(a.spent)} out`}
                </span>
                <span className="cell-sub">opening {rupees(a.opening)}{a.openingDate ? ` · ${fmtDate(a.openingDate)}` : ''}</span>
                <span className={`fin-account-why ${a.balance < 0 ? 'text-danger' : ''}`}>
                  {a.balance < 0 ? 'In minus — tap to see why' : 'Tap for history'}
                </span>
              </div>
              {isSuperAdmin() && (
              <button type="button" className="icon-btn edit" onClick={e => { e.stopPropagation(); setEditing(true); }} title="Set opening balance">
                <Pencil size={14} />
              </button>
              )}
            </div>
          );
        })}
        <div className="fin-account fin-account-total">
          <div className="fin-account-main">
            {summary ? (
              <>
                <span className="fin-account-name">{summary.label}</span>
                <strong>{summary.value}</strong>
                <span className="cell-sub">{summary.meta}</span>
              </>
            ) : (
              <>
                <span className="fin-account-name">Total Available Balance</span>
                <strong className={total < 0 ? 'text-danger' : ''}>{rupees(total)}</strong>
                <span className="cell-sub">all accounts</span>
              </>
            )}
          </div>
        </div>
      </div>

      <OpeningBalanceModal isOpen={editing} onClose={() => setEditing(false)} onSaved={onChanged} />
      <AccountLedgerModal
        name={ledgerFor}
        onClose={() => setLedgerFor(null)}
        onSetOpening={() => { setLedgerFor(null); setEditing(true); }}
      />
    </>
  );
};
