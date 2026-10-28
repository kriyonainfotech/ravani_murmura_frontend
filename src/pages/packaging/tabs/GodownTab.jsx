import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { Trash2, Edit, History, Warehouse, Settings2, Disc3, Flame, Package, Check, CheckCircle2 } from 'lucide-react';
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

const GodownTab = () => {
  // Only the admin corrects or deletes stock; packaging staff just view it
  const canEdit = JSON.parse(localStorage.getItem('user') || '{}').role !== 'packaging';
  const [lists, setLists] = useState({ current: [], history: [] });
  const [viewMode, setMode] = useState('current');
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [selectedStock, setSelectedStock] = useState(null);
  const [historyRuns, setHistoryRuns] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editData, setEditData] = useState({ packagingGodownQuantity: '', packagingRollQuantity: '' });

  const handleEditClick = (s) => {
    setSelectedStock(s);
    setEditData({
      packagingGodownQuantity: s.packagingGodownQuantity,
      packagingRollQuantity: s.packagingRollQuantity
    });
    setShowEditModal(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    const reserved = Number(selectedStock?.packagingGodownReservedQuantity) || 0;
    if (Number(editData.packagingGodownQuantity) < reserved) {
      alert(`${reserved} KG of this batch is loaded on a machine. Raw material cannot be less than that.`);
      return;
    }
    try {
      await axios.put(`${import.meta.env.VITE_API_URL}/stocks/${selectedStock._id}`, {
        packagingGodownQuantity: Number(editData.packagingGodownQuantity),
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

  const handleOpenHistory = (stk) => {
    setSelectedStock(stk);
    setShowHistoryModal(true);
    setHistoryRuns([]); // clear prev
    fetchHistory(stk._id);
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

  const rows = useMemo(() => stock
    .filter(s => {
      const term = searchTerm.toLowerCase();
      return !term || (s.productName || '').toLowerCase().includes(term) || (s.batchId || '').toLowerCase().includes(term);
    })
    .map(s => ({ s, b: breakdown(s) })), [stock, searchTerm]);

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
  const hb = selectedStock ? breakdown(selectedStock) : null;
  const historyTotals = historyRuns.reduce((a, r) => ({
    raw: a.raw + (Number(r.actualRawConsumed) || 0),
    rolls: a.rolls + (Number(r.actualRollsConsumed) || 0),
    ready: a.ready + (Number(r.readyWeightKg) || 0),
  }), { raw: 0, rolls: 0, ready: 0 });

  // Edit modal numbers
  const eRaw = Number(editData.packagingGodownQuantity) || 0;
  const eReserved = Number(selectedStock?.packagingGodownReservedQuantity) || 0;
  const eInvalid = showEditModal && eRaw < eReserved;

  // Pagination (10 rows per page; back to page 1 when filters change)
  const rowPager = usePagination(rows, 10, `${searchTerm}|${viewMode}`);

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

      <div className="filter-bar">
        <div className="filter-grow">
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
            Current Stock <span className="tab-count">{lists.current.length}</span>
          </button>
          <button type="button" className={`tab ${!isCurrent ? 'active' : ''}`} onClick={() => setMode('history')}>
            Finished Batches <span className="tab-count">{lists.history.length}</span>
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
              <th>Batch</th>
              <th>{isCurrent ? 'Raw Material' : 'Raw Material Used'}</th>
              <th>Packaging Rolls</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={columnCount} className="cell-empty">Loading...</td></tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={columnCount} className="cell-empty">
                  {stock.length > 0
                    ? 'No batches match your search.'
                    : isCurrent
                      ? 'Godown is empty. Stock appears here after you receive a packaging request.'
                      : 'No finished batches yet. A batch moves here once all its raw material is used on machines.'}
                </td>
              </tr>
            ) : rowPager.pageItems.map(({ s, b }) => {
              const st = statusOf(b);
              return (
                <tr key={s._id}>
                  <td data-label="Batch" className="cell-primary gd-batch-cell">
                    <div className="gd-batch">
                      <span className="gd-batch-icon"><Package size={16} /></span>
                      <div>
                        <span className="gd-batch-name">{s.productName}</span>
                        <span className="cell-sub" style={{ fontWeight: 400 }}>{s.batchId}</span>
                      </div>
                    </div>
                  </td>
                  <td data-label={isCurrent ? 'Raw Material' : 'Raw Material Used'} className="cell-full">
                    {b.inGodown > 0 ? (
                      <div className="gd-cell">
                        <div className="gd-cell-top">
                          <span><strong>{fmtNum(b.free)} KG</strong> free</span>
                          <span className="text-muted">of {fmtNum(b.original)} KG</span>
                        </div>
                        <SplitBar
                          total={b.original}
                          parts={[
                            { key: 'free', label: 'Free', value: b.free, unit: 'KG' },
                            { key: 'reserved', label: 'On machine', value: b.reserved, unit: 'KG' },
                            { key: 'used', label: 'Used', value: b.used, unit: 'KG' },
                          ]}
                        />
                        <span className="cell-sub">
                          {b.reserved > 0 && <>{fmtNum(b.reserved)} on machine · </>}{fmtNum(b.used)} used
                        </span>
                      </div>
                    ) : (
                      <div className="gd-done">
                        <CheckCircle2 size={18} />
                        <div>
                          <span className="fw-600">All {fmtNum(b.used)} KG used</span>
                          <span className="cell-sub">nothing left in godown</span>
                        </div>
                      </div>
                    )}
                  </td>
                  <td data-label="Packaging Rolls">
                    <span className={`gd-rolls ${b.rolls > 0 ? '' : 'none'}`}>
                      <Disc3 size={15} />
                      <strong>{fmtNum(b.rolls)}</strong> {b.rolls === 1 ? 'roll' : 'rolls'} left
                    </span>
                    <span className="cell-sub">
                      {fmtNum(b.rollsUsed)} used of {fmtNum(b.rollsOriginal)}
                      {!isCurrent && b.rolls > 0 && <span className="text-success"> · still in godown</span>}
                    </span>
                  </td>
                  <td data-label="Status" className="cell-status">
                    <span className={`badge ${st.cls}`}>{st.label}</span>
                  </td>
                  <td data-label="Actions" className="cell-actions">
                    <div className="action-group">
                      <button className="icon-btn view" title="Usage History" onClick={() => handleOpenHistory(s)}>
                        <History size={16} />
                      </button>
                      {canEdit && (
                        <>
                          {isSuperAdmin() && (
                          <button className="icon-btn edit" title="Edit" onClick={() => handleEditClick(s)}>
                            <Edit size={16} />
                          </button>
                          )}
                          {isSuperAdmin() && (
                          <button className="icon-btn delete" title="Delete" onClick={() => handleDelete(s._id)}>
                            <Trash2 size={16} />
                          </button>
                          )}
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
      <Pagination currentPage={rowPager.page} totalPages={rowPager.totalPages} onPageChange={rowPager.setPage} />

      {/* Usage History */}
      <Modal
        isOpen={showHistoryModal && !!selectedStock}
        title="Usage History"
        subtitle={selectedStock ? `${selectedStock.batchId} · ${selectedStock.productName}` : ''}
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
                    <tr><td colSpan="5" className="cell-empty">{historyLoading ? 'Loading...' : 'This batch has not been used on a machine yet.'}</td></tr>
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
                <label className="form-label">Raw Material in Godown<span className="req">*</span></label>
                <div className="input-affix" style={eInvalid ? { borderColor: 'var(--color-danger)' } : undefined}>
                  <input type="number" step="any" min="0" value={editData.packagingGodownQuantity} onChange={e => setEditData({ ...editData, packagingGodownQuantity: e.target.value })} required />
                  <span className="affix">KG</span>
                </div>
                <p className="form-hint">Includes any KG loaded on a machine</p>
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
