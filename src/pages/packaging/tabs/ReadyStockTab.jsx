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

const fmtNum = (n) => {
  const v = Number(n) || 0;
  return Number.isInteger(v) ? v.toLocaleString('en-IN') : v.toLocaleString('en-IN', { maximumFractionDigits: 2 });
};
const money = (n) => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-');
const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-');

// Packets produced / dispatched / still available for one ready-stock batch
const countsOf = (s) => {
  const available = Number(s.availablePackets) || 0;
  const total = Number(s.totalPackets) || (available + (Number(s.dispatchedPackets) || 0));
  const dispatched = Number(s.dispatchedPackets) || Math.max(0, total - available);
  const pct = total > 0 ? Math.round((available / total) * 100) : 0;
  return { available, total, dispatched, pct };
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

  const [showEditModal, setShowEditModal] = useState(false);
  const [editStock, setEditStock] = useState(null);
  const [editPackets, setEditPackets] = useState('');
  const [editWeight, setEditWeight] = useState('');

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
    setShowEditModal(true);
  };

  // Weight follows the packet count (packets × packet size)
  const handleEditPackets = (val) => {
    setEditPackets(val);
    if (editStock?.packetSizeGrams && val !== '') {
      setEditWeight(Math.round(Number(val) * editStock.packetSizeGrams) / 1000);
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.put(`${import.meta.env.VITE_API_URL}/dispatch/ready-stock/${editStock._id}`, {
        availablePackets: Number(editPackets),
        availableWeightGrams: Number(editWeight) * 1000 // Send back in grams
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

  const stats = useMemo(() => rows.reduce((a, { s, c, st }) => ({
    packets: a.packets + c.available,
    kg: a.kg + (Number(s.availableWeightKg) || 0),
    dispatched: a.dispatched + c.dispatched,
    dispatchedKg: a.dispatchedKg + (Number(s.dispatchedWeightKg) || 0),
    value: a.value + c.available * (Number(s.costPerPacket) || 0),
    low: a.low + (st.key === 'low' ? 1 : 0),
    in: a.in + (st.key !== 'out' ? 1 : 0),
    out: a.out + (st.key === 'out' ? 1 : 0),
  }), { packets: 0, kg: 0, dispatched: 0, dispatchedKg: 0, value: 0, low: 0, in: 0, out: 0 }), [rows]);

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
      <PageHeader title="Stock" subtitle="Packed packets ready to send" />
      <StockSwitch />

      <div className="kpi-grid">
        <div className="kpi-card" style={{ '--kpi-color': 'var(--color-success)' }}>
          <span className="kpi-icon"><PackageCheck size={18} /></span>
          <p className="kpi-label">Packets Available</p>
          <p className="kpi-value">{fmtNum(stats.packets)}</p>
          <p className="kpi-meta">{fmtNum(stats.kg)} KG ready to dispatch</p>
        </div>
        <div className="kpi-card" style={{ '--kpi-color': '#2a78d6' }}>
          <span className="kpi-icon"><Truck size={18} /></span>
          <p className="kpi-label">Dispatched / Sold</p>
          <p className="kpi-value">{fmtNum(stats.dispatched)}</p>
          <p className="kpi-meta">{fmtNum(stats.dispatchedKg)} KG sent out</p>
        </div>
        <div className="kpi-card" style={{ '--kpi-color': 'var(--color-primary)' }}>
          <span className="kpi-icon"><IndianRupee size={18} /></span>
          <p className="kpi-label">Stock Value</p>
          <p className="kpi-value">₹{fmtNum(Math.round(stats.value))}</p>
          <p className="kpi-meta">available packets × cost</p>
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
              <th>Packets</th>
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
                      <span className="rs-product-name">{s.productType} <span className="rs-size">{s.packetSizeGrams}g</span></span>
                      <span className="cell-sub" style={{ fontWeight: 400 }}>{s.stockBatchId || 'N/A'} · packed {fmtDate(s.productionDate)}</span>
                    </div>
                  </div>
                </td>
                <td data-label="Packets" className="cell-full">
                  <div className="rs-stock">
                    <div className="rs-stock-top">
                      <span><strong>{fmtNum(c.available)}</strong> available</span>
                      <span className="text-muted">of {fmtNum(c.total)}</span>
                    </div>
                    <span className="rs-meter"><span className={st.key} style={{ width: `${c.pct}%` }} /></span>
                    <span className="cell-sub">{fmtNum(c.dispatched)} dispatched</span>
                  </div>
                </td>
                <td data-label="Weight">
                  <span className="fw-600">{fmtNum(s.availableWeightKg)} KG</span>
                  <span className="cell-sub">of {fmtNum(s.totalWeightKg)} KG</span>
                </td>
                <td data-label="Cost">
                  <span className="fw-600">₹{(Number(s.costPerPacket) || 0).toFixed(2)}</span>
                  <span className="cell-sub">per packet · ₹{fmtNum(Math.round(c.available * (Number(s.costPerPacket) || 0)))} value</span>
                  {costing[s._id] && (
                    <span className="cell-sub">raw ₹{money(costing[s._id].costing.rawCost)} + pack/transport ₹{money(extrasOf(costing[s._id].costing))}</span>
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
                        {isSuperAdmin() && (
                        <button className="icon-btn edit" onClick={() => handleEditClick(s)} title="Edit"><Edit size={16} /></button>
                        )}
                        {isSuperAdmin() && (
                        <button className="icon-btn delete" onClick={() => handleDelete(s._id)} title="Delete"><Trash2 size={16} /></button>
                        )}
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
              <div><p className="detail-label">Packed</p><p className="rs-big">{fmtNum(ic.total)} <span>pkts</span></p><span className="cell-sub">{fmtNum(infoStock.totalWeightKg)} KG</span></div>
              <div><p className="detail-label">Dispatched</p><p className="rs-big">{fmtNum(ic.dispatched)} <span>pkts</span></p><span className="cell-sub">{fmtNum(infoStock.dispatchedWeightKg)} KG</span></div>
              <div><p className="detail-label">Available</p><p className="rs-big text-success">{fmtNum(ic.available)} <span>pkts</span></p><span className="cell-sub">{fmtNum(infoStock.availableWeightKg)} KG</span></div>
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
              <div><p className="detail-label">Cost per Packet</p><p className="detail-value">₹{(Number(infoStock.costPerPacket) || 0).toFixed(2)}</p></div>
              <div><p className="detail-label">Raw Batch</p><p className="detail-value">{infoStock.stockBatchId || 'N/A'}</p></div>
            </div>

            {costing[infoStock._id] && (() => {
              const r = costing[infoStock._id];
              const k = r.costing || {};
              return (
                <>
                  <h3 className="detail-section-title">Costing per Theli</h3>
                  <div className="detail-grid cols-3">
                    <div><p className="detail-label">Purchase Rate</p><p className="detail-value">₹{fmtNum(k.purchaseRate)} / KG</p><span className="cell-sub">{fmtNum(k.packetsPerKg)} theli / KG</span></div>
                    <div><p className="detail-label">Raw Cost</p><p className="detail-value">₹{money(k.rawCost)}</p></div>
                    <div><p className="detail-label">Packaging + Transport</p><p className="detail-value">₹{money(extrasOf(k))}</p><span className="cell-sub">₹{money(k.packagingCost)} + ₹{money(k.transportCost)}</span></div>
                    {Number(k.otherCost) > 0 && <div><p className="detail-label">Other Cost</p><p className="detail-value">₹{money(k.otherCost)}</p></div>}
                    {k.spreadWastage && <div><p className="detail-label">Wastage Share</p><p className="detail-value">₹{money(k.wastageCost)}</p></div>}
                    <div><p className="detail-label">Total Cost</p><p className="detail-value fw-600">₹{money(r.costPerPacket)}</p></div>
                    <div><p className="detail-label">Selling Rate</p><p className="detail-value">{r.sellingRate > 0 ? `₹${money(r.sellingRate)}` : 'Not set'}</p></div>
                    <div><p className="detail-label">Profit</p><p className={`detail-value fw-600 ${r.profitPerPacket >= 0 ? 'text-success' : 'text-danger'}`}>{r.sellingRate > 0 ? `₹${money(r.profitPerPacket)}` : '—'}</p></div>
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
                    <th className="text-right">Packets</th>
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
                      <td data-label="Packets" className="text-right fw-600">{fmtNum(d.packetsToDispatch)}</td>
                      <td data-label="Weight" className="text-right">{fmtNum(d.weightToDispatchKg)} KG</td>
                    </tr>
                  ))}
                  {dispatchHistory.length === 0 && (
                    <tr><td colSpan="4" className="cell-empty">{historyLoading ? 'Loading...' : 'Not dispatched yet — all packets are still in the godown.'}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            {dispatchHistory.length > 0 && (
              <div className="rs-total">
                <span>{dispatchHistory.length} dispatch{dispatchHistory.length !== 1 ? 'es' : ''}</span>
                <span>Packets <strong>{fmtNum(historyTotals.packets)}</strong></span>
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
                <label className="form-label">Available Packets<span className="req">*</span></label>
                <div className="input-affix" style={eOver ? { borderColor: 'var(--color-danger)' } : undefined}>
                  <input type="number" min="0" value={editPackets} onChange={e => handleEditPackets(e.target.value)} required />
                  <span className="affix">pkts</span>
                </div>
                <p className={`form-hint ${eOver ? 'text-danger' : ''}`}>{eOver ? `Only ${fmtNum(ec.total)} packets were packed.` : `${fmtNum(ec.total)} packets were packed`}</p>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Available Weight<span className="req">*</span></label>
                <div className="input-affix">
                  <input type="number" step="0.001" min="0" value={editWeight} onChange={e => setEditWeight(e.target.value)} required />
                  <span className="affix">KG</span>
                </div>
                <p className="form-hint">Auto-filled from packets × {editStock.packetSizeGrams}g</p>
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
