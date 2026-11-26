import React, { useState, useEffect, useMemo } from 'react';
import CustomDropdown from '../../components/common/CustomDropdown';
import CustomDatePicker from '../../components/common/CustomDatePicker';
import { Package, Trash2, ChevronDown, ChevronRight, Download, Edit, Send, Layers, Warehouse, Truck, IndianRupee, AlertTriangle, Check } from 'lucide-react';
import Pagination from '../../components/common/Pagination';
import Modal from '../../components/common/Modal';
import PageHeader from '../../components/common/PageHeader';
import { generateStockReport, generateSendChallanPDF } from '../../utils/pdfGenerator';
import './StockList.css';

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

const fmtMoney = (n) => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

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

// Main Product Accordion: Houses all purchase batches of that product directly in a detailed table
const ProductGroup = ({ productName, batches = [], defaultOpen = true, formatDate, handleDeleteStock, handleDispatchOpen, handleEditOpen }) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  const bought = sumBy(batches, 'purchasedQuantity');
  const left = sumBy(batches, 'remainingQuantity');
  const value = batches.reduce((a, b) => a + (Number(b.remainingQuantity) || 0) * (Number(b.purchaseRate) || 0), 0);
  const pct = bought > 0 ? Math.round((left / bought) * 100) : 0;

  // Find unique purchase rates to display in header
  const uniqueRates = [...new Set(batches.map(b => (Number(b.purchaseRate) || 0).toFixed(2)))];
  const hasMultipleRates = uniqueRates.length > 1;

  return (
    <div className={`stock-product-group ${isOpen ? 'open' : ''}`} style={{ marginBottom: 14 }}>
      <button type="button" className="stock-product-header" onClick={() => setIsOpen(!isOpen)}>
        <span className="stock-product-name">
          <span className="stock-product-icon"><Package size={18} /></span>
          <span>
            <span className="stock-product-title">{productName}</span>
            <span className="cell-sub">
              {batches.length > 1
                ? `${batches.length} Batches ${hasMultipleRates ? `(Different Rates: ₹${uniqueRates.join(', ₹')} / KG)` : `(Rate: ₹${uniqueRates[0]} / KG)`}`
                : batches[0]?.batchId
                ? `Batch: ${batches[0].batchId} · Rate: ₹${Number(batches[0].purchaseRate || 0).toFixed(2)}/KG`
                : 'Product Stock'}
            </span>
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
        <div className="stock-product-body" style={{ padding: 0 }}>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ margin: 0, width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'var(--color-surface-muted, #f8fafc)' }}>
                  <th style={{ padding: '12px 16px' }}>Batch ID</th>
                  <th style={{ padding: '12px 16px' }}>Purchase Rate</th>
                  <th style={{ padding: '12px 16px' }}>Supplier & Date</th>
                  <th style={{ padding: '12px 16px' }}>Godown Stock</th>
                  <th style={{ padding: '12px 16px' }}>Stock Value</th>
                  <th style={{ padding: '12px 16px' }}>Status</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {batches.map(batch => {
                  const av = availability(batch);
                  const bBought = Number(batch.purchasedQuantity) || 0;
                  const bLeft = Number(batch.remainingQuantity) || 0;
                  const rate = Number(batch.purchaseRate) || 0;
                  const val = Math.round(bLeft * rate);
                  const sent = (Number(batch.inTransitQuantity) || 0) + (Number(batch.packagingGodownQuantity) || 0);
                  const isNew = Date.now() - new Date(batch.createdAt || 0).getTime() < 24 * 60 * 60 * 1000;

                  return (
                    <tr key={batch._id} style={{ borderBottom: '1px solid var(--color-border)', backgroundColor: '#fff' }}>
                      <td className="cell-primary" data-label="Batch ID">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <strong style={{ fontSize: 13, color: 'var(--color-text)' }}>{batch.batchId}</strong>
                          {isNew && <span className="badge badge-success" style={{ fontSize: 10, padding: '1px 6px' }}>New</span>}
                        </div>
                      </td>

                      <td data-label="Purchase Rate">
                        <span className="badge badge-info" style={{ fontWeight: 700, fontSize: 12, padding: '3px 8px' }}>
                          ₹{rate.toFixed(2)} / KG
                        </span>
                      </td>

                      <td data-label="Supplier & Date">
                        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text)' }}>{batch.supplier || '—'}</div>
                        <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>{formatDate(batch.purchaseDate)}</div>
                      </td>

                      <td data-label="Godown Stock">
                        <div style={{ minWidth: 160 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 3 }}>
                            <span><strong>{fmtNum(bLeft)}</strong> / {fmtNum(bBought)} KG</span>
                            <span className="text-muted">{av.pct}%</span>
                          </div>
                          <span className="stock-meter wide"><span className={av.bar} style={{ width: `${av.pct}%` }} /></span>
                          {sent > 0 && (
                            <div style={{ fontSize: 11, color: 'var(--color-warning)', marginTop: 4, fontWeight: 500 }}>
                              {fmtNum(sent)} KG with packaging
                            </div>
                          )}
                        </div>
                      </td>

                      <td data-label="Stock Value">
                        <strong style={{ fontSize: 14, color: bLeft > 0 ? 'var(--color-primary)' : 'var(--color-text-muted)' }}>
                          ₹{fmtNum(val)}
                        </strong>
                      </td>

                      <td className="cell-status" data-label="Status">
                        <span className={`badge ${av.cls}`} style={{ fontSize: 11 }}>{av.label}</span>
                      </td>

                      <td className="cell-actions" data-label="Actions" style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <button
                            type="button"
                            className="btn-primary btn-sm"
                            onClick={() => handleDispatchOpen(batch)}
                            disabled={bLeft <= 0}
                            title={bLeft <= 0 ? 'Nothing left to send' : 'Send to packaging'}
                            style={{ height: 30, padding: '0 10px', fontSize: 12, gap: 4 }}
                          >
                            <Send size={13} /> Dispatch
                          </button>
                          <button
                            type="button"
                            className="icon-btn edit"
                            onClick={() => handleEditOpen(batch)}
                            title="Edit Batch"
                            style={{ width: 30, height: 30 }}
                          >
                            <Edit size={14} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn delete"
                            onClick={() => handleDeleteStock(batch._id)}
                            title="Delete Batch"
                            style={{ width: 30, height: 30 }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

const StockList = () => {
  const [stocks, setStocks] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;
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
    selectedDriverId: null,
    driverName: '',
    driverMobile: '',
    tempoNumber: '',
    driverRatePerKg: '',
    driverRateUnit: 'rupee',
    driverAdvance: '',
    fromAddress: '',
    toAddress: ''
  });

  const [packagingPanels, setPackagingPanels] = useState([]);
  const [registeredDrivers, setRegisteredDrivers] = useState([]);
  const [predefinedDrivers, setPredefinedDrivers] = useState([]);
  const [showTransport, setShowTransport] = useState(false);
  const [isSubmittingDispatch, setIsSubmittingDispatch] = useState(false);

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

  // Drivers from Driver Management Master and previous purchases
  const fetchKnownDrivers = async () => {
    try {
      const map = new Map();
      // 1. Fetch from Drivers Master
      try {
        const dRes = await fetch(`${import.meta.env.VITE_API_URL}/drivers`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` }
        });
        if (dRes.ok) {
          const dData = await dRes.json();
          const list = Array.isArray(dData) ? dData : [];
          setRegisteredDrivers(list);
          list.forEach(d => {
            if (d.name && !map.has(d.name.toLowerCase())) {
              map.set(d.name.toLowerCase(), {
                _id: d._id,
                name: d.name,
                mobile: d.phone || '',
                tempo: d.vehicleNumber || '',
                defaultRatePerKg: d.defaultRatePerKg,
                rateUnit: d.rateUnit || 'rupee',
                driver: d
              });
            }
          });
        }
      } catch (e) {
        console.error(e);
      }

      // 2. Fetch from Purchases
      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL}/purchases`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` }
        });
        if (res.ok) {
          const data = await res.json();
          (Array.isArray(data) ? data : []).forEach(p => {
            if (p.driverName && !map.has(p.driverName.toLowerCase())) {
              map.set(p.driverName.toLowerCase(), {
                name: p.driverName,
                mobile: p.driverMobileNumber || '',
                tempo: p.tempoNumber || '',
                defaultRatePerKg: p.driverRatePerKg,
                rateUnit: p.driverRateUnit || 'rupee'
              });
            }
          });
        }
      } catch (e) {
        console.error(e);
      }
      setPredefinedDrivers([...map.values()]);
    } catch (err) {
      console.error(err);
    }
  };

  // Formatted driver dropdown options
  const driverDropdownOptions = useMemo(() => {
    const list = [];
    const seen = new Set();
    // Registered drivers with vehicle plate and rate badge
    registeredDrivers.forEach(d => {
      const k = (d.name || '').trim().toLowerCase();
      if (!k) return;
      seen.add(k);
      const vehicle = d.vehicleNumber ? `${d.vehicleNumber}` : (d.vehicleType || 'Tempo');
      const rLabel = d.defaultRatePerKg != null && d.defaultRatePerKg !== '' ? ` · ${d.rateUnit === 'paise' ? `${d.defaultRatePerKg}p` : `₹${d.defaultRatePerKg}`}/KG` : '';
      list.push({
        label: `${d.name} (${vehicle}${rLabel})`,
        value: d.name,
        driver: d
      });
    });
    // Fallback drivers seen in other records
    predefinedDrivers.forEach(d => {
      const k = (d.name || '').trim().toLowerCase();
      if (k && !seen.has(k)) {
        seen.add(k);
        const vehicle = d.tempo ? ` (${d.tempo})` : '';
        list.push({
          label: `${d.name}${vehicle}`,
          value: d.name,
          driver: null
        });
      }
    });
    return list;
  }, [registeredDrivers, predefinedDrivers]);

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
    const panelIds = packagingPanels.map(p => String(p._id));
    setDispatchData(batch);
    setDispatchForm({
      sentQuantity: batch.remainingQuantity || '',
      targetPanelId: panelIds.length === 1 ? panelIds[0] : '',
      packagingRollQuantity: '',
      selectedDriverId: null,
      driverName: '',
      driverMobile: '',
      tempoNumber: '',
      driverRatePerKg: '',
      driverRateUnit: 'rupee',
      driverAdvance: '',
      fromAddress: '',
      toAddress: ''
    });
    setShowTransport(false);
    setShowDispatchModal(true);
  };

  const handlePanelSelect = (panelId) => {
    setDispatchForm(prev => ({ ...prev, targetPanelId: panelId }));
  };

  const handleDriverSelect = (opt) => {
    const val = opt?.value || opt?.label || (typeof opt === 'string' ? opt : '');
    const d = opt?.driver || registeredDrivers.find(x =>
      (x.name || '').toLowerCase() === val.toLowerCase() ||
      (x._id && x._id === opt?.value)
    );
    if (d) {
      setDispatchForm(prev => ({
        ...prev,
        selectedDriverId: d._id,
        driverName: d.name,
        driverMobile: d.phone || prev.driverMobile,
        tempoNumber: d.vehicleNumber || prev.tempoNumber,
        driverRatePerKg: d.defaultRatePerKg != null && d.defaultRatePerKg !== '' ? String(d.defaultRatePerKg) : prev.driverRatePerKg,
        driverRateUnit: d.rateUnit || prev.driverRateUnit
      }));
    } else {
      const pd = predefinedDrivers.find(x => (x.name || '').toLowerCase() === val.toLowerCase());
      setDispatchForm(prev => ({
        ...prev,
        selectedDriverId: null,
        driverName: val,
        driverMobile: pd?.mobile || prev.driverMobile,
        tempoNumber: pd?.tempo || prev.tempoNumber,
        driverRatePerKg: pd?.defaultRatePerKg != null ? String(pd.defaultRatePerKg) : prev.driverRatePerKg,
        driverRateUnit: pd?.rateUnit || prev.driverRateUnit
      }));
    }
  };

  const handleDispatchClose = () => {
    setShowDispatchModal(false);
    setDispatchData(null);
  };

  const handleDispatchSubmit = async (e) => {
    e.preventDefault();
    if (isSubmittingDispatch) return;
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
    setIsSubmittingDispatch(true);
    try {
      const token = localStorage.getItem('token');
      const dRate = Number(dispatchForm.driverRatePerKg) || 0;
      const freightTotal = dispatchForm.driverRateUnit === 'paise'
        ? Math.round(((qty * dRate) / 100) * 100) / 100
        : Math.round((qty * dRate) * 100) / 100;
      const dAdvance = Number(dispatchForm.driverAdvance) || 0;

      const payload = {
        stockId: dispatchData._id,
        createdBy: "Admin",
        targetPanelId: dispatchForm.targetPanelId,
        sentQuantity: qty,
        packagingRollQuantity: Number(dispatchForm.packagingRollQuantity) || 0,
        driverId: dispatchForm.selectedDriverId || null,
        driverName: dispatchForm.driverName || '',
        driverMobileNumber: dispatchForm.driverMobile || '',
        tempoNumberPlate: dispatchForm.tempoNumber || '',
        driverRatePerKg: dRate,
        driverRateUnit: dispatchForm.driverRateUnit || 'rupee',
        driverFreightTotal: freightTotal,
        driverAdvance: dAdvance,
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
      alert('Network error while dispatching stock');
    } finally {
      setIsSubmittingDispatch(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return '';
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  // Filtered stocks list (sorted newest first)
  const filteredStocks = useMemo(() => {
    const list = stocks.filter(s => {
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
    });

    return list.sort((a, b) => new Date(b.createdAt || b.purchaseDate || 0) - new Date(a.createdAt || a.purchaseDate || 0));
  }, [stocks, searchTerm, filterType, singleDate, startDate, endDate, monthDate, yearDate]);

  // Grouped by Product Name -> list of all its batches
  const groupedData = useMemo(() => {
    const groups = {};
    filteredStocks.forEach(batch => {
      const pName = batch.productName || "Unknown Product";
      if (!groups[pName]) groups[pName] = [];
      groups[pName].push(batch);
    });
    // Sort batches newest first
    Object.keys(groups).forEach(pName => {
      groups[pName].sort((a, b) => new Date(b.createdAt || b.purchaseDate || 0) - new Date(a.createdAt || a.purchaseDate || 0));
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
  const dSentKg = Number(dispatchForm.sentQuantity) || 0;
  const dDriverRate = Number(dispatchForm.driverRatePerKg) || 0;
  const calculatedFreight = dispatchForm.driverRateUnit === 'paise'
    ? Math.round(((dSentKg * dDriverRate) / 100) * 100) / 100
    : Math.round((dSentKg * dDriverRate) * 100) / 100;
  const dAdvanceAmount = Number(dispatchForm.driverAdvance) || 0;
  const calculatedNetTripDue = Math.max(0, Math.round((calculatedFreight - dAdvanceAmount) * 100) / 100);
  const dStep2Done = !!(dispatchForm.driverName || dispatchForm.tempoNumber);

  // Edit preview numbers
  const eBought = Number(editForm.purchasedQuantity) || 0;
  const eLeft = Number(editForm.remainingQuantity) || 0;
  const eUsed = Math.max(0, eBought - eLeft);
  const eInvalid = eLeft > eBought;

  return (
    <>
      <main className="page">
        <PageHeader title="Stock Batches" subtitle="Raw material in the main godown, grouped by product">
          <button className="btn-outline" onClick={() => generateStockReport(groupedData, "COMPLETE STOCK REPORT")}>
            <Download size={16} /> Generate Report
          </button>
        </PageHeader>

        <div className="filter-bar" style={{ alignItems: 'flex-end', gap: 12 }}>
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
              <CustomDatePicker value={singleDate ? new Date(singleDate) : null} onChange={date => setSingleDate(date ? date.toISOString().split('T')[0] : '')} />
            </div>
          )}

          {filterType === 'range' && (
            <>
              <div className="filter-item">
                <label className="form-label">Start Date</label>
                <CustomDatePicker value={startDate ? new Date(startDate) : null} onChange={date => setStartDate(date ? date.toISOString().split('T')[0] : '')} />
              </div>
              <div className="filter-item">
                <label className="form-label">End Date</label>
                <CustomDatePicker value={endDate ? new Date(endDate) : null} onChange={date => setEndDate(date ? date.toISOString().split('T')[0] : '')} />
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
          <div className="kpi-card" style={{ '--kpi-color': '#ff9f1c' }}>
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

        {/* Product Accordion List */}
        <div className="stock-accordion-container">
          {entries.length === 0 ? (
            <div className="card empty-state">
              {stocks.length === 0 ? 'No stock yet. Batches appear here when a purchase is marked Completed.' : 'No stock batches match these filters.'}
            </div>
          ) : (
            currentEntries.map(([productName, productBatches]) => (
              <ProductGroup
                key={productName}
                productName={productName}
                batches={productBatches}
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
        subtitle={editBatch ? `${editBatch.batchId} · ${editBatch.productName} · Rate: ₹${Number(editBatch.purchaseRate || 0).toFixed(2)}/KG` : ''}
        size="md"
        onClose={() => setShowEditModal(false)}
        onSubmit={handleEditSubmit}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setShowEditModal(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={eInvalid}>Save Changes</button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-group">
            <label className="form-label">Purchased Quantity (KG)</label>
            <div className="input-affix">
              <input
                type="number"
                step="any"
                min="0"
                value={editForm.purchasedQuantity}
                onChange={e => setEditForm({ ...editForm, purchasedQuantity: e.target.value })}
                required
              />
              <span className="affix">KG</span>
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Available in Godown (KG)</label>
            <div className="input-affix">
              <input
                type="number"
                step="any"
                min="0"
                value={editForm.remainingQuantity}
                onChange={e => setEditForm({ ...editForm, remainingQuantity: e.target.value })}
                required
              />
              <span className="affix">KG</span>
            </div>
          </div>
          {eInvalid && <div className="alert alert-error" style={{ margin: '12px 0 0' }}>Available quantity cannot be more than the purchased quantity.</div>}
        </div>
      </Modal>

      {/* Dispatch Modal */}
      <Modal
        isOpen={showDispatchModal && !!dispatchData}
        title="Send Raw Stock to Packaging"
        subtitle={dispatchData ? `Batch: ${dispatchData.batchId} · ${dispatchData.productName} · Purchase Rate: ₹${Number(dispatchData.purchaseRate || 0).toFixed(2)}/KG` : ''}
        size="xl"
        onClose={handleDispatchClose}
        onSubmit={handleDispatchSubmit}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={handleDispatchClose} disabled={isSubmittingDispatch}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={isSubmittingDispatch || dOver}>
              <Send size={16} /> {isSubmittingDispatch ? 'Dispatching...' : `Dispatch ${dQty > 0 && !dOver ? `${fmtNum(dQty)} KG` : ''}`}
            </button>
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
                    <h3 className="pf-step-title">Quantity &amp; Destination</h3>
                    <p className="pf-step-hint">How much to send and to which packaging panel</p>
                  </div>
                </div>
                <div className="pf-step-body">
                  <div className="form-grid">
                    <div className="form-group">
                      <label className="form-label">Quantity to Send (KG)<span className="req">*</span></label>
                      <div className="input-affix" style={dOver ? { borderColor: 'var(--color-danger)' } : undefined}>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={dispatchForm.sentQuantity}
                          onChange={(e) => setDispatchForm({...dispatchForm, sentQuantity: e.target.value})}
                          required
                          autoFocus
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
                          step="1"
                          placeholder="e.g. 2"
                          value={dispatchForm.packagingRollQuantity}
                          onChange={(e) => setDispatchForm({...dispatchForm, packagingRollQuantity: e.target.value})}
                          required
                        />
                        <span className="affix">rolls</span>
                      </div>
                      <p className="form-hint">Number of rolls sent with this murmura</p>
                    </div>

                    <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                      <label className="form-label">Packaging Panel Destination<span className="req">*</span></label>
                      <CustomDropdown
                        options={packagingPanels.map(p => ({ value: p._id, label: p.name }))}
                        value={dispatchForm.targetPanelId}
                        onChange={opt => handlePanelSelect(opt.value)}
                        placeholder="Select packaging panel destination"
                      />
                    </div>
                  </div>
                </div>
              </section>

              {/* STEP 2: Optional Driver / Delivery */}
              <section className="pf-step">
                <div className="pf-step-head" style={{ cursor: 'pointer' }} onClick={() => setShowTransport(v => !v)}>
                  <span className={`pf-step-num ${dStep2Done ? 'done' : ''}`}>{dStep2Done ? <Check size={15} /> : 2}</span>
                  <div style={{ flex: 1 }}>
                    <h3 className="pf-step-title">Driver &amp; Tempo (Optional)</h3>
                    <p className="pf-step-hint">
                      {dispatchForm.driverName || dispatchForm.tempoNumber
                        ? `${[dispatchForm.driverName, dispatchForm.tempoNumber].filter(Boolean).join(' · ')}${calculatedFreight > 0 ? ` · ₹${fmtMoney(calculatedFreight)} freight` : ''}`
                        : 'Vehicle, driver, freight rate and address details'}
                    </p>
                  </div>
                  {showTransport ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                </div>
                {showTransport && (
                  <div className="pf-step-body">
                    <div className="form-grid-3">
                      <div className="form-group">
                        <label className="form-label">Driver Name</label>
                        <CustomDropdown
                          options={driverDropdownOptions}
                          value={dispatchForm.driverName}
                          onChange={handleDriverSelect}
                          placeholder="Select or enter driver"
                          onAddNew={name => handleDriverSelect({ value: name })}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Driver Mobile</label>
                        <div className="input-affix">
                          <span className="affix">+91</span>
                          <input
                            type="text"
                            maxLength={10}
                            value={dispatchForm.driverMobile}
                            onChange={e => setDispatchForm({ ...dispatchForm, driverMobile: e.target.value.replace(/\D/g, '') })}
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
                          onChange={e => setDispatchForm({ ...dispatchForm, tempoNumber: e.target.value.toUpperCase() })}
                          placeholder="GJ 05 AB 1234"
                        />
                      </div>
                    </div>

                    {/* Driver Rate per KG and Advance Inputs */}
                    <div className="form-grid" style={{ marginTop: 12 }}>
                      <div className="form-group">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <label className="form-label" style={{ margin: 0 }}>Driver Freight Rate per KG</label>
                          <div className="rate-unit-toggle" style={{ display: 'inline-flex', background: '#e2e8f0', borderRadius: 6, padding: 2 }}>
                            <button
                              type="button"
                              className={`rate-unit-btn ${dispatchForm.driverRateUnit === 'rupee' ? 'active' : ''}`}
                              onClick={() => setDispatchForm(prev => ({ ...prev, driverRateUnit: 'rupee' }))}
                              style={{
                                border: 'none',
                                background: dispatchForm.driverRateUnit === 'rupee' ? '#fff' : 'transparent',
                                color: dispatchForm.driverRateUnit === 'rupee' ? '#dc2626' : '#64748b',
                                fontWeight: 600,
                                fontSize: 11,
                                padding: '2px 8px',
                                borderRadius: 4,
                                cursor: 'pointer'
                              }}
                            >
                              ₹ (Rupees)
                            </button>
                            <button
                              type="button"
                              className={`rate-unit-btn ${dispatchForm.driverRateUnit === 'paise' ? 'active' : ''}`}
                              onClick={() => setDispatchForm(prev => ({ ...prev, driverRateUnit: 'paise' }))}
                              style={{
                                border: 'none',
                                background: dispatchForm.driverRateUnit === 'paise' ? '#fff' : 'transparent',
                                color: dispatchForm.driverRateUnit === 'paise' ? '#dc2626' : '#64748b',
                                fontWeight: 600,
                                fontSize: 11,
                                padding: '2px 8px',
                                borderRadius: 4,
                                cursor: 'pointer'
                              }}
                            >
                              p (Paise)
                            </button>
                          </div>
                        </div>
                        <div className="input-affix">
                          <span className="affix">{dispatchForm.driverRateUnit === 'rupee' ? '₹' : 'paise'}</span>
                          <input
                            type="number"
                            step="any"
                            min="0"
                            className="form-control"
                            value={dispatchForm.driverRatePerKg}
                            onChange={(e) => setDispatchForm({ ...dispatchForm, driverRatePerKg: e.target.value })}
                            placeholder={dispatchForm.driverRateUnit === 'rupee' ? 'e.g. 1.00' : 'e.g. 50'}
                          />
                          <span className="affix">/ KG</span>
                        </div>
                      </div>

                      <div className="form-group">
                        <label className="form-label">Trip Advance Given (₹)</label>
                        <div className="input-affix">
                          <span className="affix">₹</span>
                          <input
                            type="number"
                            step="any"
                            min="0"
                            className="form-control"
                            value={dispatchForm.driverAdvance}
                            onChange={(e) => setDispatchForm({ ...dispatchForm, driverAdvance: e.target.value })}
                            placeholder="Optional advance paid to driver"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Live Freight Calculation Bar */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc', padding: '10px 14px', borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 13, flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                      <div>
                        <span style={{ color: '#64748b' }}>Calculated Total Freight: </span>
                        <strong>{fmtNum(dSentKg)} KG</strong> × <strong>{dispatchForm.driverRatePerKg || 0} {dispatchForm.driverRateUnit === 'paise' ? 'paise' : '₹'}</strong> = <strong className="text-success" style={{ fontSize: 14 }}>₹{fmtMoney(calculatedFreight)}</strong>
                        {dAdvanceAmount > 0 && (
                          <span style={{ marginLeft: 10, color: '#64748b' }}>
                            − Adv: <strong className="text-warning">₹{fmtMoney(dAdvanceAmount)}</strong> = Due: <strong style={{ color: '#2563eb' }}>₹{fmtMoney(calculatedNetTripDue)}</strong>
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 11, color: '#64748b' }}>
                        Tracks in <strong>Drivers &amp; Transport</strong> hisab
                      </div>
                    </div>

                    <div className="form-grid" style={{ marginTop: 12 }}>
                      <div className="form-group">
                        <label className="form-label">From Address</label>
                        <textarea
                          className="form-control"
                          rows={2}
                          value={dispatchForm.fromAddress}
                          onChange={e => setDispatchForm({ ...dispatchForm, fromAddress: e.target.value })}
                          placeholder="Main Godown address"
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">To Address</label>
                        <textarea
                          className="form-control"
                          rows={2}
                          value={dispatchForm.toAddress}
                          onChange={e => setDispatchForm({ ...dispatchForm, toAddress: e.target.value })}
                          placeholder="Packaging unit address"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </section>
            </div>

            {/* Live side summary */}
            <aside className="pf-summary">
              <p className="pf-summary-title">Dispatch Summary</p>
              <div className="pf-summary-row"><span>Batch ID</span><strong>{dispatchData.batchId}</strong></div>
              <div className="pf-summary-row"><span>Product</span><strong>{dispatchData.productName}</strong></div>
              <div className="pf-summary-row"><span>Purchase Rate</span><strong style={{ color: '#0284c7' }}>₹{Number(dispatchData.purchaseRate || 0).toFixed(2)} / KG</strong></div>
              <div className="pf-summary-row"><span>Available in Godown</span><span>{fmtNum(dAvailable)} KG</span></div>
              <div className="pf-summary-row"><span>Destination</span><span>{dPanelName || 'Not selected'}</span></div>
              <div className="pf-summary-row"><span>Quantity to Send</span><strong className={dOver ? 'text-danger' : ''}>{dQty > 0 ? `${fmtNum(dQty)} KG` : '—'}</strong></div>
              <div className="pf-summary-row"><span>Remaining in Batch</span><span>{fmtNum(dLeft)} KG</span></div>
              <div className="pf-summary-row"><span>Rolls</span><span>{dispatchForm.packagingRollQuantity ? `${dispatchForm.packagingRollQuantity} rolls` : '—'}</span></div>
              {dispatchForm.driverName && (
                <>
                  <div className="pf-summary-row"><span>Driver</span><strong>{dispatchForm.driverName}</strong></div>
                  {dispatchForm.tempoNumber && <div className="pf-summary-row"><span>Tempo</span><span>{dispatchForm.tempoNumber}</span></div>}
                  {calculatedFreight > 0 && (
                    <div className="pf-summary-row">
                      <span>Driver Freight</span>
                      <strong className="text-success">₹{fmtMoney(calculatedFreight)}</strong>
                    </div>
                  )}
                  {dAdvanceAmount > 0 && (
                    <div className="pf-summary-row">
                      <span>Trip Advance</span>
                      <strong className="text-warning">₹{fmtMoney(dAdvanceAmount)}</strong>
                    </div>
                  )}
                  {calculatedFreight > 0 && (
                    <div className="pf-summary-row">
                      <span>Net Freight Due</span>
                      <strong style={{ color: '#2563eb' }}>₹{fmtMoney(calculatedNetTripDue)}</strong>
                    </div>
                  )}
                </>
              )}

              <div className="pf-total">
                <p className="pf-total-label">Dispatch Value</p>
                <p className="pf-total-value">₹{fmtNum(Math.round(dQty * (Number(dispatchData.purchaseRate) || 0)))}</p>
                {dQty > 0 && <p className="pf-total-calc">{fmtNum(dQty)} KG × ₹{Number(dispatchData.purchaseRate || 0).toFixed(2)}/KG</p>}
              </div>
            </aside>
          </div>
        )}
      </Modal>
    </>
  );
};

export default StockList;
