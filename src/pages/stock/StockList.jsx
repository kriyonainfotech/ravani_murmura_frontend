import React, { useState, useEffect, useMemo } from 'react';
import CustomDropdown from '../../components/common/CustomDropdown';
import CustomDatePicker from '../../components/common/CustomDatePicker';
import { Package, Trash2, ChevronDown, ChevronRight, Download, Edit, Send, Layers, Warehouse, Truck, IndianRupee, AlertTriangle, Check } from 'lucide-react';
import Pagination from '../../components/common/Pagination';
import Modal from '../../components/common/Modal';
import PageHeader from '../../components/common/PageHeader';
import { generateStockReport, generateSendChallanPDF } from '../../utils/pdfGenerator';
import './StockList.css';
import { isSuperAdmin } from '../../utils/sessionGuard';

const monthOptions = Array.from({ length: 24 }, (_, i) => {
  const d = new Date();
  d.setMonth(d.getMonth() - i);
  const val = `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}`;
  const label = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  return { value: val, label };
});

const yearOptions = Array.from({ length: 10 }, (_, i) => {
  const y = new Date().getFullYear() - i;
  return { value: y.toString(), label: y.toString() };
});

const fmtNum = (n) => {
  const v = Number(n) || 0;
  return Number.isInteger(v) ? v.toLocaleString('en-IN') : v.toLocaleString('en-IN', { maximumFractionDigits: 2 });
};

// Share of a batch that is still sitting in the main godown
const availability = (batch) => {
  const bought = Number(batch.purchasedQuantity) || 0;
  const left = Number(batch.remainingQuantity) || 0;
  const pct = bought > 0 ? Math.min(100, Math.round((left / bought) * 100)) : 0;
  if (left <= 0) return { pct, label: 'Empty', cls: 'badge-neutral', bar: 'empty' };
  if (pct <= 20) return { pct, label: 'Low Stock', cls: 'badge-warning', bar: 'low' };
  return { pct, label: 'In Stock', cls: 'badge-success', bar: 'ok' };
};

const sumBy = (list, key) => list.reduce((a, b) => a + (Number(b[key]) || 0), 0);

const ProductGroup = ({ productName, data, defaultOpen, formatDate, handleDeleteStock, handleDispatchOpen, handleEditOpen }) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const allBatches = Object.values(data).flat();
  const bought = sumBy(allBatches, 'purchasedQuantity');
  const left = sumBy(allBatches, 'remainingQuantity');
  const value = allBatches.reduce((a, b) => a + (Number(b.remainingQuantity) || 0) * (Number(b.purchaseRate) || 0), 0);
  const pct = bought > 0 ? Math.round((left / bought) * 100) : 0;
  const rateCount = Object.keys(data).length;
  // Rate keys are numbers, so the object lists them low → high; show the rate with the newest batch first
  const newest = (list) => Math.max(...list.map(b => new Date(b.createdAt || b.purchaseDate || 0).getTime()));
  const rateEntries = Object.entries(data)
    .map(([rate, list]) => [rate, [...list].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))])
    .sort((a, b) => newest(b[1]) - newest(a[1]));

  return (
    <div className={`stock-product-group ${isOpen ? 'open' : ''}`}>
      <button type="button" className="stock-product-header" onClick={() => setIsOpen(!isOpen)}>
        <span className="stock-product-name">
          <span className="stock-product-icon"><Package size={18} /></span>
          <span>
            <span className="stock-product-title">{productName}</span>
            <span className="cell-sub">{allBatches.length} batch{allBatches.length !== 1 ? 'es' : ''} · {rateCount} rate{rateCount !== 1 ? 's' : ''}</span>
          </span>
        </span>

        <span className="stock-product-stats">
          <span className="stock-product-stat">
            <span className="stock-stat-label">Available</span>
            <span className="stock-stat-value">{fmtNum(left)} <small>/ {fmtNum(bought)} KG</small></span>
            <span className="stock-meter"><span className={pct <= 20 ? 'low' : 'ok'} style={{ width: `${pct}%` }} /></span>
          </span>
          <span className="stock-product-stat hide-sm">
            <span className="stock-stat-label">Stock Value</span>
            <span className="stock-stat-value">₹{fmtNum(Math.round(value))}</span>
          </span>
          <span className="stock-chevron">{isOpen ? <ChevronDown size={20} /> : <ChevronRight size={20} />}</span>
        </span>
      </button>

      {isOpen && (
        <div className="stock-product-body">
          {rateEntries.map(([rate, rateData]) => {
            const rateLeft = sumBy(rateData, 'remainingQuantity');
            return (
              <div className="stock-rate-group" key={rate}>
                <div className="stock-rate-head">
                  <span className="badge badge-primary">₹{rate} / KG</span>
                  <span className="text-muted">{rateData.length} batch{rateData.length !== 1 ? 'es' : ''} · {fmtNum(rateLeft)} KG available</span>
                </div>
                <div className="table-card">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Batch ID</th>
                        <th>Supplier</th>
                        <th>Stock in Godown</th>
                        <th className="col-merged">Received (KG)</th>
                        <th className="col-merged">Available (KG)</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rateData.map(batch => {
                        const av = availability(batch);
                        const sent = (Number(batch.inTransitQuantity) || 0) + (Number(batch.packagingGodownQuantity) || 0);
                        return (
                          <tr key={batch._id}>
                            <td data-label="Batch ID" className="cell-primary">
                              {batch.batchId}
                              {Date.now() - new Date(batch.createdAt || 0).getTime() < 24 * 60 * 60 * 1000 && (
                                <span className="badge badge-success" style={{ marginLeft: 6 }}>New</span>
                              )}
                              <span className="cell-sub" style={{ fontWeight: 400 }}>{formatDate(batch.purchaseDate)}</span>
                            </td>
                            <td data-label="Supplier" className="fw-600">{batch.supplier}</td>
                            <td data-label="Stock in Godown" className="cell-full">
                              <div className="stock-batch-meter">
                                <div className="stock-batch-meter-top">
                                  <span><strong>{fmtNum(batch.remainingQuantity)}</strong> of {fmtNum(batch.purchasedQuantity)} KG</span>
                                  <span className="text-muted">{av.pct}%</span>
                                </div>
                                <span className="stock-meter wide"><span className={av.bar} style={{ width: `${av.pct}%` }} /></span>
                                {sent > 0 && <span className="cell-sub">{fmtNum(sent)} KG with packaging</span>}
                              </div>
                            </td>
                            <td data-label="Received (KG)" className="col-merged">{fmtNum(batch.purchasedQuantity)}</td>
                            <td data-label="Available (KG)" className="col-merged">{fmtNum(batch.remainingQuantity)}</td>
                            <td data-label="Status" className="cell-status">
                              <span className={`badge ${av.cls}`}>{av.label}</span>
                            </td>
                            <td data-label="Actions" className="cell-actions">
                              <div className="action-group">
                                <button
                                  type="button"
                                  className="btn-primary btn-sm"
                                  onClick={() => handleDispatchOpen(batch)}
                                  disabled={batch.remainingQuantity <= 0}
                                  title={batch.remainingQuantity <= 0 ? 'Nothing left to send' : 'Send to packaging'}
                                >
                                  <Send size={14} /> Dispatch
                                </button>
                                {isSuperAdmin() && (
                                <button type="button" className="icon-btn edit" onClick={() => handleEditOpen(batch)} title="Edit Batch">
                                  <Edit size={16} />
                                </button>
                                )}
                                {isSuperAdmin() && (
                                <button type="button" className="icon-btn delete" onClick={() => handleDeleteStock(batch._id)} title="Delete Batch">
                                  <Trash2 size={16} />
                                </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

const StockList = () => {
  const [stocks, setStocks] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;
  const [filterType, setFilterType] = useState('none');
  const [singleDate, setSingleDate] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [monthDate, setMonthDate] = useState('');
  const [yearDate, setYearDate] = useState('');

  const [showDispatchModal, setShowDispatchModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({ id: "", purchasedQuantity: "", remainingQuantity: "" });
  const [editBatch, setEditBatch] = useState(null);
  const [dispatchData, setDispatchData] = useState(null);
  const [dispatchForm, setDispatchForm] = useState({
    sentQuantity: '',
    targetPanelId: '',
    packagingRollQuantity: '',
    driverName: '',
    driverMobile: '',
    tempoNumber: '',
    fromAddress: '',
    toAddress: ''
  });

  const [packagingPanels, setPackagingPanels] = useState([]);
  const [predefinedDrivers, setPredefinedDrivers] = useState([]);
  const [showTransport, setShowTransport] = useState(false);

  useEffect(() => {
    fetchStocks();
    fetchPackagingPanels();
    fetchKnownDrivers();
  }, []);


  const fetchStocks = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${import.meta.env.VITE_API_URL}/stocks`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setStocks(data.stocks || data.data || []);
      } else {
        setStocks(data || []);
      }
    } catch (err) {
      console.error(err);
    }
  };


  const fetchPackagingPanels = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${import.meta.env.VITE_API_URL}/packaging-panels`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (Array.isArray(data)) {
        setPackagingPanels(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Drivers already used on purchases, so their mobile / tempo fill in automatically
  const fetchKnownDrivers = async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/purchases`);
      if (!res.ok) return;
      const data = await res.json();
      const map = new Map();
      (Array.isArray(data) ? data : []).forEach(p => {
        if (p.driverName && !map.has(p.driverName)) {
          map.set(p.driverName, { name: p.driverName, mobile: p.driverMobileNumber || '', tempo: p.tempoNumber || '' });
        }
      });
      setPredefinedDrivers([...map.values()]);
    } catch (err) {
      console.error(err);
    }
  };

  const handleEditOpen = (batch) => {
    setEditBatch(batch);
    setEditForm({
      id: batch._id,
      purchasedQuantity: batch.purchasedQuantity,
      remainingQuantity: batch.remainingQuantity
    });
    setShowEditModal(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (Number(editForm.remainingQuantity) > Number(editForm.purchasedQuantity)) {
      alert('Available quantity cannot be more than the purchased quantity.');
      return;
    }
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${import.meta.env.VITE_API_URL}/stocks/${editForm.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          purchasedQuantity: Number(editForm.purchasedQuantity),
          remainingQuantity: Number(editForm.remainingQuantity)
        })
      });
      if (res.ok) {
        setShowEditModal(false);
        fetchStocks();
      } else {
        alert('Failed to update stock');
      }
    } catch (err) {
      console.error(err);
      alert('Error updating stock');
    }
  };

  const handleDeleteStock = async (id) => {
    if (!window.confirm("Are you sure you want to delete this batch?")) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${import.meta.env.VITE_API_URL}/stocks/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) fetchStocks();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDispatchOpen = (batch) => {
    // Panel only when there is just one; nothing is copied from the last send
    const panelIds = packagingPanels.map(p => String(p._id));
    setDispatchData(batch);
    setDispatchForm({
      sentQuantity: batch.remainingQuantity || '',
      targetPanelId: panelIds.length === 1 ? panelIds[0] : '',
      packagingRollQuantity: '',
      driverName: '',
      driverMobile: '',
      tempoNumber: '',
      fromAddress: '',
      toAddress: ''
    });
    setShowTransport(false);
    setShowDispatchModal(true);
  };

  const handlePanelSelect = (panelId) => {
    setDispatchForm(prev => ({ ...prev, targetPanelId: panelId }));
  };

  const handleDispatchClose = () => {
    setShowDispatchModal(false);
    setDispatchData(null);
  };

  const handleDriverSelect = (e) => {
    // Picking a driver brings his own mobile and tempo
    const known = predefinedDrivers.find(d => d.name === e.target.value);
    setDispatchForm(prev => ({
      ...prev,
      driverName: e.target.value,
      driverMobile: known?.mobile || prev.driverMobile,
      tempoNumber: known?.tempo || prev.tempoNumber
    }));
  };

  const handleDispatchSubmit = async (e) => {
    e.preventDefault();
    const qty = Number(dispatchForm.sentQuantity);
    if (!qty || qty <= 0) {
      alert('Please enter the quantity to send.');
      return;
    }
    if (qty > Number(dispatchData.remainingQuantity)) {
      alert(`Only ${dispatchData.remainingQuantity} KG is available in this batch.`);
      return;
    }
    if (!dispatchForm.targetPanelId) {
      alert('Please select a packaging panel.');
      return;
    }
    if (dispatchForm.driverMobile && dispatchForm.driverMobile.length !== 10) {
      setShowTransport(true);
      alert('Driver mobile must be 10 digits.');
      return;
    }
    try {
      const token = localStorage.getItem('token');
      const payload = {
        stockId: dispatchData._id, createdBy: "Admin",
        targetPanelId: dispatchForm.targetPanelId,
        sentQuantity: qty,
        packagingRollQuantity: Number(dispatchForm.packagingRollQuantity),
        driverName: dispatchForm.driverName,
        driverMobileNumber: dispatchForm.driverMobile,
        tempoNumberPlate: dispatchForm.tempoNumber,
        fromAddress: dispatchForm.fromAddress,
        toAddress: dispatchForm.toAddress
      };
      const res = await fetch(`${import.meta.env.VITE_API_URL}/packaging/dispatch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        // Send Challan is made right away, like the purchase bill
        const created = await res.json().catch(() => null);
        if (created?.requestId) generateSendChallanPDF(created);
        handleDispatchClose();
        fetchStocks();
      } else {
        const errData = await res.json();
        alert(errData.message || "Failed to dispatch");
      }
    } catch (err) {
      console.error(err);
      alert("Error dispatching");
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return '';
    return new Date(dateString).toLocaleDateString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric'
    });
  };

  const filteredStocks = useMemo(() => stocks.filter(s => {
    const term = searchTerm.toLowerCase();
    const matchesSearch = (s.batchId || "").toLowerCase().includes(term) || (s.productName || "").toLowerCase().includes(term) || (s.supplier || "").toLowerCase().includes(term);
    if (!matchesSearch) return false;
    if (filterType === "none") return true;
    const pDate = new Date(s.purchaseDate);
    if (isNaN(pDate.getTime())) return true;
    if (filterType === "single" && singleDate) {
      const selected = new Date(singleDate);
      return pDate.getFullYear() === selected.getFullYear() && pDate.getMonth() === selected.getMonth() && pDate.getDate() === selected.getDate();
    }
    if (filterType === "range" && startDate && endDate) {
      const start = new Date(startDate); start.setHours(0,0,0,0);
      const end = new Date(endDate); end.setHours(23,59,59,999);
      return pDate >= start && pDate <= end;
    }
    if (filterType === "month" && monthDate) {
      const [year, month] = monthDate.split("-");
      return pDate.getFullYear() === parseInt(year) && pDate.getMonth() === (parseInt(month) - 1);
    }
    if (filterType === "year" && yearDate) {
      return pDate.getFullYear() === parseInt(yearDate);
    }
    return true;
  }), [stocks, searchTerm, filterType, singleDate, startDate, endDate, monthDate, yearDate]);

  const groupedData = useMemo(() => {
    const groups = {};
    filteredStocks.forEach(batch => {
      const pName = batch.productName || "Unknown Product";
      const r = batch.purchaseRate || 0;
      if (!groups[pName]) groups[pName] = {};
      if (!groups[pName][r]) groups[pName][r] = [];
      groups[pName][r].push(batch);
    });
    return groups;
  }, [filteredStocks]);

  const stats = useMemo(() => ({
    batches: filteredStocks.length,
    products: Object.keys(groupedData).length,
    availableKg: sumBy(filteredStocks, 'remainingQuantity'),
    purchasedKg: sumBy(filteredStocks, 'purchasedQuantity'),
    withPackagingKg: sumBy(filteredStocks, 'inTransitQuantity') + sumBy(filteredStocks, 'packagingGodownQuantity'),
    value: filteredStocks.reduce((a, b) => a + (Number(b.remainingQuantity) || 0) * (Number(b.purchaseRate) || 0), 0),
    lowCount: filteredStocks.filter(b => availability(b).bar !== 'ok').length,
  }), [filteredStocks, groupedData]);

  const entries = Object.entries(groupedData);
  const totalPages = Math.ceil(entries.length / itemsPerPage);
  const currentEntries = entries.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // Dispatch preview numbers
  const dAvailable = Number(dispatchData?.remainingQuantity) || 0;
  const dQty = Number(dispatchForm.sentQuantity) || 0;
  const dOver = dQty > dAvailable;
  const dLeft = Math.max(0, dAvailable - dQty);
  const dSendPct = dAvailable > 0 ? Math.min(100, (dQty / dAvailable) * 100) : 0;
  const dPanelName = packagingPanels.find(p => p._id === dispatchForm.targetPanelId)?.name;
  const dStep1Done = dQty > 0 && !dOver && !!dispatchForm.targetPanelId && dispatchForm.packagingRollQuantity !== '';
  const dStep2Done = !!(dispatchForm.driverMobile.length === 10 && dispatchForm.tempoNumber && dispatchForm.fromAddress && dispatchForm.toAddress);

  // Edit preview numbers
  const eBought = Number(editForm.purchasedQuantity) || 0;
  const eLeft = Number(editForm.remainingQuantity) || 0;
  const eUsed = Math.max(0, eBought - eLeft);
  const eInvalid = eLeft > eBought;

  return (
    <>
      <main className="page">
        <PageHeader title="Stock Batches" subtitle="Raw material in the main godown, grouped by product and purchase rate">
          <button className="btn-outline" onClick={() => generateStockReport(groupedData, "COMPLETE STOCK REPORT")}>
            <Download size={16} /> Generate Report
          </button>
        </PageHeader>

        <div className="filter-bar" style={{ alignItems: 'flex-end' }}>
          <div className="filter-grow">
            <label className="form-label">Search</label>
            <input
              type="text"
              className="search-input"
              placeholder="Search Batch ID, Product or Supplier..."
              value={searchTerm}
              onChange={e => { setSearchTerm(e.target.value); setCurrentPage(1); }}
            />
          </div>

          <div className="filter-item">
            <label className="form-label">Filter By</label>
            <CustomDropdown
              options={[
                { value: 'none', label: 'No Filter' },
                { value: 'single', label: 'Single Date' },
                { value: 'range', label: 'Date Range' },
                { value: 'month', label: 'Month' },
                { value: 'year', label: 'Year' }
              ]}
              value={filterType}
              onChange={opt => { setFilterType(opt.value); setCurrentPage(1); }}
              placeholder="Select Filter"
            />
          </div>

          {filterType === 'single' && (
            <div className="filter-item">
              <label className="form-label">Select Date</label>
              <CustomDatePicker value={singleDate} onChange={setSingleDate} placeholder="Select Date" alignRight={true} />
            </div>
          )}

          {filterType === 'range' && (
            <>
              <div className="filter-item">
                <label className="form-label">Start Date</label>
                <CustomDatePicker value={startDate} onChange={setStartDate} placeholder="Start Date" />
              </div>
              <div className="filter-item">
                <label className="form-label">End Date</label>
                <CustomDatePicker value={endDate} onChange={setEndDate} placeholder="End Date" alignRight={true} />
              </div>
            </>
          )}

          {filterType === 'month' && (
            <div className="filter-item">
              <label className="form-label">Select Month</label>
              <CustomDropdown options={monthOptions} value={monthDate} onChange={opt => setMonthDate(opt.value)} placeholder="Select Month" />
            </div>
          )}

          {filterType === 'year' && (
            <div className="filter-item">
              <label className="form-label">Select Year</label>
              <CustomDropdown options={yearOptions} value={yearDate} onChange={opt => setYearDate(opt.value)} placeholder="Select Year" />
            </div>
          )}
        </div>

        <div className="kpi-grid">
          <div className="kpi-card" style={{ '--kpi-color': '#2a78d6' }}>
            <span className="kpi-icon"><Layers size={18} /></span>
            <p className="kpi-label">Total Batches</p>
            <p className="kpi-value">{stats.batches}</p>
            <p className="kpi-meta">{stats.products} product{stats.products !== 1 ? 's' : ''}</p>
          </div>
          <div className="kpi-card" style={{ '--kpi-color': 'var(--color-success)' }}>
            <span className="kpi-icon"><Warehouse size={18} /></span>
            <p className="kpi-label">In Main Godown</p>
            <p className="kpi-value">{fmtNum(stats.availableKg)} <span>KG</span></p>
            <p className="kpi-meta">of {fmtNum(stats.purchasedKg)} KG purchased</p>
          </div>
          <div className="kpi-card" style={{ '--kpi-color': '#eb6834' }}>
            <span className="kpi-icon"><Truck size={18} /></span>
            <p className="kpi-label">With Packaging</p>
            <p className="kpi-value">{fmtNum(stats.withPackagingKg)} <span>KG</span></p>
            <p className="kpi-meta">in transit + packaging godown</p>
          </div>
          <div className="kpi-card" style={{ '--kpi-color': 'var(--color-primary)' }}>
            <span className="kpi-icon"><IndianRupee size={18} /></span>
            <p className="kpi-label">Stock Value</p>
            <p className="kpi-value">₹{fmtNum(Math.round(stats.value))}</p>
            <p className="kpi-meta">available KG × purchase rate</p>
          </div>
          <div className="kpi-card" style={{ '--kpi-color': 'var(--color-warning)' }}>
            <span className="kpi-icon"><AlertTriangle size={18} /></span>
            <p className="kpi-label">Low / Empty</p>
            <p className="kpi-value">{stats.lowCount}</p>
            <p className="kpi-meta">batches at 20% or less</p>
          </div>
        </div>

        <div className="stock-accordion-container">
          {entries.length === 0 ? (
            <div className="card empty-state">
              {stocks.length === 0 ? 'No stock yet. Batches appear here when a purchase is marked Completed.' : 'No stock batches match these filters.'}
            </div>
          ) : (
            currentEntries.map(([productName, productData]) => (
              <ProductGroup
                key={productName}
                productName={productName}
                data={productData}
                defaultOpen={true}
                formatDate={formatDate}
                handleDeleteStock={handleDeleteStock}
                handleDispatchOpen={handleDispatchOpen}
                handleEditOpen={handleEditOpen}
              />
            ))
          )}
        </div>

        <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
      </main>

      {/* Edit Modal */}
      <Modal
        isOpen={showEditModal}
        title="Edit Stock Batch"
        subtitle={editBatch ? `${editBatch.batchId} · ${editBatch.productName}` : ''}
        size="md"
        onClose={() => setShowEditModal(false)}
        onSubmit={handleEditSubmit}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setShowEditModal(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={eInvalid}><Check size={16} /> Save Changes</button>
          </>
        }
      >
        {editBatch && (
          <div className="stock-batch-banner">
            <span className="stock-product-icon"><Package size={18} /></span>
            <div className="stock-batch-banner-info">
              <span className="fw-600">{editBatch.supplier}</span>
              <span className="cell-sub">Purchased {formatDate(editBatch.purchaseDate)} · ₹{editBatch.purchaseRate} / KG</span>
            </div>
          </div>
        )}

        <div className="form-grid">
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Purchased Quantity<span className="req">*</span></label>
            <div className="input-affix">
              <input
                type="number"
                step="any"
                min="0"
                value={editForm.purchasedQuantity}
                onChange={(e) => setEditForm({...editForm, purchasedQuantity: e.target.value})}
                required
              />
              <span className="affix">KG</span>
            </div>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Available in Godown<span className="req">*</span></label>
            <div className="input-affix">
              <input
                type="number"
                step="any"
                min="0"
                value={editForm.remainingQuantity}
                onChange={(e) => setEditForm({...editForm, remainingQuantity: e.target.value})}
                required
              />
              <span className="affix">KG</span>
            </div>
          </div>
        </div>

        <div className="stock-split">
          <div className="stock-split-bar">
            <span className="left" style={{ flexGrow: eInvalid ? 1 : eLeft }} />
            {!eInvalid && eUsed > 0 && <span className="used" style={{ flexGrow: eUsed }} />}
          </div>
          <div className="stock-split-legend">
            <span><span className="stock-dot" style={{ background: 'var(--color-success)' }} />Available <strong>{fmtNum(eLeft)} KG</strong></span>
            <span><span className="stock-dot" style={{ background: 'var(--color-border-strong)' }} />Sent / used <strong>{fmtNum(eUsed)} KG</strong></span>
          </div>
          {eInvalid && <div className="alert alert-error" style={{ margin: '12px 0 0' }}>Available quantity cannot be more than the purchased quantity.</div>}
        </div>
      </Modal>

      {/* Dispatch Modal */}
      <Modal
        isOpen={showDispatchModal && !!dispatchData}
        title="Send to Packaging"
        subtitle="Filled from last time. Check and send."
        size="xl"
        onClose={handleDispatchClose}
        onSubmit={handleDispatchSubmit}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={handleDispatchClose}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={dOver}><Send size={16} /> Dispatch {dQty > 0 && !dOver ? `${fmtNum(dQty)} KG` : ''}</button>
          </>
        }
      >
        {dispatchData && (
          <div className="pf-layout">
            <div className="pf-steps">
              {/* STEP 1: What & where */}
              <section className="pf-step">
                <div className="pf-step-head">
                  <span className={`pf-step-num ${dStep1Done ? 'done' : ''}`}>{dStep1Done ? <Check size={15} /> : 1}</span>
                  <div>
                    <h3 className="pf-step-title">Quantity & Destination</h3>
                    <p className="pf-step-hint">How much to send and to which packaging panel</p>
                  </div>
                </div>
                <div className="pf-step-body">
                  <div className="form-grid">
                    <div className="form-group">
                      <label className="form-label">Quantity to Send<span className="req">*</span></label>
                      <div className="input-affix" style={dOver ? { borderColor: 'var(--color-danger)' } : undefined}>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={dispatchForm.sentQuantity}
                          onChange={(e) => setDispatchForm({...dispatchForm, sentQuantity: e.target.value})}
                          required
                        />
                        <span className="affix">KG</span>
                      </div>
                      <div className="stock-quick">
                        {[25, 50, 75, 100].map(p => (
                          <button
                            key={p}
                            type="button"
                            className={`stock-quick-btn ${dAvailable > 0 && dQty === Math.round(dAvailable * p) / 100 ? 'active' : ''}`}
                            onClick={() => setDispatchForm({ ...dispatchForm, sentQuantity: String(Math.round(dAvailable * p) / 100) })}
                          >
                            {p === 100 ? 'All' : `${p}%`}
                          </button>
                        ))}
                      </div>
                      {dOver && <p className="form-hint text-danger">Only {fmtNum(dAvailable)} KG available in this batch.</p>}
                    </div>
                    <div className="form-group">
                      <label className="form-label">Packaging Rolls<span className="req">*</span></label>
                      <div className="input-affix">
                        <input
                          type="number"
                          min="0"
                          value={dispatchForm.packagingRollQuantity}
                          onChange={(e) => setDispatchForm({...dispatchForm, packagingRollQuantity: e.target.value})}
                          placeholder="0"
                          required
                        />
                        <span className="affix">Rolls</span>
                      </div>
                    </div>
                    <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                      <label className="form-label">Packaging Panel<span className="req">*</span></label>
                      <CustomDropdown
                        options={packagingPanels.map(p => ({ label: p.name, value: p._id }))}
                        value={dispatchForm.targetPanelId}
                        onChange={(selected) => handlePanelSelect(selected.value)}
                        placeholder="Select packaging panel"
                      />
                      {packagingPanels.length === 0 && <p className="form-hint">No packaging panels yet. Create one under Packaging Panels.</p>}
                    </div>
                  </div>
                </div>
              </section>

              {/* STEP 2: Transport */}
              <section className="pf-step">
                <div className="pf-step-head">
                  <span className={`pf-step-num ${dStep2Done ? 'done' : ''}`}>{dStep2Done ? <Check size={15} /> : 2}</span>
                  <div style={{ flex: 1 }}>
                    <h3 className="pf-step-title">Tempo (optional)</h3>
                    <p className="pf-step-hint">
                      {dispatchForm.driverName || dispatchForm.tempoNumber
                        ? `${[dispatchForm.driverName, dispatchForm.tempoNumber].filter(Boolean).join(' · ')} · same as last time`
                        : 'Driver, tempo and addresses'}
                    </p>
                  </div>
                  <button type="button" className="btn-secondary btn-sm" onClick={() => setShowTransport(v => !v)}>
                    {showTransport ? 'Hide' : 'Change'}
                  </button>
                </div>
                {showTransport && (
                <div className="pf-step-body">
                  <div className="form-grid-3">
                    <div className="form-group">
                      <label className="form-label">Driver Name</label>
                      <CustomDropdown
                        options={predefinedDrivers.map(d => ({ label: d.name, value: d.name }))}
                        value={dispatchForm.driverName}
                        onChange={(selected) => handleDriverSelect({ target: { value: selected.value } })}
                        onAddNew={(newValue) => handleDriverSelect({ target: { value: newValue } })}
                        placeholder="Select or type driver"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Driver Mobile</label>
                      <div className="input-affix">
                        <span className="affix">+91</span>
                        <input
                          type="tel"
                          inputMode="numeric"
                          value={dispatchForm.driverMobile}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                            setDispatchForm({...dispatchForm, driverMobile: val});
                          }}
                          pattern="[0-9]{10}"
                          title="Please enter a valid 10-digit mobile number"
                          placeholder="10 digit number"
                        />
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Tempo Number</label>
                      <input
                        type="text"
                        className="form-control"
                        value={dispatchForm.tempoNumber}
                        onChange={(e) => setDispatchForm({...dispatchForm, tempoNumber: e.target.value.toUpperCase()})}
                        placeholder="MH 12 AB 1234"
                      />
                    </div>
                  </div>
                  <div className="form-grid" style={{ marginTop: 16 }}>
                    <div className="form-group">
                      <label className="form-label">From Address</label>
                      <textarea
                        className="form-control"
                        value={dispatchForm.fromAddress}
                        onChange={(e) => setDispatchForm({...dispatchForm, fromAddress: e.target.value})}
                        placeholder="Main godown address"
                        rows="2"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">To Address</label>
                      <textarea
                        className="form-control"
                        value={dispatchForm.toAddress}
                        onChange={(e) => setDispatchForm({...dispatchForm, toAddress: e.target.value})}
                        placeholder="Packaging unit address"
                        rows="2"
                      />
                    </div>
                  </div>
                </div>
                )}
              </section>
            </div>

            {/* Live dispatch summary */}
            <aside className="pf-summary">
              <p className="pf-summary-title">Dispatch Summary</p>
              <div className="pf-summary-row"><span>Batch</span><span>{dispatchData.batchId}</span></div>
              <div className="pf-summary-row"><span>Product</span><span>{dispatchData.productName}</span></div>
              <div className="pf-summary-row"><span>Supplier</span><span>{dispatchData.supplier}</span></div>
              <div className="pf-summary-row"><span>Panel</span><span className={dPanelName ? '' : 'empty'}>{dPanelName || 'Not selected'}</span></div>
              <div className="pf-summary-row"><span>Rolls</span><span className={dispatchForm.packagingRollQuantity ? '' : 'empty'}>{dispatchForm.packagingRollQuantity || '—'}</span></div>

              <div className="pf-total">
                <p className="pf-total-label">Sending</p>
                <p className="pf-total-value">{fmtNum(dQty)} KG</p>
                <p className="pf-total-calc">of {fmtNum(dAvailable)} KG available</p>
              </div>

              <div className="stock-split" style={{ marginTop: 14 }}>
                <div className="stock-split-bar">
                  {dQty > 0 && <span className={dOver ? 'over' : 'send'} style={{ flexGrow: dOver ? 1 : dSendPct }} />}
                  {!dOver && <span className="left" style={{ flexGrow: 100 - dSendPct }} />}
                </div>
                <div className="stock-split-legend">
                  <span><span className="stock-dot" style={{ background: '#eb6834' }} />Send <strong>{fmtNum(dQty)}</strong></span>
                  <span><span className="stock-dot" style={{ background: 'var(--color-success)' }} />Stays <strong>{fmtNum(dLeft)}</strong></span>
                </div>
              </div>
            </aside>
          </div>
        )}
      </Modal>
    </>
  );
};

export default StockList;
