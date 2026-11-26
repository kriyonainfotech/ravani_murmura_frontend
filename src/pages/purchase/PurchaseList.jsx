import React, { useState, useEffect } from 'react';
import Pagination from '../../components/common/Pagination';
import { Eye, Edit, Trash2, Download, Plus, ShoppingCart, Scale, IndianRupee, Clock, CheckCircle2, AlertTriangle, Send } from 'lucide-react';
import Modal from '../../components/common/Modal';
import PageHeader from '../../components/common/PageHeader';
import CustomDatePicker from '../../components/common/CustomDatePicker';
import CustomDropdown from '../../components/common/CustomDropdown';
import AddPurchaseModal from '../../components/purchase/AddPurchaseModal';
import CompletePurchaseModal from '../../components/purchase/CompletePurchaseModal';
import EditPurchaseModal from '../../components/purchase/EditPurchaseModal';
import { PayPurchaseModal } from '../../components/purchase/PurchasePaymentFields';
import { LossSummary } from '../../components/common/LossSplit';
import { generatePurchaseBill, generatePurchaseReport } from '../../utils/pdfGenerator';
import CostingUnitSelector from '../../components/common/CostingUnitSelector';
import { useCostingUnit, COSTING_UNITS } from '../../context/CostingUnitContext';
import './PurchaseList.css';
import { isSuperAdmin } from '../../utils/sessionGuard';

const PurchaseList = () => {
  const [purchasesData, setPurchasesData] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [dateFilterMode, setDateFilterMode] = useState('All Dates');
  const [singleDate, setSingleDate] = useState(new Date());
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [viewItem, setViewItem] = useState(null);
  const [completeModalItem, setCompleteModalItem] = useState(null);
  const [editItemModal, setEditItemModal] = useState(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [payItem, setPayItem] = useState(null);
  const [statusItem, setStatusItem] = useState(null);
  const [purchaseViewUnit, setPurchaseViewUnit] = useState('theli');

  const { costingUnit, convertCost, formatCost, getUnitLabel, getUnitName } = useCostingUnit();

  const filterModeOptions = [
    { label: 'All Dates', value: 'All Dates' },
    { label: 'By Month', value: 'By Month' },
    { label: 'Single Date', value: 'Single Date' },
    { label: 'Date Range', value: 'Date Range' },
  ];

  const monthOptions = [
    { label: 'January', value: 1 }, { label: 'February', value: 2 },
    { label: 'March', value: 3 }, { label: 'April', value: 4 },
    { label: 'May', value: 5 }, { label: 'June', value: 6 },
    { label: 'July', value: 7 }, { label: 'August', value: 8 },
    { label: 'September', value: 9 }, { label: 'October', value: 10 },
    { label: 'November', value: 11 }, { label: 'December', value: 12 }
  ];

  const yearOptions = Array.from({ length: 10 }, (_, i) => {
    const year = new Date().getFullYear() - 5 + i;
    return { label: year.toString(), value: year };
  });

  // Fetch purchases from backend
  const fetchPurchases = async () => {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/purchases`);
      if (response.ok) {
        const data = await response.json();
        // Map database fields to UI fields
        const formattedData = data.map(item => ({
          ...item,
          id: item.purchaseId || item._id,
          billNumber: item.billNumber || '',
          partyMobileNumber: item.partyMobileNumber || '',
          date: new Date(item.purchaseDate).toISOString().split('T')[0],
          total: item.totalPrice,
          dbId: item._id
        }));
        setPurchasesData(formattedData);
      }
    } catch (error) {
      console.error('Error fetching purchases:', error);
    }
  };

  useEffect(() => {
    fetchPurchases();
  }, []);

  const handleDelete = async (dbId) => {
    if (window.confirm('Are you sure you want to delete this purchase?')) {
      try {
        const response = await fetch(`${import.meta.env.VITE_API_URL}/purchases/${dbId}`, {
          method: 'DELETE',
        });
        if (response.ok) {
          setPurchasesData(purchasesData.filter(item => item.dbId !== dbId));
        }
      } catch (error) {
        console.error('Error deleting purchase:', error);
      }
    }
  };

  const handleCompleteConfirm = async (item, receivedQty, loss, payment, extra = {}) => {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/purchases/${item.dbId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: 'Completed',
          receivedQty,
          loss,
          payment,
          billNumber: extra.billNumber,
          partyMobileNumber: extra.partyMobileNumber,
          paidBy: user.name || user.email || ''
        })
      });
      if (response.ok) {
        await fetchPurchases();
        setCompleteModalItem(null);
      } else {
        const err = await response.json().catch(() => ({}));
        alert(err.message || 'Could not complete the purchase');
      }
    } catch (error) {
      console.error('Error completing purchase:', error);
    }
  };

  const filteredData = purchasesData.filter(item => {
    const q = searchTerm.toLowerCase();
    const matchesSearch = (item.id && item.id.toLowerCase().includes(q)) ||
                          (item.billNumber && item.billNumber.toLowerCase().includes(q)) ||
                          (item.partyMobileNumber && item.partyMobileNumber.includes(q)) ||
                          (item.supplier && item.supplier.toLowerCase().includes(q)) ||
                          (item.item && item.item.toLowerCase().includes(q));
    // Date matching based on filter mode
    let matchesDate = true;
    const itemDate = new Date(item.date);
    itemDate.setHours(0, 0, 0, 0);

    if (dateFilterMode === 'Single Date' && singleDate) {
      const sDate = new Date(singleDate);
      sDate.setHours(0, 0, 0, 0);
      matchesDate = itemDate.getTime() === sDate.getTime();
    } else if (dateFilterMode === 'Date Range') {
      const start = startDate ? new Date(startDate) : null;
      if (start) start.setHours(0, 0, 0, 0);
      const end = endDate ? new Date(endDate) : null;
      if (end) end.setHours(0, 0, 0, 0);

      if (start && end) {
        matchesDate = itemDate >= start && itemDate <= end;
      } else if (start) {
        matchesDate = itemDate >= start;
      } else if (end) {
        matchesDate = itemDate <= end;
      }
    } else if (dateFilterMode === 'By Month') {
      const itemMonth = itemDate.getMonth() + 1; // 1-12
      const itemYear = itemDate.getFullYear();
      matchesDate = itemMonth === Number(selectedMonth) && itemYear === Number(selectedYear);
    }

    return matchesSearch && matchesDate;
  });

  // Summary numbers follow the search + date filters (not the status tab)
  const receivedOf = (row) => Number(row.receivedQuantity ?? row.quantity) || 0;
  const pendingRows = filteredData.filter(r => r.status !== 'Completed');
  const completedRows = filteredData.filter(r => r.status === 'Completed');
  const stats = {
    count: filteredData.length,
    orderedKg: filteredData.reduce((a, r) => a + (Number(r.quantity) || 0), 0),
    // Bill value of everything bought vs money actually paid to suppliers
    billed: filteredData.reduce((a, r) => a + (Number(r.total) || 0), 0),
    paid: filteredData.reduce((a, r) => a + Math.min(Number(r.amountPaid) || 0, Number(r.total) || 0), 0),
    pendingCount: pendingRows.length,
    pendingKg: pendingRows.reduce((a, r) => a + (Number(r.quantity) || 0), 0),
    completedCount: completedRows.length,
    receivedKg: completedRows.reduce((a, r) => a + receivedOf(r), 0),
    shortKg: completedRows.reduce((a, r) => a + Math.max(0, (Number(r.quantity) || 0) - receivedOf(r)), 0),
  };

  // Tabs follow the combined Status column: not arrived / received with money due / received and paid
  const dueOf = (r) => Math.max(0, (Number(r.total) || 0) - (Number(r.amountPaid) || 0));
  const tabMatch = {
    All: () => true,
    Pending: (r) => r.status !== 'Completed',
    Due: (r) => r.status === 'Completed' && dueOf(r) > 0.005,
    Paid: (r) => r.status === 'Completed' && dueOf(r) <= 0.005,
  };
  const statusFilteredData = filteredData.filter(tabMatch[statusFilter] || tabMatch.All);

  const totalPages = Math.ceil(statusFilteredData.length / itemsPerPage);
  const currentData = statusFilteredData.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const fmtNum = (n) => (Number.isInteger(n) ? n.toLocaleString('en-IN') : n.toLocaleString('en-IN', { maximumFractionDigits: 2 }));
  const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '?';

  const money = (n) => (Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  const payInfo = (row) => {
    const total = Number(row.total) || 0;
    const paid = Math.min(Number(row.amountPaid) || 0, total);
    const due = Math.max(0, total - paid);
    const status = total > 0 && due <= 0.005 ? 'Paid' : paid > 0 ? 'Partly Paid' : 'Unpaid';
    const accounts = [...new Set((row.payments || []).map(p => p.paidFrom))];
    return { paid, due, status, accounts };
  };
  const payBadge = { Paid: 'badge-success', 'Partly Paid': 'badge-info', Unpaid: 'badge-warning' };
  // Short label for the combined Status badge
  const statusOf = (row) => {
    if (row.status !== 'Completed') return { label: 'Not arrived', cls: 'badge-neutral' };
    const p = payInfo(row);
    if (p.due <= 0.005) return { label: 'Paid', cls: 'badge-success' };
    return p.paid > 0 ? { label: 'Part paid', cls: 'badge-info' } : { label: 'Due', cls: 'badge-warning' };
  };
  const fmtDay = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-');

  const createdByLabel = (createdBy) => (createdBy === 'Super Admin' ? 'Super Admin' : `${createdBy} (Store)`);

  return (
    <main className="page purchase-page">
      <PageHeader title="Purchases" subtitle="Raw material purchases from suppliers and their delivery status">
        <button className="btn-primary" onClick={() => setIsAddModalOpen(true)}>
          <Plus size={16} /> Add Purchase
        </button>
      </PageHeader>

      <div className="filter-bar pl-filter">
        <div className="filter-grow">
          <input
            type="text"
            className="search-input"
            placeholder="Search ID or Item..."
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
          />
        </div>

        <div className="filter-item">
          <CustomDropdown
            options={filterModeOptions}
            value={dateFilterMode}
            onChange={(opt) => { if (opt.value) { setDateFilterMode(opt.value); setCurrentPage(1); } }}
            placeholder="Filter by Date"
          />
        </div>

        {dateFilterMode === 'By Month' && (
          <>
            <div className="filter-item purchase-filter-sm">
              <CustomDropdown
                options={monthOptions}
                value={Number(selectedMonth)}
                onChange={(opt) => { if (opt.value) { setSelectedMonth(opt.value); setCurrentPage(1); } }}
                placeholder="Month"
              />
            </div>
            <div className="filter-item purchase-filter-sm">
              <CustomDropdown
                options={yearOptions}
                value={Number(selectedYear)}
                onChange={(opt) => { if (opt.value) { setSelectedYear(opt.value); setCurrentPage(1); } }}
                placeholder="Year"
              />
            </div>
          </>
        )}

        {dateFilterMode === 'Single Date' && (
          <div className="filter-item">
            <CustomDatePicker value={singleDate} onChange={(d) => { setSingleDate(d); setCurrentPage(1); }} placeholder="Select Date" />
          </div>
        )}

        {dateFilterMode === 'Date Range' && (
          <>
            <div className="filter-item">
              <CustomDatePicker value={startDate} onChange={(d) => { setStartDate(d); setCurrentPage(1); }} placeholder="Start Date" />
            </div>
            <div className="filter-item">
              <CustomDatePicker value={endDate} onChange={(d) => { setEndDate(d); setCurrentPage(1); }} placeholder="End Date" alignRight={true} />
            </div>
          </>
        )}

        <button className="btn-outline" onClick={() => generatePurchaseReport(filteredData)}>
          <Download size={16} /> Generate Report
        </button>
      </div>

      <div className="kpi-grid pl-kpis">
        <div className="kpi-card" style={{ '--kpi-color': '#2a78d6' }}>
          <span className="kpi-icon"><ShoppingCart size={18} /></span>
          <p className="kpi-label">Total Purchases</p>
          <p className="kpi-value">{stats.count}</p>
          <p className="kpi-meta">
            {fmtNum(stats.orderedKg)} KG ordered{stats.orderedKg > 0 ? ` · avg ₹${fmtNum(Math.round((stats.billed / stats.orderedKg) * 100) / 100)}/KG` : ''}
          </p>
        </div>
        <div className="kpi-card" style={{ '--kpi-color': 'var(--color-primary)' }}>
          <span className="kpi-icon"><IndianRupee size={18} /></span>
          <p className="kpi-label">Paid to Suppliers</p>
          <p className="kpi-value">₹{fmtNum(Math.round(stats.paid * 100) / 100)}</p>
          <p className="kpi-meta">
            {stats.count === 0
              ? 'No purchases yet'
              : `₹${fmtNum(Math.round((stats.billed - stats.paid) * 100) / 100)} due · bills ₹${fmtNum(Math.round(stats.billed * 100) / 100)}`}
          </p>
        </div>
        <div className="kpi-card" style={{ '--kpi-color': 'var(--color-warning)' }}>
          <span className="kpi-icon"><Clock size={18} /></span>
          <p className="kpi-label">Pending Delivery</p>
          <p className="kpi-value">{stats.pendingCount}</p>
          <p className="kpi-meta">{fmtNum(stats.pendingKg)} KG on the way</p>
        </div>
        <div className="kpi-card" style={{ '--kpi-color': 'var(--color-success)' }}>
          <span className="kpi-icon"><CheckCircle2 size={18} /></span>
          <p className="kpi-label">Received</p>
          <p className="kpi-value">{stats.completedCount}</p>
          <p className="kpi-meta">{fmtNum(stats.receivedKg)} KG in godown</p>
        </div>
        <div className="kpi-card" style={{ '--kpi-color': 'var(--color-danger)' }}>
          <span className="kpi-icon"><AlertTriangle size={18} /></span>
          <p className="kpi-label">Short / Waste</p>
          <p className="kpi-value">{fmtNum(stats.shortKg)} <span>KG</span></p>
          <p className="kpi-meta">{stats.orderedKg > 0 ? `${Math.round((stats.shortKg / Math.max(1, stats.receivedKg + stats.shortKg)) * 1000) / 10}% of delivered orders` : '—'}</p>
        </div>
      </div>

      <div className="tabs pl-tabs">
        {[
          { key: 'All', label: 'All', count: stats.count },
          { key: 'Pending', label: 'To Complete', count: stats.pendingCount },
          { key: 'Due', label: 'Due', count: filteredData.filter(tabMatch.Due).length },
          { key: 'Paid', label: 'Paid', count: filteredData.filter(tabMatch.Paid).length },
        ].map(t => (
          <button
            key={t.key}
            type="button"
            className={`tab ${statusFilter === t.key ? 'active' : ''}`}
            onClick={() => { setStatusFilter(t.key); setCurrentPage(1); }}
          >
            {t.label} <span className="tab-count">{t.count}</span>
          </button>
        ))}
      </div>

      <div className="table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Purchase ID</th>
              <th className="col-merged">Date</th>
              <th>Supplier</th>
              <th>Item</th>
              <th>Qty (KG)</th>
              <th className="col-merged">Received (KG)</th>
              <th className="col-merged">Rate</th>
              <th className="text-right">Total Price</th>
              <th>Status</th>
              <th>Created By</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {currentData.map((row) => (
              <tr key={row.id}>
                <td data-label="Purchase ID" className="cell-primary">
                  {row.id}
                  {row.billNumber && (
                    <span className="cell-sub" style={{ fontWeight: 500, color: 'var(--color-primary, #e11d48)' }}>
                      Bill: {row.billNumber}
                    </span>
                  )}
                  <span className="cell-sub desktop-only" style={{ fontWeight: 400 }}>{row.date}</span>
                </td>
                <td data-label="Date" className="col-merged">{row.date}</td>
                <td data-label="Supplier">
                  <div className="pl-party">
                    <span className="pl-avatar desktop-only">{initials(row.supplier)}</span>
                    <div>
                      <span className="fw-600">{row.supplier}</span>
                      {row.partyMobileNumber && <span className="cell-sub">+91 {row.partyMobileNumber}</span>}
                    </div>
                  </div>
                </td>
                <td data-label="Item">
                  {row.item}
                  {row.costingUnit && (
                    <span className="badge badge-neutral" style={{ marginLeft: 6, fontSize: '10px', textTransform: 'capitalize' }}>
                      {row.costingUnit}
                    </span>
                  )}
                </td>
                <td data-label="Qty (KG)">
                  {(() => {
                    const ordered = Number(row.quantity) || 0;
                    const received = receivedOf(row);
                    const done = row.status === 'Completed';
                    const pct = ordered > 0 ? Math.min(100, Math.round((received / ordered) * 100)) : 0;
                    const short = Math.max(0, ordered - received);
                    return (
                      <div className="pl-qty">
                        <span className="fw-600">{fmtNum(ordered)} KG</span>
                        <div className="pl-meter"><span className={done ? (short > 0 ? 'short' : 'full') : 'pending'} style={{ width: done ? `${pct}%` : '100%' }} /></div>
                        <span className={`cell-sub ${done && short > 0 ? 'text-danger' : ''}`}>
                          {!done ? 'Awaiting delivery' : short > 0 ? `Received ${fmtNum(received)} · ${fmtNum(short)} short` : `Received in full`}
                        </span>
                      </div>
                    );
                  })()}
                </td>
                <td data-label="Received (KG)" className="col-merged">
                  {row.status === 'Completed' ? (row.receivedQuantity ?? row.quantity) : '-'}
                </td>
                <td data-label="Rate" className="col-merged">₹{row.rate}</td>
                <td data-label="Total Price" className="text-right cell-right fw-600 text-success">
                  ₹{money(row.total)}
                  <span className="cell-sub desktop-only" style={{ fontWeight: 400 }}>@ ₹{row.rate}/KG</span>
                </td>
                {/* One badge for delivery + payment; the details and actions open in a popup */}
                <td data-label="Status" className="cell-status">
                  {(() => {
                    // First time: one button to enter the received quantity and payment together
                    if (row.status !== 'Completed') {
                      return (
                        <button type="button" className="btn-success btn-sm" onClick={() => setCompleteModalItem(row)}>
                          <CheckCircle2 size={14} /> Pay &amp; Complete
                        </button>
                      );
                    }
                    const s = statusOf(row);
                    return (
                      <button type="button" className={`badge ${s.cls} pl-status-btn`} onClick={() => setStatusItem(row)} title="See details">
                        {s.label}
                      </button>
                    );
                  })()}
                </td>
                <td data-label="Created By" className="text-muted">{createdByLabel(row.createdBy)}</td>
                <td data-label="Actions" className="cell-actions">
                  <div className="action-group">
                    <button className="icon-btn download" onClick={() => generatePurchaseBill(row)} title="Download PDF">
                      <Download size={16} />
                    </button>
                    <button className="icon-btn view" onClick={() => { setViewItem(row); setPurchaseViewUnit(row.costingUnit || 'theli'); }} title="View Details">
                      <Eye size={16} />
                    </button>
                    {isSuperAdmin() && (
                    <button className="icon-btn edit" onClick={() => setEditItemModal(row)} title="Edit">
                      <Edit size={16} />
                    </button>
                    )}
                    {isSuperAdmin() && (
                    <button className="icon-btn delete" onClick={() => handleDelete(row.dbId || row.id)} title="Delete">
                      <Trash2 size={16} />
                    </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {statusFilteredData.length === 0 && (
              <tr>
                <td colSpan="12" className="cell-empty">
                  {purchasesData.length === 0 ? 'No purchases yet. Click "Add Purchase" to record your first one.' : 'No purchases match these filters.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />

      <CompletePurchaseModal
        isOpen={!!completeModalItem}
        item={completeModalItem}
        onClose={() => setCompleteModalItem(null)}
        onComplete={handleCompleteConfirm}
      />

      <EditPurchaseModal
        isOpen={!!editItemModal}
        editItem={editItemModal}
        purchasesData={purchasesData}
        onClose={() => setEditItemModal(null)}
        onSave={(updatedItem) => {
          const formattedItem = {
            ...updatedItem,
            id: updatedItem.purchaseId || updatedItem._id,
            billNumber: updatedItem.billNumber || '',
            partyMobileNumber: updatedItem.partyMobileNumber || '',
            date: new Date(updatedItem.purchaseDate).toISOString().split('T')[0],
            total: updatedItem.totalPrice,
            dbId: updatedItem._id
          };
          setPurchasesData(purchasesData.map(item => item.dbId === formattedItem.dbId ? formattedItem : item));
          setEditItemModal(null);
        }}
      />

      <AddPurchaseModal
        purchasesData={purchasesData}
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSave={() => fetchPurchases()}
      />

      <PayPurchaseModal purchase={payItem} onClose={() => setPayItem(null)} onSaved={fetchPurchases} />

      {/* Status details: delivery and payment, with the next action */}
      <Modal
        isOpen={!!statusItem}
        title={statusItem ? `${statusItem.id}${statusItem.billNumber ? ` (Bill: ${statusItem.billNumber})` : ''} · ${statusItem.supplier}` : ''}
        subtitle={statusItem ? `${statusItem.item} · ${fmtDay(statusItem.purchaseDate)}` : ''}
        size="sm"
        onClose={() => setStatusItem(null)}
        footer={statusItem && (() => {
          const r = statusItem;
          const p = payInfo(r);
          const open = (fn) => { setStatusItem(null); fn(r); };
          if (r.status !== 'Completed') {
            return (
              <>
                <button type="button" className="btn-secondary" onClick={() => setStatusItem(null)}>Close</button>
                <button type="button" className="btn-success" onClick={() => open(setCompleteModalItem)}><CheckCircle2 size={16} /> Pay &amp; Complete</button>
              </>
            );
          }
          return (
            <>
              <button type="button" className="btn-secondary" onClick={() => open(setCompleteModalItem)}>Change Qty</button>
              {p.due > 0.005
                ? <button type="button" className="btn-success" onClick={() => open(setPayItem)}><Send size={16} /> Pay ₹{money(p.due)}</button>
                : <button type="button" className="btn-primary" onClick={() => setStatusItem(null)}>Close</button>}
            </>
          );
        })()}
      >
        {statusItem && (() => {
          const r = statusItem;
          const p = payInfo(r);
          const s = statusOf(r);
          const arrived = r.status === 'Completed';
          const received = receivedOf(r);
          const ordered = Number(r.quantity) || 0;
          return (
            <>
              <div className="pl-st-badge"><span className={`badge ${s.cls}`}>{s.label}</span></div>

              <h3 className="detail-section-title">Goods</h3>
              <div className="pl-st-rows">
                <div><span>Ordered</span><strong>{fmtNum(ordered)} KG</strong></div>
                <div>
                  <span>Received</span>
                  <strong className={arrived && received < ordered ? 'text-danger' : ''}>
                    {arrived ? `${fmtNum(received)} KG` : 'Not arrived yet'}
                  </strong>
                </div>
                {arrived && received < ordered && (
                  <div><span>Short</span><strong className="text-danger">{fmtNum(ordered - received)} KG</strong></div>
                )}
              </div>

              <h3 className="detail-section-title">Payment</h3>
              <div className="pl-st-rows">
                <div><span>Bill</span><strong>₹{money(r.total)}</strong></div>
                <div><span>Paid</span><strong className="text-success">₹{money(p.paid)}</strong></div>
                <div><span>Due</span><strong className={p.due > 0.005 ? 'text-danger' : ''}>₹{money(p.due)}</strong></div>
              </div>

              {(r.payments || []).length > 0 && (
                <ul className="pl-st-pays">
                  {r.payments.map(pay => (
                    <li key={pay._id || pay.expenseId}>
                      <span>{fmtDay(pay.expenseDate)} · {pay.paidFrom}{pay.reference ? ` · ${pay.reference}` : ''}</span>
                      <strong>₹{money(pay.amount)}</strong>
                    </li>
                  ))}
                </ul>
              )}
              {!arrived && <p className="form-hint" style={{ marginTop: 12 }}>Payment can be added when the goods arrive.</p>}
            </>
          );
        })()}
      </Modal>

      {/* View Details Modal */}
      <Modal
        isOpen={!!viewItem}
        title={viewItem ? `Purchase Details: ${viewItem.id}` : ''}
        onClose={() => setViewItem(null)}
        footer={<button type="button" className="btn-secondary" onClick={() => setViewItem(null)}>Close</button>}
      >
        {viewItem && (
          <>
            <h3 className="detail-section-title">Purchase Details</h3>
            <div className="detail-grid">
              <div>
                <p className="detail-label">Purchase ID</p>
                <p className="detail-value">{viewItem.id}</p>
              </div>
              <div>
                <p className="detail-label">Purchase Bill Number</p>
                <p className="detail-value fw-600">{viewItem.billNumber || '—'}</p>
              </div>
              <div>
                <p className="detail-label">Date</p>
                <p className="detail-value">{viewItem.date}</p>
              </div>
              <div>
                <p className="detail-label">Status</p>
                <span className={`badge ${viewItem.status === 'Completed' ? 'badge-success' : 'badge-warning'}`}>{viewItem.status}</span>
              </div>
              <div>
                <p className="detail-label">Supplier / Party</p>
                <p className="detail-value">{viewItem.supplier}</p>
              </div>
              <div>
                <p className="detail-label">Party Number</p>
                <p className="detail-value">{viewItem.partyMobileNumber ? `+91 ${viewItem.partyMobileNumber}` : '—'}</p>
              </div>
              <div>
                <p className="detail-label">Item</p>
                <p className="detail-value">{viewItem.item}</p>
              </div>
            </div>

            <div className="detail-grid cols-3 purchase-detail-row">
              <div>
                <p className="detail-label">Ordered Qty</p>
                <p className="detail-value">{viewItem.quantity} KG</p>
              </div>
              <div>
                <p className="detail-label">Rate per KG</p>
                <p className="detail-value">₹{viewItem.rate}</p>
              </div>
              <div>
                <p className="detail-label">Total Price</p>
                <p className="detail-value fw-600 text-success">₹{money(viewItem.total)}</p>
              </div>
            </div>

            {viewItem.status === 'Completed' && (
              <div className="detail-grid purchase-received-box">
                <div>
                  <p className="detail-label">Received Qty</p>
                  <p className="detail-value">{viewItem.receivedQuantity ?? viewItem.quantity} KG</p>
                </div>
                {!viewItem.receiveLoss && viewItem.wasteReason && (
                  <div>
                    <p className="detail-label">Waste Reason</p>
                    <p className="detail-value text-danger">{viewItem.wasteReason}</p>
                  </div>
                )}
              </div>
            )}
            {viewItem.status === 'Completed' && <LossSummary split={viewItem.receiveLoss} unit="KG" title="Wastage & Difference" />}

            <h3 className="detail-section-title">Payment to Supplier</h3>
            {(() => {
              const p = payInfo(viewItem);
              return (
                <>
                  <div className="detail-grid cols-3">
                    <div>
                      <p className="detail-label">Status</p>
                      <span className={`badge ${payBadge[p.status]}`}>{p.status}</span>
                    </div>
                    <div>
                      <p className="detail-label">Paid</p>
                      <p className="detail-value text-success">₹{money(p.paid)}</p>
                    </div>
                    <div>
                      <p className="detail-label">Due</p>
                      <p className={`detail-value ${p.due > 0 ? 'text-danger' : ''}`}>₹{money(p.due)}</p>
                    </div>
                  </div>
                  {(viewItem.payments || []).length > 0 && (
                    <div className="table-card" style={{ marginTop: 12 }}>
                      <table className="data-table">
                        <thead><tr><th>Entry</th><th>Paid From</th><th>Reference</th><th className="text-right">Amount</th></tr></thead>
                        <tbody>
                          {viewItem.payments.map(pay => (
                            <tr key={pay._id}>
                              <td data-label="Entry" className="cell-primary">{pay.expenseId}<span className="cell-sub" style={{ fontWeight: 400 }}>{new Date(pay.expenseDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span></td>
                              <td data-label="Paid From">{pay.paidFrom}</td>
                              <td data-label="Reference" className="text-muted">{pay.reference || '-'}</td>
                              <td data-label="Amount" className="text-right cell-right fw-600">₹{money(pay.amount)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              );
            })()}

            {(() => {
              const baseUnit = viewItem.costingUnit || 'theli';
              const pVal = Number(viewItem.packagingCost) || 0;
              const tVal = Number(viewItem.transportCost) || 0;
              const oVal = Number(viewItem.otherCost) || 0;

              // Normalize entered values to per-theli for a 200g standard pkt
              let pTheli = pVal;
              let tTheli = tVal;
              let oTheli = oVal;
              if (baseUnit === 'kg') {
                pTheli = pVal / 5;
                tTheli = tVal / 5;
                oTheli = oVal / 5;
              } else if (baseUnit === 'gram') {
                pTheli = pVal * 200;
                tTheli = tVal * 200;
                oTheli = oVal * 200;
              }

              const pCost = convertCost(pTheli, 200, purchaseViewUnit);
              const tCost = convertCost(tTheli, 200, purchaseViewUnit);
              const oCost = convertCost(oTheli, 200, purchaseViewUnit);
              const eCost = convertCost(pTheli + tTheli + oTheli, 200, purchaseViewUnit);
              const uLabel = getUnitLabel(purchaseViewUnit);

              return (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, flexWrap: 'wrap', gap: 8 }}>
                    <h3 className="detail-section-title" style={{ margin: 0 }}>
                      Costing Details ({getUnitName(purchaseViewUnit)})
                      <span className="badge badge-neutral" style={{ marginLeft: 8, fontSize: '11px', textTransform: 'capitalize' }}>
                        Saved as: {baseUnit}
                      </span>
                    </h3>
                    <CostingUnitSelector size="sm" customUnit={purchaseViewUnit} onChange={setPurchaseViewUnit} showLabel={false} />
                  </div>
                  <div className="detail-grid" style={{ marginTop: 10 }}>
                    <div>
                      <p className="detail-label">Packaging Cost</p>
                      <p className="detail-value">₹{formatCost(pCost, purchaseViewUnit)} {uLabel}</p>
                      {purchaseViewUnit !== baseUnit && (
                        <span className="cell-sub">entered ₹{pVal} {baseUnit === 'kg' ? '/ KG' : baseUnit === 'gram' ? '/ g' : '/ theli'}</span>
                      )}
                    </div>
                    <div>
                      <p className="detail-label">Transport Cost</p>
                      <p className="detail-value">₹{formatCost(tCost, purchaseViewUnit)} {uLabel}</p>
                      {purchaseViewUnit !== baseUnit && (
                        <span className="cell-sub">entered ₹{tVal} {baseUnit === 'kg' ? '/ KG' : baseUnit === 'gram' ? '/ g' : '/ theli'}</span>
                      )}
                    </div>
                    <div>
                      <p className="detail-label">Other Cost</p>
                      <p className="detail-value">₹{formatCost(oCost, purchaseViewUnit)} {uLabel}</p>
                      {purchaseViewUnit !== baseUnit && (
                        <span className="cell-sub">entered ₹{oVal} {baseUnit === 'kg' ? '/ KG' : baseUnit === 'gram' ? '/ g' : '/ theli'}</span>
                      )}
                    </div>
                    <div>
                      <p className="detail-label">Total Extra Cost</p>
                      <p className="detail-value fw-600 text-success">₹{formatCost(eCost, purchaseViewUnit)} {uLabel}</p>
                      <span className="cell-sub">added on top of raw cost of each {getUnitName(purchaseViewUnit)}</span>
                    </div>
                  </div>
                </>
              );
            })()}

            <h3 className="detail-section-title">Delivery &amp; Transport Details</h3>
            <div className="detail-grid">
              <div>
                <p className="detail-label">Tempo Driver Name</p>
                <p className="detail-value">{viewItem.driverName || '-'}</p>
                {viewItem.driverMobileNumber && <span className="cell-sub">+91 {viewItem.driverMobileNumber}</span>}
              </div>
              <div>
                <p className="detail-label">Tempo Number Plate</p>
                <p className="detail-value">{viewItem.tempoNumber || '-'}</p>
              </div>
              {viewItem.driverRatePerKg > 0 && (
                <div>
                  <p className="detail-label">Driver Rate (Per KG)</p>
                  <p className="detail-value">
                    {viewItem.driverRateUnit === 'paise'
                      ? `${viewItem.driverRatePerKg} paise / KG`
                      : `₹${viewItem.driverRatePerKg} / KG`}
                  </p>
                </div>
              )}
              {viewItem.driverFreightTotal > 0 && (
                <div>
                  <p className="detail-label">Total Driver Freight</p>
                  <p className="detail-value text-success fw-600">₹{money(viewItem.driverFreightTotal)}</p>
                  {viewItem.driverAdvance > 0 && (
                    <span className="cell-sub">
                      Advance: ₹{money(viewItem.driverAdvance)} · Due: ₹{money(viewItem.driverFreightTotal - viewItem.driverAdvance)}
                    </span>
                  )}
                </div>
              )}
              <div>
                <p className="detail-label">From Address</p>
                <p className="detail-value">{viewItem.fromAddress || '-'}</p>
              </div>
              <div>
                <p className="detail-label">To Address</p>
                <p className="detail-value">{viewItem.toAddress || '-'}</p>
              </div>
            </div>

            <h3 className="detail-section-title">Other Details</h3>
            <div className="detail-grid">
              <div>
                <p className="detail-label">Created By (Admin Name)</p>
                <p className="detail-value">{createdByLabel(viewItem.createdBy)}</p>
              </div>
            </div>
          </>
        )}
      </Modal>
    </main>
  );
};

export default PurchaseList;
