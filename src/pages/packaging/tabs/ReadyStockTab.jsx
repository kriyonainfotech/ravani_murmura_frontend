import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { Edit, Trash2, Eye, PackageCheck, Truck, IndianRupee, AlertTriangle, Package, Check } from 'lucide-react';
import Modal from '../../../components/common/Modal';
import PageHeader from '../../../components/common/PageHeader';
import StockSwitch from './StockSwitch';
import './ReadyStockTab.css';
import Pagination from '../../../components/common/Pagination';
import usePagination from '../../../hooks/usePagination';
import { extrasOf } from '../../../components/stock/TheliCostingTable';
import { isSuperAdmin } from '../../../utils/sessionGuard';
import CostingUnitSelector from '../../../components/common/CostingUnitSelector';
import { useCostingUnit, COSTING_UNITS } from '../../../context/CostingUnitContext';

const fmtNum = (n) => {
  const v = Number(n) || 0;
  return Number.isInteger(v) ? v.toLocaleString('en-IN') : v.toLocaleString('en-IN', { maximumFractionDigits: 2 });
};
const money = (n) => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-');
const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-');

// Packets produced / dispatched / still available for one ready-stock batch
const countsOf = (s) => {
  const hasPackets = Number(s.totalPackets) > 0 || Number(s.availablePackets) > 0;
  const isKg = !hasPackets && (s.costingUnit === 'kg' || Number(s.totalWeightKg) > 0);
  const available = hasPackets ? (Number(s.availablePackets) || 0) : (Number(s.availableWeightKg) || 0);
  const total = hasPackets ? (Number(s.totalPackets) || available) : (Number(s.totalWeightKg) || available);
  const dispatched = hasPackets ? (Number(s.dispatchedPackets) || Math.max(0, total - available)) : (Number(s.dispatchedWeightKg) || Math.max(0, total - available));
  const pct = total > 0 ? Math.round((available / total) * 100) : 0;
  return { available, total, dispatched, pct, isKg };
};

const statusOf = (c) => {
  if (c.available <= 0) return { key: 'out', label: 'Sold Out', cls: 'badge-neutral' };
  if (c.pct <= 20) return { key: 'low', label: 'Low Stock', cls: 'badge-warning' };
  return { key: 'in', label: 'In Stock', cls: 'badge-success' };
};

const ReadyStockTab = () => {
  // Only the admin corrects or deletes stock; packaging staff just view it
  const canEdit = JSON.parse(localStorage.getItem('user') || '{}').role !== 'packaging';
  const [stock, setStock] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [infoStock, setInfoStock] = useState(null);
  const [dispatchHistory, setDispatchHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [costing, setCosting] = useState({});

  const { costingUnit, convertCost, formatCost, getUnitLabel, getUnitName, COSTING_UNITS } = useCostingUnit();
  const [tableCostUnit, setTableCostUnit] = useState(costingUnit || 'kg');
  const [modalCostUnit, setModalCostUnit] = useState(costingUnit || 'kg');

  const [showEditModal, setShowEditModal] = useState(false);
  const [editStock, setEditStock] = useState(null);
  const [editPackets, setEditPackets] = useState('');
  const [editWeight, setEditWeight] = useState('');
  const [editWeightUnit, setEditWeightUnit] = useState('KG');
  const [editCost, setEditCost] = useState('');

  useEffect(() => {
    if (costingUnit) {
      setTableCostUnit(costingUnit);
      setModalCostUnit(costingUnit);
    }
  }, [costingUnit]);

  useEffect(() => {
    fetchReadyStock();
    fetchCosting();
  }, []);

  // Cost breakdown, selling rate and profit per batch, keyed by ready-stock id
  const fetchCosting = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/stocks/costing`);
      setCosting(Object.fromEntries(res.data.map(r => [r._id, r])));
    } catch (err) {
      console.error(err);
    }
  };

  const fetchDispatchHistory = async (stockId) => {
    setHistoryLoading(true);
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/dispatch/history/${stockId}`);
      setDispatchHistory(res.data);
    } catch (err) {
      console.error(err);
    }
    setHistoryLoading(false);
  };

  const handleOpenInfo = (s) => {
    setInfoStock(s);
    setDispatchHistory([]);
    fetchDispatchHistory(s._id);
    const unit = s.costingUnit || s.costing?.costingUnit || costing[s._id]?.costing?.costingUnit || costingUnit || 'kg';
    setModalCostUnit(unit);
    setShowInfoModal(true);
  };

  const fetchReadyStock = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/dispatch/ready-stock/all`);
      setStock(res.data);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  const handleEditClick = (s) => {
    setEditStock(s);
    setEditPackets(s.availablePackets || 0);
    setEditWeight(s.availableWeightKg ?? ((s.availableWeightGrams || 0) / 1000)); // UI in KG
    setEditWeightUnit('KG');
    setEditCost(s.costPerKg || s.costPerPacket || '');
    setShowEditModal(true);
  };

  const handleWeightUnitToggle = (unit) => {
    if (unit === editWeightUnit) return;
    setEditWeightUnit(unit);
    if (editWeight !== '') {
      const num = Number(editWeight);
      if (!isNaN(num)) {
        const converted = unit === 'GM' ? Number((num * 1000).toFixed(4)) : Number((num / 1000).toFixed(4));
        setEditWeight(String(converted));
      }
    }
  };

  // Weight follows the packet count (packets × packet size)
  const handleEditPackets = (val) => {
    setEditPackets(val);
    if (editStock?.packetSizeGrams && val !== '') {
      const kg = Math.round(Number(val) * editStock.packetSizeGrams) / 1000;
      setEditWeight(editWeightUnit === 'GM' ? String(Number((kg * 1000).toFixed(4))) : String(kg));
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    try {
      const grams = editWeightUnit === 'GM' ? Number(editWeight) : Number(editWeight) * 1000;
      await axios.put(`${import.meta.env.VITE_API_URL}/dispatch/ready-stock/${editStock._id}`, {
        availablePackets: Number(editPackets),
        availableWeightGrams: grams, // Send back in grams
        costPerKg: editCost !== '' ? Number(editCost) : undefined
      });
      setShowEditModal(false);
      fetchReadyStock();
    } catch (err) {
      alert('Error updating stock');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this ready stock?')) return;
    try {
      await axios.delete(`${import.meta.env.VITE_API_URL}/dispatch/ready-stock/${id}`);
      fetchReadyStock();
    } catch (err) {
      alert('Error deleting stock');
    }
  };

  const rows = useMemo(() => stock.map(s => {
    const c = countsOf(s);
    return { s, c, st: statusOf(c) };
  }), [stock]);

  const stats = useMemo(() => rows.reduce((a, { s, c, st }) => {
    const isKg = c.isKg;
    const itemVal = isKg
      ? (Number(s.availableWeightKg) || 0) * (Number(s.costPerKg) || (Number(s.costPerPacket) || 0))
      : (Number(s.availablePackets) || 0) * (Number(s.costPerPacket) || 0);
    return {
      packets: a.packets + (isKg ? 0 : (Number(s.availablePackets) || 0)),
      kg: a.kg + (Number(s.availableWeightKg) || 0),
      dispatched: a.dispatched + (isKg ? 0 : (Number(s.dispatchedPackets) || 0)),
      dispatchedKg: a.dispatchedKg + (Number(s.dispatchedWeightKg) || 0),
      value: a.value + itemVal,
      low: a.low + (st.key === 'low' ? 1 : 0),
      in: a.in + (st.key !== 'out' ? 1 : 0),
      out: a.out + (st.key === 'out' ? 1 : 0),
    };
  }, { packets: 0, kg: 0, dispatched: 0, dispatchedKg: 0, value: 0, low: 0, in: 0, out: 0 }), [rows]);

  const visibleRows = rows.filter(({ s, st }) => {
    const term = searchTerm.toLowerCase();
    const matchesSearch = !term || [s.productType, s.stockBatchId, s.productionBatchId, s.operatorName].some(v => (v || '').toLowerCase().includes(term));
    const matchesStatus = statusFilter === 'all' || (statusFilter === 'in' ? st.key !== 'out' : st.key === 'out');
    return matchesSearch && matchesStatus;
  });

  // info modal
  const ic = infoStock ? countsOf(infoStock) : null;
  const historyTotals = dispatchHistory.reduce((a, d) => ({
    packets: a.packets + (Number(d.packetsToDispatch) || 0),
    kg: a.kg + (Number(d.weightToDispatchKg) || 0),
  }), { packets: 0, kg: 0 });

  // edit modal
  const ec = editStock ? countsOf(editStock) : null;
  const eOver = ec && Number(editPackets) > ec.total;

  // Pagination (10 rows per page; back to page 1 when filters change)
  const rowPager = usePagination(visibleRows, 10, `${searchTerm}|${statusFilter}`);

  return (
    <main className="page">
      <PageHeader title="Stock" subtitle="Packed stock ready to send">
        <CostingUnitSelector size="sm" customUnit={tableCostUnit} onChange={setTableCostUnit} />
      </PageHeader>
      <StockSwitch />

      <div className="kpi-grid">
        <div className="kpi-card" style={{ '--kpi-color': 'var(--color-success)' }}>
          <span className="kpi-icon"><PackageCheck size={18} /></span>
          <p className="kpi-label">Stock Available</p>
          <p className="kpi-value">
            {stats.packets > 0 ? `${fmtNum(stats.packets)} theli` : `${fmtNum(stats.kg)} KG`}
          </p>
          <p className="kpi-meta">
            {stats.packets > 0 && stats.kg > 0
              ? `${fmtNum(stats.kg)} KG ready (${fmtNum(stats.packets)} theli)`
              : `${fmtNum(stats.kg)} KG ready to dispatch`}
          </p>
        </div>
        <div className="kpi-card" style={{ '--kpi-color': '#2a78d6' }}>
          <span className="kpi-icon"><Truck size={18} /></span>
          <p className="kpi-label">Dispatched / Sold</p>
          <p className="kpi-value">
            {stats.dispatched > 0 ? `${fmtNum(stats.dispatched)} theli` : `${fmtNum(stats.dispatchedKg)} KG`}
          </p>
          <p className="kpi-meta">{fmtNum(stats.dispatchedKg)} KG sent out</p>
        </div>
        <div className="kpi-card" style={{ '--kpi-color': 'var(--color-primary)' }}>
          <span className="kpi-icon"><IndianRupee size={18} /></span>
          <p className="kpi-label">Stock Value</p>
          <p className="kpi-value">₹{fmtNum(Math.round(stats.value))}</p>
          <p className="kpi-meta">
            {stats.kg > 0 ? `${fmtNum(stats.kg)} KG in ready stock` : 'available stock value'}
          </p>
        </div>
        <div className="kpi-card" style={{ '--kpi-color': 'var(--color-warning)' }}>
          <span className="kpi-icon"><AlertTriangle size={18} /></span>
          <p className="kpi-label">Low Stock</p>
          <p className="kpi-value">{stats.low}</p>
          <p className="kpi-meta">batches at 20% or less</p>
        </div>
      </div>

      <div className="filter-bar">
        <div className="filter-grow">
          <input
            type="text"
            className="search-input"
            placeholder="Search product, batch or operator..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="tabs">
        {[
          { key: 'all', label: 'All', count: rows.length },
          { key: 'in', label: 'In Stock', count: stats.in },
          { key: 'out', label: 'Sold Out', count: stats.out },
        ].map(t => (
          <button key={t.key} type="button" className={`tab ${statusFilter === t.key ? 'active' : ''}`} onClick={() => setStatusFilter(t.key)}>
            {t.label} <span className="tab-count">{t.count}</span>
          </button>
        ))}
      </div>

      <div className="table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Stock Qty</th>
              <th>Weight</th>
              <th>Cost</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="6" className="cell-empty">Loading...</td></tr>
            ) : visibleRows.length === 0 ? (
              <tr>
                <td colSpan="6" className="cell-empty">
                  {stock.length === 0 ? 'No ready stock yet. Packed products appear here when a machine run is completed.' : 'No ready stock matches these filters.'}
                </td>
              </tr>
            ) : rowPager.pageItems.map(({ s, c, st }) => (
              <tr key={s._id}>
                <td data-label="Product" className="cell-primary rs-product-cell">
                  <div className="rs-product">
                    <span className="rs-product-icon"><Package size={16} /></span>
                    <div>
                      <span className="rs-product-name">{s.productType} <span className="rs-size">{s.costingUnit === 'kg' ? 'KG' : `${s.packetSizeGrams}g`}</span></span>
                      <span className="cell-sub" style={{ fontWeight: 400 }}>{s.stockBatchId || 'N/A'} · packed {fmtDate(s.productionDate)}</span>
                    </div>
                  </div>
                </td>
                <td data-label="Stock Qty" className="cell-full">
                  <div className="rs-stock">
                    {(() => {
                      if (Number(s.availablePackets) > 0 || Number(s.totalPackets) > 0) {
                        return (
                          <>
                            <div className="rs-stock-top">
                              <span><strong>{fmtNum(c.available)}</strong> theli available</span>
                              <span className="text-muted">of {fmtNum(c.total)}</span>
                            </div>
                            <span className="rs-meter"><span className={st.key} style={{ width: `${c.pct}%` }} /></span>
                            <span className="cell-sub">{s.packetSizeGrams ? `${s.packetSizeGrams}g theli` : ''}{c.dispatched > 0 ? ` · ${fmtNum(c.dispatched)} dispatched` : ''}</span>
                          </>
                        );
                      }
                      return (
                        <>
                          <div className="rs-stock-top">
                            <span><strong>{fmtNum(s.availableWeightKg)}</strong> KG available</span>
                            <span className="text-muted">of {fmtNum(s.totalWeightKg)} KG</span>
                          </div>
                          <span className="rs-meter"><span className={st.key} style={{ width: `${c.pct}%` }} /></span>
                          <span className="cell-sub">Bulk / Loose (KG)</span>
                        </>
                      );
                    })()}
                  </div>
                </td>
                <td data-label="Weight">
                  <span className="fw-600">{fmtNum(s.availableWeightKg)} KG</span>
                  <span className="cell-sub">of {fmtNum(s.totalWeightKg)} KG</span>
                </td>
                <td data-label="Cost">
                  {c.isKg ? (
                    <div>
                      <span className="fw-600">₹{money(s.costPerKg || s.costPerPacket || 0)} / KG</span>
                      <span className="cell-sub" style={{ display: 'block' }}>
                        ₹{fmtNum(Math.round((Number(s.availableWeightKg) || 0) * (Number(s.costPerKg) || 0)))} value
                      </span>
                      {s.costing && (
                        <span className="cell-sub" style={{ display: 'block', fontSize: 11 }}>
                          raw ₹{money(s.costing.purchaseRate || s.costing.rawCost || 0)} + extra ₹{money(Math.max(0, (Number(s.costPerKg) || 0) - (Number(s.costing.purchaseRate || s.costing.rawCost) || 0)))}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div>
                      <span className="fw-600">₹{formatCost(convertCost(s.costPerPacket, s.packetSizeGrams, tableCostUnit), tableCostUnit)}</span>
                      <span className="cell-sub" style={{ display: 'block' }}>
                        {getUnitLabel(tableCostUnit)} · ₹{fmtNum(Math.round(c.available * (Number(s.costPerPacket) || 0)))} value
                      </span>
                      {costing[s._id] && (
                        <span className="cell-sub" style={{ display: 'block', fontSize: 11 }}>
                          raw ₹{formatCost(convertCost(costing[s._id].costing.rawCost, s.packetSizeGrams, tableCostUnit), tableCostUnit)} + pack/transport ₹{formatCost(convertCost(extrasOf(costing[s._id].costing), s.packetSizeGrams, tableCostUnit), tableCostUnit)}
                        </span>
                      )}
                    </div>
                  )}
                </td>
                <td data-label="Status" className="cell-status">
                  <span className={`badge ${st.cls}`}>{st.label}</span>
                </td>
                <td data-label="Actions" className="cell-actions">
                  <div className="action-group">
                    <button className="icon-btn view" onClick={() => handleOpenInfo(s)} title="View details & dispatches"><Eye size={16} /></button>
                    {canEdit && (
                      <>
                        <button className="icon-btn edit" onClick={() => handleEditClick(s)} title="Edit"><Edit size={16} /></button>
                        <button className="icon-btn delete" onClick={() => handleDelete(s._id)} title="Delete"><Trash2 size={16} /></button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination currentPage={rowPager.page} totalPages={rowPager.totalPages} onPageChange={rowPager.setPage} />

      {/* Details */}
      <Modal
        isOpen={showInfoModal && !!infoStock}
        title={infoStock ? `${infoStock.productType} · ${infoStock.packetSizeGrams}g` : 'Ready Stock Details'}
        subtitle={infoStock ? `${infoStock.stockBatchId || 'N/A'} · ${infoStock.productionBatchId}` : ''}
        onClose={() => setShowInfoModal(false)}
        size="lg"
        footer={<button type="button" onClick={() => setShowInfoModal(false)} className="btn-secondary">Close</button>}
      >
        {infoStock && ic && (
          <>
            <div className="rs-stats">
              {(() => {
                const hasPackets = Number(ic.total) > 0;
                const packedQty = hasPackets ? `${fmtNum(ic.total)} theli` : `${fmtNum(infoStock.totalWeightKg)} KG`;
                const sentQty = hasPackets ? `${fmtNum(ic.dispatched)} theli` : `${fmtNum(infoStock.dispatchedWeightKg)} KG`;
                const availQty = hasPackets ? `${fmtNum(ic.available)} theli` : `${fmtNum(infoStock.availableWeightKg)} KG`;
                return (
                  <>
                    <div><p className="detail-label">Packed</p><p className="rs-big">{packedQty}</p><span className="cell-sub">{fmtNum(infoStock.totalWeightKg)} KG</span></div>
                    <div><p className="detail-label">Dispatched</p><p className="rs-big">{sentQty}</p><span className="cell-sub">{fmtNum(infoStock.dispatchedWeightKg)} KG</span></div>
                    <div><p className="detail-label">Available</p><p className="rs-big text-success">{availQty}</p><span className="cell-sub">{fmtNum(infoStock.availableWeightKg)} KG</span></div>
                  </>
                );
              })()}
            </div>
            <div className="rs-split">
              {ic.dispatched > 0 && <span className="sent" style={{ flexGrow: ic.dispatched }} />}
              {ic.available > 0 && <span className="left" style={{ flexGrow: ic.available }} />}
            </div>
            <div className="rs-legend">
              <span><span className="rs-dot sent" />Dispatched {Math.max(0, 100 - ic.pct)}%</span>
              <span><span className="rs-dot left" />Available {ic.pct}%</span>
            </div>

            <h3 className="detail-section-title" style={{ marginTop: 20 }}>Production</h3>
            <div className="detail-grid">
              <div><p className="detail-label">Packed On</p><p className="detail-value">{fmtDateTime(infoStock.productionDate)}</p></div>
              <div><p className="detail-label">Operator</p><p className="detail-value">{infoStock.operatorName || 'N/A'}</p></div>
              <div><p className="detail-label">Cost ({getUnitName(modalCostUnit)})</p><p className="detail-value">₹{formatCost(convertCost(infoStock.costPerPacket, infoStock.packetSizeGrams, modalCostUnit), modalCostUnit)} <span className="cell-sub">{getUnitLabel(modalCostUnit)}</span></p></div>
              <div><p className="detail-label">Raw Batch</p><p className="detail-value">{infoStock.stockBatchId || 'N/A'}</p></div>
            </div>

            {costing[infoStock._id] && (() => {
              const r = costing[infoStock._id];
              const k = r.costing || {};
              const grams = Number(infoStock.packetSizeGrams) || 200;
              return (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, flexWrap: 'wrap', gap: 8 }}>
                    <h3 className="detail-section-title" style={{ margin: 0 }}>
                      Costing ({getUnitName(modalCostUnit)})
                      <span className="badge badge-neutral" style={{ marginLeft: 8, fontSize: '11px', textTransform: 'capitalize' }}>
                        Batch unit: {infoStock.costingUnit || k.costingUnit || 'theli'}
                      </span>
                    </h3>
                    <CostingUnitSelector size="sm" customUnit={modalCostUnit} onChange={setModalCostUnit} showLabel={false} />
                  </div>
                  <div className="detail-grid cols-3" style={{ marginTop: 10 }}>
                    <div>
                      <p className="detail-label">Purchase Rate</p>
                      <p className="detail-value">
                        {modalCostUnit === COSTING_UNITS.GRAM
                          ? `₹${formatCost(k.purchaseRate / 1000, 'gram')} / g`
                          : `₹${fmtNum(k.purchaseRate)} / KG`}
                      </p>
                      <span className="cell-sub">{fmtNum(k.packetsPerKg)} theli / KG</span>
                    </div>
                    <div><p className="detail-label">Raw Cost</p><p className="detail-value">₹{formatCost(convertCost(k.rawCost, grams, modalCostUnit), modalCostUnit)} <span className="cell-sub">{getUnitLabel(modalCostUnit)}</span></p></div>
                    <div>
                      <p className="detail-label">Packaging + Transport</p>
                      <p className="detail-value">₹{formatCost(convertCost(extrasOf(k), grams, modalCostUnit), modalCostUnit)} <span className="cell-sub">{getUnitLabel(modalCostUnit)}</span></p>
                      <span className="cell-sub">₹{formatCost(convertCost(k.packagingCost, grams, modalCostUnit), modalCostUnit)} + ₹{formatCost(convertCost(k.transportCost, grams, modalCostUnit), modalCostUnit)}</span>
                    </div>
                    {Number(k.otherCost) > 0 && <div><p className="detail-label">Other Cost</p><p className="detail-value">₹{formatCost(convertCost(k.otherCost, grams, modalCostUnit), modalCostUnit)} <span className="cell-sub">{getUnitLabel(modalCostUnit)}</span></p></div>}
                    {k.spreadWastage && <div><p className="detail-label">Wastage Share</p><p className="detail-value">₹{formatCost(convertCost(k.wastageCost, grams, modalCostUnit), modalCostUnit)} <span className="cell-sub">{getUnitLabel(modalCostUnit)}</span></p></div>}
                    <div><p className="detail-label">Total Cost</p><p className="detail-value fw-600">₹{formatCost(convertCost(r.costPerPacket, grams, modalCostUnit), modalCostUnit)} <span className="cell-sub">{getUnitLabel(modalCostUnit)}</span></p></div>
                    <div><p className="detail-label">Selling Rate</p><p className="detail-value">{r.sellingRate > 0 ? `₹${formatCost(convertCost(r.sellingRate, grams, modalCostUnit), modalCostUnit)} ${getUnitLabel(modalCostUnit)}` : 'Not set'}</p></div>
                    <div><p className="detail-label">Profit</p><p className={`detail-value fw-600 ${r.profitPerPacket >= 0 ? 'text-success' : 'text-danger'}`}>{r.sellingRate > 0 ? `₹${formatCost(convertCost(r.profitPerPacket, grams, modalCostUnit), modalCostUnit)} ${getUnitLabel(modalCostUnit)}` : '—'}</p></div>
                  </div>
                </>
              );
            })()}

            <h3 className="detail-section-title">Dispatches</h3>
            <div className="table-card">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Challan</th>
                    <th>Store</th>
                    <th className="text-right">Theli</th>
                    <th className="text-right">Weight</th>
                  </tr>
                </thead>
                <tbody>
                  {dispatchHistory.map(d => (
                    <tr key={d._id}>
                      <td data-label="Challan" className="cell-primary">
                        {d.dispatchId}
                        <span className="cell-sub" style={{ fontWeight: 400 }}>{fmtDate(d.dispatchedAt)}</span>
                      </td>
                      <td data-label="Store">{d.destinationStore}</td>
                      <td data-label="Theli" className="text-right fw-600">{fmtNum(d.packetsToDispatch)} theli</td>
                      <td data-label="Weight" className="text-right">{fmtNum(d.weightToDispatchKg)} KG</td>
                    </tr>
                  ))}
                  {dispatchHistory.length === 0 && (
                    <tr><td colSpan="4" className="cell-empty">{historyLoading ? 'Loading...' : 'Not dispatched yet — all stock is still in the godown.'}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            {dispatchHistory.length > 0 && (
              <div className="rs-total">
                <span>{dispatchHistory.length} dispatch{dispatchHistory.length !== 1 ? 'es' : ''}</span>
                <span>Theli <strong>{fmtNum(historyTotals.packets)}</strong></span>
                <span>Weight <strong>{fmtNum(historyTotals.kg)} KG</strong></span>
              </div>
            )}
          </>
        )}
      </Modal>

      {/* Edit */}
      <Modal
        isOpen={showEditModal && !!editStock}
        title="Edit Ready Stock"
        subtitle={editStock ? `${editStock.productType} ${editStock.packetSizeGrams}g · ${editStock.stockBatchId || editStock.productionBatchId}` : ''}
        onClose={() => setShowEditModal(false)}
        size="md"
        onSubmit={handleEditSubmit}
        footer={
          <>
            <button type="button" onClick={() => setShowEditModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary" disabled={eOver}><Check size={16} /> Save Changes</button>
          </>
        }
      >
        {ec && (
          <>
            <div className="form-grid">
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Available Theli<span className="req">*</span></label>
                <div className="input-affix" style={eOver ? { borderColor: 'var(--color-danger)' } : undefined}>
                  <input type="number" min="0" value={editPackets} onChange={e => handleEditPackets(e.target.value)} required />
                  <span className="affix">theli</span>
                </div>
                <p className={`form-hint ${eOver ? 'text-danger' : ''}`}>{eOver ? `Only ${fmtNum(ec.total)} theli were packed.` : `${fmtNum(ec.total)} theli were packed`}</p>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">
                  Available Weight<span className="req">*</span>
                  <span className="unit-toggle">
                    {['KG', 'GM'].map(u => (
                      <button key={u} type="button" className={editWeightUnit === u ? 'active' : ''} onClick={() => handleWeightUnitToggle(u)}>{u}</button>
                    ))}
                  </span>
                </label>
                <div className="input-affix">
                  <input type="number" step="any" min="0" value={editWeight} onChange={e => setEditWeight(e.target.value)} required />
                  <span className="affix">{editWeightUnit}</span>
                </div>
                <p className="form-hint">
                  {editWeight !== '' && editWeightUnit === 'GM' ? `= ${fmtNum(Number(editWeight) / 1000)} KG · ` : ''}
                  Auto-filled from theli × {editStock.packetSizeGrams}g
                </p>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Cost per KG</label>
                <div className="input-affix">
                  <input type="number" step="0.01" min="0" value={editCost} onChange={e => setEditCost(e.target.value)} />
                  <span className="affix">₹ / KG</span>
                </div>
                <p className="form-hint">Cost rate applied to this ready stock batch</p>
              </div>
            </div>
            {!eOver && (
              <>
                <div className="rs-split" style={{ marginTop: 18 }}>
                  {ec.total - Number(editPackets) > 0 && <span className="sent" style={{ flexGrow: ec.total - Number(editPackets) }} />}
                  {Number(editPackets) > 0 && <span className="left" style={{ flexGrow: Number(editPackets) }} />}
                </div>
                <div className="rs-legend">
                  <span><span className="rs-dot sent" />Gone <strong>{fmtNum(Math.max(0, ec.total - Number(editPackets)))}</strong></span>
                  <span><span className="rs-dot left" />Available <strong>{fmtNum(Number(editPackets) || 0)}</strong></span>
                </div>
              </>
            )}
          </>
        )}
      </Modal>
    </main>
  );
};
export default ReadyStockTab;
