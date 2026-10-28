import React, { useState, useMemo } from 'react';
import { BookOpen, HandCoins, Wallet, Landmark, ShoppingCart, Users } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import CustomDropdown from '../../components/common/CustomDropdown';
import CustomDatePicker from '../../components/common/CustomDatePicker';
import SaleBookTab from './SaleBookTab';
import CollectionTab from './CollectionTab';
import ExpenseTab from './ExpenseTab';
import PurchaseBookTab from './PurchaseBookTab';
import PartyDuesTab from './PartyDuesTab';
import { OpeningBalanceModal, useAccountBalances } from './AccountBalances';
import { PERIOD_OPTIONS, periodRange } from './financeUtils';
import './PaymentFinance.css';

const TABS = [
  { key: 'salebook', label: 'Sale Book', icon: BookOpen },
  { key: 'collection', label: 'Collection', icon: HandCoins },
  { key: 'expense', label: 'Expense', icon: Wallet },
  { key: 'purchasebook', label: 'Purchase Book', icon: ShoppingCart },
  { key: 'dues', label: 'Party Dues', icon: Users }
];

// Payment & Finance: Sale Book, Collection, Expense, Purchase Book and Party Dues tabs, linked to the sale and purchase bills
const PaymentFinance = () => {
  const [activeTab, setActiveTab] = useState('salebook');
  const [period, setPeriod] = useState('month');
  const [customFrom, setCustomFrom] = useState(null);
  const [customTo, setCustomTo] = useState(null);
  // Bumped after any payment so the other tabs reload fresh numbers when opened
  const [refreshKey, setRefreshKey] = useState(0);

  const [openingOpen, setOpeningOpen] = useState(false);
  const { openingSet } = useAccountBalances(refreshKey);

  const range = useMemo(() => periodRange(period, customFrom, customTo), [period, customFrom, customTo]);
  const tabProps = { range, refreshKey, onChanged: () => setRefreshKey(k => k + 1) };

  return (
    <main className="page fin-page">
      <PageHeader title="Payment & Finance" subtitle="Sale bills, customer collections and expenses in one place">
        <div className="fin-head-actions">
          <div className="fin-period">
            <CustomDropdown options={PERIOD_OPTIONS} value={period} onChange={opt => setPeriod(opt.value || 'month')} placeholder="Period" />
          </div>
          {period === 'custom' && (
            <div className="fin-range">
              <CustomDatePicker value={customFrom} onChange={setCustomFrom} placeholder="From" />
              <span className="text-muted">to</span>
              <CustomDatePicker value={customTo} onChange={setCustomTo} placeholder="To" alignRight />
            </div>
          )}
          <button type="button" className="btn-outline fin-opening-btn" onClick={() => setOpeningOpen(true)}>
            <Landmark size={16} /> <span>Opening Balance</span>
          </button>
        </div>
      </PageHeader>

      {!openingSet && (
        <div className="alert alert-warning ob-banner">
          <p>
            <strong>Set your opening balance first.</strong> Enter how much money is in Cash, Company Bank and
            Personal Bank today, so purchase payments and expenses have money to come from.
          </p>
          <button type="button" className="btn-primary" onClick={() => setOpeningOpen(true)}>
            <Landmark size={16} /> Set Opening Balance
          </button>
        </div>
      )}
      <OpeningBalanceModal isOpen={openingOpen} onClose={() => setOpeningOpen(false)} onSaved={tabProps.onChanged} />

      <div className="tabs fin-tabs">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button key={key} className={`tab ${activeTab === key ? 'active' : ''}`} onClick={() => setActiveTab(key)}>
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>

      {activeTab === 'salebook' && <SaleBookTab {...tabProps} />}
      {activeTab === 'collection' && <CollectionTab {...tabProps} />}
      {activeTab === 'expense' && <ExpenseTab {...tabProps} />}
      {activeTab === 'purchasebook' && <PurchaseBookTab {...tabProps} />}
      {activeTab === 'dues' && <PartyDuesTab {...tabProps} />}
    </main>
  );
};

export default PaymentFinance;
