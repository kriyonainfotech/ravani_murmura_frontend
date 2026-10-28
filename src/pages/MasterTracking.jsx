import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { Truck, Package, Box, Settings2, CheckCircle, Navigation, Edit2, Trash2, Save, ChevronRight, History, AlertTriangle } from 'lucide-react';
import { isSuperAdmin } from '../utils/sessionGuard';
import CustomDropdown from '../components/common/CustomDropdown';
import Modal from '../components/common/Modal';
import PageHeader from '../components/common/PageHeader';
import CustomDatePicker from '../components/common/CustomDatePicker';
import './MasterTracking.css';
import Pagination from '../components/common/Pagination';
import usePagination from '../hooks/usePagination';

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


// Pipeline stages in process order. Colours are a CVD-validated categorical palette, in fixed order.
const STAGES = [
  { key: 'mainGodown', label: 'Main Godown', short: 'Godown', color: '#2a78d6', icon: Package, hint: 'Raw material received and stored in the main godown' },
  { key: 'inTransit', label: 'In Transit', short: 'Transit', color: '#eb6834', icon: Truck, hint: 'Sent from main godown, on the way to packaging' },
  { key: 'packagingGodown', label: 'Pkg Godown', short: 'Pkg Godown', color: '#1baf7a', icon: Box, hint: 'Packaging Godown: received at the packaging unit, waiting for machine' },
  { key: 'inMachine', label: 'In Machine', short: 'Machine', color: '#eda100', icon: Settings2, hint: 'Currently loaded on a packaging machine' },
  { key: 'readyStock', label: 'Ready Stock', short: 'Ready', color: '#e87ba4', icon: CheckCircle, hint: 'Packed and ready to dispatch' },
  { key: 'dispatched', label: 'Dispatched', short: 'Dispatched', color: '#008300', icon: Navigation, hint: 'Sent to stores or sold' },
];

const fmtKg = (n) => {
  const v = Number(n) || 0;
  return Number.isInteger(v) ? v.toString() : v.toFixed(2);
};

const batchStatus = (b, sum) => {
  if (sum === 0) return { label: 'Empty', cls: 'badge-neutral' };
  if ((b.dispatched || 0) === sum) return { label: 'Completed', cls: 'badge-success' };
  if ((b.mainGodown || 0) === sum) return { label: 'In Godown', cls: 'badge-neutral' };
  return { label: 'In Progress', cls: 'badge-info' };
};

// Batch rule: Input = Ready + Waste + Difference. Closed only when nothing is unexplained.
const BALANCE_BADGE = {
  CLOSED: { label: 'Closed', cls: 'badge-success' },
  OPEN: { label: 'Open', cls: 'badge-info' },
  UNEXPLAINED: { label: 'Unexplained', cls: 'badge-danger' }
};

const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

const MasterTracking = () => {
  const [data, setData] = useState({ summary: {}, batches: [], machines: [], unexplained: 0 });
  const [timeline, setTimeline] = useState(null); // { batchId, events } while the history modal is open
  const [timelineLoading, setTimelineLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editingBatchId, setEditingBatchId] = useState(null);
  const [editForm, setEditForm] = useState({});

  // Filter & Search State
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;
  const [filterType, setFilterType] = useState('none');
  const [singleDate, setSingleDate] = useState(null);
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);
  const [monthDate, setMonthDate] = useState('');
  const [yearDate, setYearDate] = useState(new Date().getFullYear().toString());
  const [stageFilter, setStageFilter] = useState(null);


  useEffect(() => {
    fetchTrackingData();
  }, []);

  const fetchTrackingData = async () => {
    try {
      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000/api'}/tracking/master`, { headers });
      const resData = await response.json();
      if (resData.success) {
        setData(resData);
      }
    } catch (err) {
      console.error('Tracking fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleEditClick = (batch) => {
    setEditingBatchId(batch.batchId);
    setEditForm({
      mainGodown: batch.mainGodown,
      inTransit: batch.inTransit,
      packagingGodown: batch.packagingGodown,
      inMachine: batch.inMachine
    });
  };

  const handleCancelEdit = () => {
    setEditingBatchId(null);
    setEditForm({});
  };

  const handleSaveEdit = async () => {
    if (!editingBatchId) return;
    try {
      const token = localStorage.getItem('token');
      const headers = { 
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      };
      
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000/api'}/tracking/master/${editingBatchId}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(editForm)
      });
      
      const resData = await response.json();
      if (resData.success) {
        setEditingBatchId(null);
        fetchTrackingData();
      } else {
        alert('Failed to update batch');
      }
    } catch (err) {
      console.error('Update error:', err);
      alert('Error updating batch');
    }
  };

  const handleDelete = async (batchId) => {
    if (!window.confirm('Are you sure you want to delete this batch?')) return;
    try {
      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000/api'}/tracking/master/${batchId}`, {
        method: 'DELETE',
        headers
      });
      
      const resData = await response.json();
      if (resData.success) {
        fetchTrackingData();
      } else {
        alert('Failed to delete batch');
      }
    } catch (err) {
      console.error('Delete error:', err);
      alert('Error deleting batch');
    }
  };

  const openTimeline = async (batchId) => {
    setTimeline({ batchId, events: [] });
    setTimelineLoading(true);
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/audit/batch/${encodeURIComponent(batchId)}`);
      setTimeline(res.data);
    } catch (err) {
      setTimeline({ batchId, events: [], error: err.response?.data?.message || 'Could not load history' });
    } finally {
      setTimelineLoading(false);
    }
  };

  const handleInputChange = (field, value) => {
    setEditForm(prev => ({ ...prev, [field]: Number(value) || 0 }));
  };

  const filteredBatches = useMemo(() => {
    return data.batches.filter(b => {
      const searchLower = searchTerm.toLowerCase();
      if (searchTerm && !b.batchId.toLowerCase().includes(searchLower) && !(b.productName || '').toLowerCase().includes(searchLower)) {
         return false;
      }

      if (filterType !== 'none' && b.createdAt) {
        const batchDate = new Date(b.createdAt);
        
        if (filterType === 'single' && singleDate) {
          const sDate = new Date(singleDate);
          if (batchDate.toDateString() !== sDate.toDateString()) return false;
        } 
        else if (filterType === 'range' && startDate && endDate) {
          const sDate = new Date(startDate);
          sDate.setHours(0,0,0,0);
          const eDate = new Date(endDate);
          eDate.setHours(23,59,59,999);
          if (batchDate < sDate || batchDate > eDate) return false;
        }
        else if (filterType === 'month' && monthDate) {
          const [year, month] = monthDate.split('-');
          if (batchDate.getFullYear().toString() !== year || (batchDate.getMonth() + 1).toString().padStart(2, '0') !== month) return false;
        }
        else if (filterType === 'year' && yearDate) {
          if (batchDate.getFullYear().toString() !== yearDate) return false;
        }
      }
      return true;
    });
  }, [data.batches, searchTerm, filterType, singleDate, startDate, endDate, monthDate, yearDate]);

  const filteredSummary = useMemo(() => {
    if (searchTerm === '' && filterType === 'none') return data.summary;
    
    return filteredBatches.reduce((acc, curr) => {
      acc.mainGodown += (curr.mainGodown || 0);
      acc.inTransit += (curr.inTransit || 0);
      acc.packagingGodown += (curr.packagingGodown || 0);
      acc.inMachine += (curr.inMachine || 0);
      acc.readyStock += (curr.readyStock || 0);
      acc.dispatched += (curr.dispatched || 0);
      return acc;
    }, { mainGodown: 0, inTransit: 0, packagingGodown: 0, inMachine: 0, readyStock: 0, dispatched: 0 });
  }, [filteredBatches, data.summary, searchTerm, filterType]);

  const totalTracked = STAGES.reduce((sum, st) => sum + (filteredSummary[st.key] || 0), 0);
  const stageBatchCount = (key) => filteredBatches.filter(b => (b[key] || 0) > 0).length;
  const visibleBatches = stageFilter
    ? filteredBatches.filter(b => (b[stageFilter] || 0) > 0)
    : filteredBatches;

  // Pagination (10 rows per page; back to page 1 when filters change)
  const batchPager = usePagination(visibleBatches, 10, `${searchTerm}|${filterType}|${singleDate}|${startDate}|${endDate}|${monthDate}|${yearDate}|${stageFilter}`);

  return (
    <main className="page">
      <PageHeader title="Live Master Tracking" subtitle="Follow every batch from purchase to dispatch, stage by stage" />

      {loading ? (
        <div className="card empty-state">Loading Tracking Data...</div>
      ) : (
        <>
          {/* Filter Bar */}
          <div className="filter-bar" style={{ alignItems: 'flex-end' }}>
            <div className="filter-grow">
              <label className="form-label">Search</label>
              <input
                type="text"
                className="search-input"
                placeholder="Search Batch ID or Product..."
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

          {/* Stage pipeline: the flow of stock through the plant */}
          <div className="card mt-pipeline-card">
            <div className="mt-pipeline-head">
              <div>
                <h2 className="card-title">Stock Pipeline</h2>
                <p className="page-subtitle" style={{ marginTop: 2 }}>
                  {fmtKg(totalTracked)} KG tracked across {filteredBatches.length} {filteredBatches.length === 1 ? 'batch' : 'batches'} · click a stage to filter batches
                </p>
              </div>
              {stageFilter && (
                <button type="button" className="btn-secondary btn-sm" onClick={() => setStageFilter(null)}>
                  Clear stage filter
                </button>
              )}
            </div>

            <div className="mt-pipeline">
              {STAGES.map((st, idx) => {
                const kg = filteredSummary[st.key] || 0;
                const pct = totalTracked > 0 ? Math.round((kg / totalTracked) * 100) : 0;
                const Icon = st.icon;
                const isActive = stageFilter === st.key;
                return (
                  <React.Fragment key={st.key}>
                    <button
                      type="button"
                      className={`mt-stage ${isActive ? 'active' : ''} ${kg > 0 ? '' : 'empty'}`}
                      style={{ '--stage-color': st.color }}
                      onClick={() => setStageFilter(isActive ? null : st.key)}
                      title={st.hint}
                    >
                      <div className="mt-stage-top">
                        <span className="mt-stage-icon"><Icon size={18} /></span>
                        <span className="mt-stage-step">Step {idx + 1}</span>
                      </div>
                      <p className="mt-stage-label">{st.label}</p>
                      <p className="mt-stage-value">{fmtKg(kg)} <span>KG</span></p>
                      <div className="mt-stage-meter"><span style={{ width: `${pct}%` }} /></div>
                      <p className="mt-stage-meta">{pct}% · {stageBatchCount(st.key)} {stageBatchCount(st.key) === 1 ? 'batch' : 'batches'}</p>
                    </button>
                    {idx < STAGES.length - 1 && (
                      <span className="mt-stage-arrow" aria-hidden="true"><ChevronRight size={18} /></span>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>

          {/* Machine live: which roll is running, which batch and rate is inside */}
          <div className="card" style={{ marginBottom: 16 }}>
            <h2 className="card-title">Machine Live</h2>
            {(data.machines || []).length === 0 ? (
              <p className="text-muted" style={{ margin: '6px 0 0' }}>No machine is running right now.</p>
            ) : (
              <div className="mt-machines">
                {data.machines.map(m => (
                  <div key={m.runId} className="mt-machine">
                    <div className="mt-machine-head">
                      <strong>Machine {m.machineNumber}</strong>
                      <span className={`badge ${m.status === 'RUNNING' ? 'badge-success' : 'badge-warning'}`}>{m.status === 'RUNNING' ? 'Running' : 'Paused'}</span>
                    </div>
                    <p className="mt-machine-roll">{m.rollNo ? `Roll ${m.rollNo} of ${m.rollTotal}` : 'No roll on machine'}</p>
                    <p className="cell-sub">{m.stockBatchId} · {m.productName}</p>
                    <p className="cell-sub">Rate ₹{fmtKg(m.purchaseRate)}/kg · {fmtKg(m.plannedRawQuantity)} KG · {m.operatorName}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {data.unexplained > 0 && (
            <div className="card mt-alert">
              <AlertTriangle size={18} />
              <span><strong>{data.unexplained} {data.unexplained === 1 ? 'batch has' : 'batches have'} unexplained quantity.</strong> Every kg needs a reason (waste or difference) before the batch can close.</span>
            </div>
          )}

          {/* Batch Level Tracking */}
          <div className="mt-section-head">
            <h2 className="section-title" style={{ margin: 0 }}>
              Batch Lifecycle
              {stageFilter && <span className="badge badge-primary" style={{ marginLeft: 8 }}>{STAGES.find(x => x.key === stageFilter)?.label}</span>}
            </h2>
            <div className="mt-legend">
              {STAGES.map(st => (
                <span key={st.key} className="mt-legend-item">
                  <span className="mt-dot" style={{ background: st.color }} />{st.short}
                </span>
              ))}
            </div>
          </div>

          <div className="table-card">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Batch ID</th>
                  <th>Product</th>
                  <th className="text-right">Purchased</th>
                  <th style={{ width: '38%' }}>Where is the stock now</th>
                  <th>Rolls</th>
                  <th>Status</th>
                  <th>Batch Balance</th>
                  <th className="text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {batchPager.pageItems.map((b, i) => {
                  const parts = STAGES.map(st => ({ ...st, kg: b[st.key] || 0 })).filter(x => x.kg > 0);
                  const sum = parts.reduce((a, x) => a + x.kg, 0);
                  const status = batchStatus(b, sum);
                  return (
                    <tr key={i}>
                      <td data-label="Batch ID" className="cell-primary">
                        {b.batchId}
                        {b.createdAt && <span className="cell-sub" style={{ fontWeight: 400 }}>{new Date(b.createdAt).toLocaleDateString()}</span>}
                      </td>
                      <td data-label="Product">{b.productName}</td>
                      <td data-label="Purchased" className="text-right cell-right fw-600">{fmtKg(b.purchased || 0)} KG</td>
                      <td data-label="Where is the stock now" className="cell-full">
                        <div className="mt-flow">
                          <div className="mt-bar" role="img" aria-label={parts.map(x => `${x.label} ${fmtKg(x.kg)} KG`).join(', ') || 'No stock'}>
                            {parts.length === 0 && <span className="mt-bar-empty" />}
                            {parts.map(x => (
                              <span
                                key={x.key}
                                className="mt-bar-seg"
                                style={{ flexGrow: x.kg, background: x.color }}
                                data-tip={`${x.label}: ${fmtKg(x.kg)} KG (${Math.round((x.kg / sum) * 100)}%)`}
                              />
                            ))}
                          </div>
                          <div className="mt-flow-labels">
                            {parts.length === 0 ? (
                              <span className="text-muted">No stock in pipeline</span>
                            ) : parts.map(x => (
                              <span key={x.key} className="mt-flow-label">
                                <span className="mt-dot" style={{ background: x.color }} />
                                {x.short} <strong>{fmtKg(x.kg)}</strong>
                              </span>
                            ))}
                          </div>
                        </div>
                      </td>
                      <td data-label="Rolls">
                        {b.rolls?.total ? (
                          <span className="mt-rolls" title={`Pending ${b.rolls.pending} · Running ${b.rolls.running} · Finished ${b.rolls.finished}`}>
                            {Array.from({ length: Math.min(b.rolls.total, 12) }, (_, k) => {
                              const st = k < b.rolls.finished ? 'finished' : k < b.rolls.finished + b.rolls.running ? 'running' : 'pending';
                              return <span key={k} className={`mt-roll ${st}`}>{k + 1}</span>;
                            })}
                            {b.rolls.total > 12 && <span className="cell-sub">+{b.rolls.total - 12}</span>}
                          </span>
                        ) : <span className="text-muted">-</span>}
                      </td>
                      <td data-label="Status" className="cell-status">
                        <span className={`badge ${status.cls}`}>{status.label}</span>
                      </td>
                      <td data-label="Batch Balance" title={b.balance ? `Input ${fmtKg(b.balance.inputKg)} = still in pipeline ${fmtKg(b.balance.pipelineKg)} + ready ${fmtKg(b.balance.readyKg)} + waste ${fmtKg(b.balance.wasteKg)} + difference ${fmtKg(b.balance.differenceKg)}` : ''}>
                        {b.balance && (
                          <>
                            <span className={`badge ${BALANCE_BADGE[b.balance.status].cls}`}>{BALANCE_BADGE[b.balance.status].label}</span>
                            {b.balance.status === 'UNEXPLAINED' && <span className="cell-sub">{fmtKg(b.balance.unexplainedKg)} KG no reason</span>}
                          </>
                        )}
                      </td>
                      <td data-label="Actions" className="cell-actions text-center">
                        <div className="action-group">
                          <button onClick={() => openTimeline(b.batchId)} className="icon-btn" title="History (who did what, when)">
                            <History size={16} />
                          </button>
                          {isSuperAdmin() && (
                            <button onClick={() => handleEditClick(b)} className="icon-btn edit" title="Edit">
                              <Edit2 size={16} />
                            </button>
                          )}
                          {isSuperAdmin() && (
                            <button onClick={() => handleDelete(b.batchId)} className="icon-btn delete" title="Delete">
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {visibleBatches.length === 0 && (
                  <tr>
                    <td colSpan="8" className="cell-empty">No batches found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <Pagination currentPage={batchPager.page} totalPages={batchPager.totalPages} onPageChange={batchPager.setPage} />

          {/* Batch history / timeline */}
          <Modal
            isOpen={!!timeline}
            title={`Batch History: ${timeline?.batchId || ''}`}
            onClose={() => setTimeline(null)}
            footer={<button type="button" onClick={() => setTimeline(null)} className="btn-secondary">Close</button>}
          >
            {timelineLoading ? (
              <p className="text-muted">Loading...</p>
            ) : timeline?.error ? (
              <p className="text-danger">{timeline.error}</p>
            ) : (timeline?.events || []).length === 0 ? (
              <p className="text-muted">No history yet.</p>
            ) : (
              <ol className="mt-timeline">
                {timeline.events.map((e, k) => (
                  <li key={k} className="mt-timeline-item">
                    <div className="mt-timeline-head">
                      <span className="badge badge-neutral">{e.stage}</span>
                      <strong>{e.title}</strong>
                    </div>
                    {e.detail && <p className="cell-sub">{e.detail}</p>}
                    <p className="cell-sub">{fmtDateTime(e.at)}{e.by ? ` · by ${e.by}` : ''}</p>
                  </li>
                ))}
              </ol>
            )}
          </Modal>

          {/* Edit Modal */}
          <Modal
            isOpen={!!editingBatchId}
            title={`Edit Batch: ${editingBatchId}`}
            onClose={handleCancelEdit}
            footer={
              <>
                <button type="button" onClick={handleCancelEdit} className="btn-secondary">Cancel</button>
                <button type="button" onClick={handleSaveEdit} className="btn-primary">
                  <Save size={16} /> Save Changes
                </button>
              </>
            }
          >
            <div className="form-grid">
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Main Godown (KG)</label>
                <input type="number" value={editForm.mainGodown} onChange={(e) => handleInputChange('mainGodown', e.target.value)} className="form-control" />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">In Transit (KG)</label>
                <input type="number" value={editForm.inTransit} onChange={(e) => handleInputChange('inTransit', e.target.value)} className="form-control" />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Pkg Godown (KG)</label>
                <input type="number" value={editForm.packagingGodown} onChange={(e) => handleInputChange('packagingGodown', e.target.value)} className="form-control" />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">In Machine (KG)</label>
                <input type="number" value={editForm.inMachine} onChange={(e) => handleInputChange('inMachine', e.target.value)} className="form-control" />
              </div>
            </div>
          </Modal>
        </>
      )}
    </main>
  );
};

export default MasterTracking;
