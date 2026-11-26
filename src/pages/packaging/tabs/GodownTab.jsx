import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { 
  Trash2, Edit, History, Warehouse, Settings2, Disc3, Flame, Package, Check, CheckCircle2,
  ChevronDown, ChevronUp
} from 'lucide-react';
import Modal from '../../../components/common/Modal';
import PageHeader from '../../../components/common/PageHeader';
import StockSwitch from './StockSwitch';
import './GodownTab.css';
import Pagination from '../../../components/common/Pagination';
import usePagination from '../../../hooks/usePagination';
import { isSuperAdmin } from '../../../utils/sessionGuard';

const fmtNum = (n) => {
  const v = Number(n) || 0;
  return Number.isInteger(v) ? v.toLocaleString('en-IN') : v.toLocaleString('en-IN', { maximumFractionDigits: 2 });
};

// Raw material in the packaging godown is split into: free (ready for a machine),
// reserved (loaded on a running machine) and already consumed.
const breakdown = (s) => {
  const inGodown = Number(s.packagingGodownQuantity) || 0;
  const reserved = Math.min(inGodown, Number(s.packagingGodownReservedQuantity) || 0);
  const used = Number(s.packagingGodownConsumedQuantity) || 0;
  const rolls = Number(s.packagingRollQuantity) || 0;
  const rollsUsed = Number(s.packagingRollConsumedQuantity) || 0;
  return {
    free: Math.max(0, inGodown - reserved),
    reserved,
    used,
    inGodown,
    original: inGodown + used,
    rolls,
    rollsUsed,
    rollsOriginal: rolls + rollsUsed,
  };
};

const statusOf = (b) => {
  if (b.inGodown <= 0) return { label: 'Finished', cls: 'badge-neutral' };
  if (b.free <= 0) return { label: 'On Machine', cls: 'badge-warning' };
  if (b.rolls <= 0) return { label: 'No Rolls', cls: 'badge-danger' };
  return { label: 'Ready', cls: 'badge-success' };
};

const SplitBar = ({ parts, total, height }) => (
  <div className="gd-bar" style={height ? { height } : undefined}>
    {total <= 0 && <span className="gd-bar-empty" />}
    {parts.filter(p => p.value > 0).map(p => (
      <span
        key={p.key}
        className={`gd-seg ${p.key}`}
        style={{ flexGrow: p.value }}
        data-tip={`${p.label}: ${fmtNum(p.value)} ${p.unit} (${Math.round((p.value / total) * 100)}%)`}
      />
    ))}
  </div>
);

// Group stock items by product name
const groupStockByProduct = (stockList = []) => {
  const map = new Map();
  for (const s of stockList) {
    const name = (s.productName || 'Unnamed Product').trim();
    const key = name.toLowerCase();
    if (!map.has(key)) {
      map.set(key, {
        productName: name,
        batches: [],
      });
    }
    map.get(key).batches.push(s);
  }

  return Array.from(map.values()).map(group => {
    const batchBreakdowns = group.batches.map(s => ({ s, b: breakdown(s) }));
    const totals = batchBreakdowns.reduce((acc, { b }) => ({
      free: acc.free + b.free,
      reserved: acc.reserved + b.reserved,
      used: acc.used + b.used,
      inGodown: acc.inGodown + b.inGodown,
      original: acc.original + b.original,
      rolls: acc.rolls + b.rolls,
      rollsUsed: acc.rollsUsed + b.rollsUsed,
      rollsOriginal: acc.rollsOriginal + b.rollsOriginal,
    }), { free: 0, reserved: 0, used: 0, inGodown: 0, original: 0, rolls: 0, rollsUsed: 0, rollsOriginal: 0 });

    const batchIds = group.batches.map(b => b.batchId).filter(Boolean);

    return {
      productName: group.productName,
      batches: group.batches,
      batchBreakdowns,
      batchIds,
      b: totals,
    };
  });
};

const GodownTab = () => {
  // Only the admin corrects or deletes stock; packaging staff just view it
  const canEdit = JSON.parse(localStorage.getItem('user') || '{}').role !== 'packaging';
  const [lists, setLists] = useState({ current: [], history: [] });
  const [viewMode, setMode] = useState('current');
  const [expandedProducts, setExpandedProducts] = useState({});
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [selectedStock, setSelectedStock] = useState(null);
  const [historyRuns, setHistoryRuns] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editData, setEditData] = useState({ packagingGodownQuantity: '', packagingRollQuantity: '' });
  const [editRawUnit, setEditRawUnit] = useState('KG');

  const toggleExpand = (productName) => {
    setExpandedProducts(prev => ({
      ...prev,
      [productName]: !prev[productName]
    }));
  };

  const handleEditClick = (s) => {
    setSelectedStock(s);
    setEditData({
      packagingGodownQuantity: s.packagingGodownQuantity,
      packagingRollQuantity: s.packagingRollQuantity
    });
    setEditRawUnit('KG');
    setShowEditModal(true);
  };

  const handleEditRawUnitChange = (unit) => {
    if (unit === editRawUnit) return;
    setEditRawUnit(unit);
    if (editData.packagingGodownQuantity !== '') {
      const num = Number(editData.packagingGodownQuantity);
      if (!isNaN(num)) {
        const converted = unit === 'GM' ? Number((num * 1000).toFixed(4)) : Number((num / 1000).toFixed(4));
        setEditData(prev => ({ ...prev, packagingGodownQuantity: String(converted) }));
      }
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    const reserved = Number(selectedStock?.packagingGodownReservedQuantity) || 0;
    const rawKg = editRawUnit === 'GM' ? Number(editData.packagingGodownQuantity) / 1000 : Number(editData.packagingGodownQuantity);
    if (rawKg < reserved) {
      alert(`${reserved} KG of this batch is loaded on a machine. Raw material cannot be less than that.`);
      return;
    }
    try {
      await axios.put(`${import.meta.env.VITE_API_URL}/stocks/${selectedStock._id}`, {
        packagingGodownQuantity: rawKg,
        packagingRollQuantity: Number(editData.packagingRollQuantity)
      });
      setShowEditModal(false);
      fetchStock();
    } catch (err) {
      alert('Error updating stock');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this stock completely?')) return;
    try {
      await axios.delete(`${import.meta.env.VITE_API_URL}/stocks/${id}`);
      fetchStock();
    } catch (err) {
      alert('Error deleting stock');
    }
  };

  const fetchHistory = async (stockId) => {
    setHistoryLoading(true);
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/machine/history/stock/${stockId}`);
      setHistoryRuns(res.data);
    } catch (err) {
      console.error(err);
    }
    setHistoryLoading(false);
  };

  const fetchProductHistory = async (productName) => {
    setHistoryLoading(true);
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/machine/history/product/${encodeURIComponent(productName)}`);
      setHistoryRuns(res.data);
    } catch (err) {
      console.error(err);
    }
    setHistoryLoading(false);
  };

  const handleOpenHistory = (stk) => {
    setSelectedStock(stk);
    setShowHistoryModal(true);
    setHistoryRuns([]); // clear prev
    fetchHistory(stk._id);
  };

  const handleOpenProductHistory = (productGroup) => {
    setSelectedStock({
      isProduct: true,
      productName: productGroup.productName,
      batchId: productGroup.batchIds.join(', '),
      batches: productGroup.batches,
      b: productGroup.b,
    });
    setShowHistoryModal(true);
    setHistoryRuns([]);
    fetchProductHistory(productGroup.productName);
  };

  // Both lists are loaded so the summary cards always describe the whole godown
  const fetchStock = async () => {
    try {
      const [cur, hist] = await Promise.all([
        axios.get(`${import.meta.env.VITE_API_URL}/packaging/godown`),
        axios.get(`${import.meta.env.VITE_API_URL}/packaging/godown/history`),
      ]);
      setLists({ current: cur.data || [], history: hist.data || [] });
    } catch (err) {
      console.error('Error fetching godown stock:', err);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchStock();
  }, []);

  const stock = viewMode === 'current' ? lists.current : lists.history;

  // Grouped products
  const currentProducts = useMemo(() => groupStockByProduct(lists.current), [lists.current]);
  const historyProducts = useMemo(() => groupStockByProduct(lists.history), [lists.history]);
  const productGroups = viewMode === 'current' ? currentProducts : historyProducts;

  const filteredProducts = useMemo(() => {
    const term = searchTerm.toLowerCase();
    if (!term) return productGroups;
    return productGroups.filter(g =>
      g.productName.toLowerCase().includes(term) ||
      g.batchIds.some(id => (id || '').toLowerCase().includes(term))
    );
  }, [productGroups, searchTerm]);

  const itemsToDisplay = filteredProducts;

  const totals = useMemo(() => [...lists.current, ...lists.history].map(breakdown).reduce((a, b) => ({
    free: a.free + b.free,
    reserved: a.reserved + b.reserved,
    used: a.used + b.used,
    rolls: a.rolls + b.rolls,
    rollsUsed: a.rollsUsed + b.rollsUsed,
    onMachineBatches: a.onMachineBatches + (b.reserved > 0 ? 1 : 0),
  }), { free: 0, reserved: 0, used: 0, rolls: 0, rollsUsed: 0, onMachineBatches: 0 }), [lists]);

  const isCurrent = viewMode === 'current';
  const columnCount = 5;

  // History modal numbers
  const hb = selectedStock ? (selectedStock.isProduct ? selectedStock.b : breakdown(selectedStock)) : null;
  const historyTotals = historyRuns.reduce((a, r) => ({
    raw: a.raw + (Number(r.actualRawConsumed) || 0),
    rolls: a.rolls + (Number(r.actualRollsConsumed) || 0),
    ready: a.ready + (Number(r.readyWeightKg) || 0),
  }), { raw: 0, rolls: 0, ready: 0 });

  // Edit modal numbers
  const eRaw = editData.packagingGodownQuantity !== '' ? (editRawUnit === 'GM' ? Number(editData.packagingGodownQuantity) / 1000 : Number(editData.packagingGodownQuantity)) : 0;
  const eReserved = Number(selectedStock?.packagingGodownReservedQuantity) || 0;
  const eInvalid = showEditModal && eRaw < eReserved;

  // Pagination (10 rows per page; back to page 1 when filters change)
  const rowPager = usePagination(itemsToDisplay, 10, `${searchTerm}|${viewMode}`);

  return (
    <main className="page">
      <PageHeader title="Stock" subtitle="Raw material and rolls you have" />
      <StockSwitch />

      <div className="kpi-grid">
        <div className="kpi-card" style={{ '--kpi-color': 'var(--color-success)' }}>
          <span className="kpi-icon"><Warehouse size={18} /></span>
          <p className="kpi-label">Free Raw Material</p>
          <p className="kpi-value">{fmtNum(totals.free)} <span>KG</span></p>
          <p className="kpi-meta">ready to load on a machine</p>
        </div>
        <div className="kpi-card" style={{ '--kpi-color': '#eda100' }}>
          <span className="kpi-icon"><Settings2 size={18} /></span>
          <p className="kpi-label">On Machine</p>
          <p className="kpi-value">{fmtNum(totals.reserved)} <span>KG</span></p>
          <p className="kpi-meta">{totals.onMachineBatches} batch{totals.onMachineBatches !== 1 ? 'es' : ''} running</p>
        </div>
        <div className="kpi-card" style={{ '--kpi-color': '#2a78d6' }}>
          <span className="kpi-icon"><Disc3 size={18} /></span>
          <p className="kpi-label">Packaging Rolls</p>
          <p className="kpi-value">{fmtNum(totals.rolls)}</p>
          <p className="kpi-meta">rolls in godown</p>
        </div>
        <div className="kpi-card" style={{ '--kpi-color': 'var(--color-border-strong)' }}>
          <span className="kpi-icon"><Flame size={18} /></span>
          <p className="kpi-label">Used So Far</p>
          <p className="kpi-value">{fmtNum(totals.used)} <span>KG</span></p>
          <p className="kpi-meta">{fmtNum(totals.rollsUsed)} roll{totals.rollsUsed !== 1 ? 's' : ''} consumed</p>
        </div>
      </div>

      <div className="filter-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div className="filter-grow" style={{ minWidth: 240, width: '100%' }}>
          <input
            type="text"
            className="search-input"
            placeholder="Search product or batch ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="gd-toolbar">
        <div className="tabs" style={{ marginBottom: 0, borderBottom: 'none' }}>
          <button type="button" className={`tab ${isCurrent ? 'active' : ''}`} onClick={() => setMode('current')}>
            Current Stock{' '}
            <span className="tab-count">{currentProducts.length}</span>
          </button>
          <button type="button" className={`tab ${!isCurrent ? 'active' : ''}`} onClick={() => setMode('history')}>
            Finished Stock{' '}
            <span className="tab-count">{historyProducts.length}</span>
          </button>
        </div>
        {isCurrent && (
          <div className="gd-legend">
            <span><span className="gd-dot free" />Free</span>
            <span><span className="gd-dot reserved" />On machine</span>
            <span><span className="gd-dot used" />Used</span>
          </div>
        )}
      </div>

      <div className="table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>{isCurrent ? 'Raw Material' : 'Raw Material Used'}</th>
              <th>Packaging Rolls</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={columnCount} className="cell-empty">Loading...</td></tr>
            ) : itemsToDisplay.length === 0 ? (
              <tr>
                <td colSpan={columnCount} className="cell-empty">
                  {stock.length > 0
                    ? 'No items match your search.'
                    : isCurrent
                      ? 'Godown is empty. Stock appears here after you receive a packaging request.'
                      : 'No finished stock yet. Items move here once all raw material is used on machines.'}
                </td>
              </tr>
            ) : (
              rowPager.pageItems.map((g) => {
                const st = statusOf(g.b);
                const isExpanded = !!expandedProducts[g.productName];
                return (
                  <React.Fragment key={g.productName}>
                    <tr className={`gd-product-row ${isExpanded ? 'expanded' : ''}`}>
                      <td data-label="Product" className="cell-primary gd-batch-cell">
                        <div className="gd-batch">
                          <span className="gd-batch-icon"><Package size={16} /></span>
                          <div>
                            <span className="gd-batch-name">{g.productName}</span>
                            <span className="cell-sub" style={{ fontWeight: 400 }}>
                              {g.batches.length > 1
                                ? `${g.batches.length} Batches (${g.batchIds.join(', ')})`
                                : `Batch: ${g.batchIds[0] || '-'}`}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td data-label={isCurrent ? 'Raw Material' : 'Raw Material Used'} className="cell-full">
                        {g.b.inGodown > 0 ? (
                          <div className="gd-cell">
                            <div className="gd-cell-top">
                              <span><strong>{fmtNum(g.b.free)} KG</strong> free</span>
                              <span className="text-muted">of {fmtNum(g.b.original)} KG</span>
                            </div>
                            <SplitBar
                              total={g.b.original}
                              parts={[
                                { key: 'free', label: 'Free', value: g.b.free, unit: 'KG' },
                                { key: 'reserved', label: 'On machine', value: g.b.reserved, unit: 'KG' },
                                { key: 'used', label: 'Used', value: g.b.used, unit: 'KG' },
                              ]}
                            />
                            <span className="cell-sub">
                              {g.b.reserved > 0 && <>{fmtNum(g.b.reserved)} on machine · </>}{fmtNum(g.b.used)} used
                            </span>
                          </div>
                        ) : (
                          <div className="gd-done">
                            <CheckCircle2 size={18} />
                            <div>
                              <span className="fw-600">All {fmtNum(g.b.used)} KG used</span>
                              <span className="cell-sub">nothing left in godown</span>
                            </div>
                          </div>
                        )}
                      </td>
                      <td data-label="Packaging Rolls">
                        <span className={`gd-rolls ${g.b.rolls > 0 ? '' : 'none'}`}>
                          <Disc3 size={15} />
                          <strong>{fmtNum(g.b.rolls)}</strong> {g.b.rolls === 1 ? 'roll' : 'rolls'} left
                        </span>
                        <span className="cell-sub">
                          {fmtNum(g.b.rollsUsed)} used of {fmtNum(g.b.rollsOriginal)}
                          {!isCurrent && g.b.rolls > 0 && <span className="text-success"> · still in godown</span>}
                        </span>
                      </td>
                      <td data-label="Status" className="cell-status">
                        <span className={`badge ${st.cls}`}>{st.label}</span>
                      </td>
                      <td data-label="Actions" className="cell-actions">
                        <div className="action-group">
                          <button className="icon-btn view" title="Product Usage History" onClick={() => handleOpenProductHistory(g)}>
                            <History size={16} />
                          </button>
                          <button
                            className="icon-btn"
                            title={isExpanded ? 'Hide Batches' : 'View Batches'}
                            onClick={() => toggleExpand(g.productName)}
                            style={{
                              background: isExpanded ? 'var(--color-primary-light, #fee2e2)' : undefined,
                              color: isExpanded ? 'var(--color-primary, #e11d48)' : undefined
                            }}
                          >
                            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                          </button>
                        </div>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="gd-breakdown-row">
                        <td colSpan={columnCount}>
                          <div className="gd-breakdown-card" style={{ margin: '8px 16px', background: '#fff', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '14px 16px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                Batches of {g.productName} ({g.batches.length})
                              </span>
                            </div>
                            <div style={{ overflowX: 'auto' }}>
                              <table className="data-table" style={{ margin: 0, width: '100%', fontSize: 13 }}>
                                <thead>
                                  <tr style={{ background: 'var(--color-surface-muted, #f8fafc)' }}>
                                    <th style={{ padding: '8px 12px' }}>Batch ID</th>
                                    <th style={{ padding: '8px 12px' }}>{isCurrent ? 'Godown Qty' : 'Raw Used'}</th>
                                    <th style={{ padding: '8px 12px' }}>Packaging Rolls</th>
                                    <th style={{ padding: '8px 12px' }}>Status</th>
                                    <th style={{ padding: '8px 12px', textAlign: 'right' }}>Actions</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {g.batchBreakdowns.map(({ s, b: bb }) => {
                                    const bSt = statusOf(bb);
                                    return (
                                      <tr key={s._id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                                        <td style={{ padding: '8px 12px' }}>
                                          <span className="fw-600">{s.batchId}</span>
                                          {s.createdAt && (
                                            <span className="cell-sub" style={{ display: 'block', fontSize: 11, color: 'var(--color-text-muted)' }}>
                                              {new Date(s.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                            </span>
                                          )}
                                        </td>
                                        <td style={{ padding: '8px 12px' }}>
                                          {bb.inGodown > 0 ? (
                                            <span><strong>{fmtNum(bb.free)} KG</strong> free of {fmtNum(bb.original)} KG {bb.reserved > 0 && `(${fmtNum(bb.reserved)} on machine)`}</span>
                                          ) : (
                                            <span>All {fmtNum(bb.used)} KG used</span>
                                          )}
                                        </td>
                                        <td style={{ padding: '8px 12px' }}>
                                          <span><strong>{fmtNum(bb.rolls)}</strong> rolls left ({fmtNum(bb.rollsUsed)} used)</span>
                                        </td>
                                        <td style={{ padding: '8px 12px' }}>
                                          <span className={`badge ${bSt.cls}`}>{bSt.label}</span>
                                        </td>
                                        <td style={{ padding: '8px 12px', textAlign: 'right' }}>
                                          <div className="action-group" style={{ justifyContent: 'flex-end' }}>
                                            <button className="icon-btn view" title="Batch History" onClick={() => handleOpenHistory(s)}>
                                              <History size={14} />
                                            </button>
                                            {canEdit && (
                                              <>
                                                <button className="icon-btn edit" title="Edit Batch" onClick={() => handleEditClick(s)}>
                                                  <Edit size={14} />
                                                </button>
                                                <button className="icon-btn delete" title="Delete Batch" onClick={() => handleDelete(s._id)}>
                                                  <Trash2 size={14} />
                                                </button>
                                              </>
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
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <Pagination currentPage={rowPager.page} totalPages={rowPager.totalPages} onPageChange={rowPager.setPage} />

      {/* Usage History */}
      <Modal
        isOpen={showHistoryModal && !!selectedStock}
        title="Usage History"
        subtitle={selectedStock ? (selectedStock.isProduct ? `${selectedStock.productName} · ${selectedStock.batches?.length || selectedStock.batchId.split(',').length} Batches (${selectedStock.batchId})` : `${selectedStock.batchId} · ${selectedStock.productName}`) : ''}
        onClose={() => setShowHistoryModal(false)}
        size="lg"
        footer={<button type="button" className="btn-secondary" onClick={() => setShowHistoryModal(false)}>Close</button>}
      >
        {hb && (
          <>
            <div className="gd-summary">
              <div className="gd-summary-item">
                <p className="detail-label">Received</p>
                <p className="gd-summary-value">{fmtNum(hb.original)} <span>KG</span></p>
                <p className="cell-sub">{fmtNum(hb.rollsOriginal)} rolls</p>
              </div>
              <div className="gd-summary-item">
                <p className="detail-label">Used</p>
                <p className="gd-summary-value">{fmtNum(hb.used)} <span>KG</span></p>
                <p className="cell-sub">{fmtNum(hb.rollsUsed)} rolls</p>
              </div>
              <div className="gd-summary-item">
                <p className="detail-label">Left in Godown</p>
                <p className="gd-summary-value text-success">{fmtNum(hb.inGodown)} <span>KG</span></p>
                <p className="cell-sub">{fmtNum(hb.rolls)} rolls</p>
              </div>
            </div>
            <SplitBar
              height={10}
              total={hb.original}
              parts={[
                { key: 'free', label: 'Free', value: hb.free, unit: 'KG' },
                { key: 'reserved', label: 'On machine', value: hb.reserved, unit: 'KG' },
                { key: 'used', label: 'Used', value: hb.used, unit: 'KG' },
              ]}
            />

            <h3 className="detail-section-title" style={{ marginTop: 20 }}>Machine Runs</h3>
            <div className="table-card">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Run</th>
                    <th>Operator</th>
                    <th className="text-right">Raw Used</th>
                    <th className="text-right">Rolls Used</th>
                    <th>Ready Product</th>
                  </tr>
                </thead>
                <tbody>
                  {historyRuns.map(run => (
                    <tr key={run._id}>
                      <td data-label="Run" className="cell-primary">
                        {run.runId}
                        <span className="cell-sub" style={{ fontWeight: 400 }}>{new Date(run.endTime || run.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                      </td>
                      <td data-label="Operator">{run.operatorName || '-'}</td>
                      <td data-label="Raw Used" className="text-right fw-600">{fmtNum(run.actualRawConsumed)} KG</td>
                      <td data-label="Rolls Used" className="text-right">{fmtNum(run.actualRollsConsumed)}</td>
                      <td data-label="Ready Product" className="cell-full">
                        <span className="fw-600">{run.readyProductType || '-'}</span>
                        <span className="cell-sub">{fmtNum(run.readyWeightKg)} KG packed</span>
                      </td>
                    </tr>
                  ))}

                  {historyRuns.length === 0 && (
                    <tr><td colSpan="5" className="cell-empty">{historyLoading ? 'Loading...' : 'No machine runs found yet.'}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            {historyRuns.length > 0 && (
              <div className="gd-history-total">
                <span>{historyRuns.length} run{historyRuns.length !== 1 ? 's' : ''}</span>
                <span>Raw <strong>{fmtNum(historyTotals.raw)} KG</strong></span>
                <span>Rolls <strong>{fmtNum(historyTotals.rolls)}</strong></span>
                <span>Packed <strong>{fmtNum(historyTotals.ready)} KG</strong></span>
              </div>
            )}
          </>
        )}
      </Modal>

      {/* Edit */}
      <Modal
        isOpen={showEditModal && !!selectedStock}
        title="Edit Godown Stock"
        subtitle={selectedStock ? `${selectedStock.batchId} · ${selectedStock.productName}` : ''}
        onClose={() => setShowEditModal(false)}
        size="md"
        onSubmit={handleEditSubmit}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setShowEditModal(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={eInvalid}><Check size={16} /> Save Changes</button>
          </>
        }
      >
        {selectedStock && (
          <>
            <div className="form-grid">
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">
                  Raw Material in Godown<span className="req">*</span>
                  <span className="unit-toggle">
                    {['KG', 'GM'].map(u => (
                      <button key={u} type="button" className={editRawUnit === u ? 'active' : ''} onClick={() => handleEditRawUnitChange(u)}>{u}</button>
                    ))}
                  </span>
                </label>
                <div className="input-affix" style={eInvalid ? { borderColor: 'var(--color-danger)' } : undefined}>
                  <input type="number" step="any" min="0" value={editData.packagingGodownQuantity} onChange={e => setEditData({ ...editData, packagingGodownQuantity: e.target.value })} required />
                  <span className="affix">{editRawUnit}</span>
                </div>
                <p className="form-hint">
                  {editData.packagingGodownQuantity !== '' && editRawUnit === 'GM' ? `= ${fmtNum(eRaw)} KG · ` : ''}
                  Includes any KG loaded on a machine
                </p>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Packaging Rolls<span className="req">*</span></label>
                <div className="input-affix">
                  <input type="number" min="0" value={editData.packagingRollQuantity} onChange={e => setEditData({ ...editData, packagingRollQuantity: e.target.value })} required />
                  <span className="affix">Rolls</span>
                </div>
              </div>
            </div>

            <div className="gd-edit-preview">
              <SplitBar
                height={10}
                total={Math.max(eRaw, eReserved)}
                parts={[
                  { key: 'free', label: 'Free', value: Math.max(0, eRaw - eReserved), unit: 'KG' },
                  { key: 'reserved', label: 'On machine', value: Math.min(eRaw, eReserved) || (eInvalid ? eReserved : 0), unit: 'KG' },
                ]}
              />
              <div className="gd-legend" style={{ marginTop: 8, justifyContent: 'space-between' }}>
                <span><span className="gd-dot free" />Free <strong>{fmtNum(Math.max(0, eRaw - eReserved))} KG</strong></span>
                <span><span className="gd-dot reserved" />On machine <strong>{fmtNum(eReserved)} KG</strong></span>
              </div>
              {eInvalid && (
                <div className="alert alert-error" style={{ margin: '12px 0 0' }}>
                  {fmtNum(eReserved)} KG of this batch is loaded on a machine, so raw material cannot be less than that.
                </div>
              )}
            </div>
          </>
        )}
      </Modal>
    </main>
  );
};
export default GodownTab;
