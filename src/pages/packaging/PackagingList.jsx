import React, { useState, useEffect, useMemo } from 'react';
import { Eye, CheckCircle, Trash2, Truck, PackageCheck, AlertTriangle, Layers, Check, Phone, MapPin, ArrowRight, Download } from 'lucide-react';
import { generateSendChallanPDF } from '../../utils/pdfGenerator';
import Modal from '../../components/common/Modal';
import PageHeader from '../../components/common/PageHeader';
import './PackagingList.css';
import Pagination from '../../components/common/Pagination';
import usePagination from '../../hooks/usePagination';
import { LossSummary } from '../../components/common/LossSplit';
import { useLossConfig } from '../../utils/lossSplit';
import { isSuperAdmin } from '../../utils/sessionGuard';
import PhotoPicker from '../../components/common/PhotoPicker';

const STATUS = {
  IN_TRANSIT: { label: 'In Transit', cls: 'badge-warning' },
  RECEIVED: { label: 'Received', cls: 'badge-success' },
  RECEIVED_WITH_SHORTAGE: { label: 'Short Received', cls: 'badge-danger' },
};

const fmtNum = (n) => {
  const v = Number(n) || 0;
  return Number.isInteger(v) ? v.toLocaleString('en-IN') : v.toLocaleString('en-IN', { maximumFractionDigits: 2 });
};

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-');
const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

// Sent vs received input row in the Receive modal (kept outside the page so inputs keep focus)
// Reason chips shown right under the row that is short
const ShortReason = ({ title, reasons, reason, setReason, note, setNote }) => (
  <div className="pr-short">
    <p className="pr-short-title">{title}</p>
    <div className="pr-chips">
      {reasons.map(r => (
        <button key={r} type="button" className={`pr-chip ${reason === r ? 'on' : ''}`} onClick={() => setReason(r)}>{r}</button>
      ))}
    </div>
    {reason === 'Other' && (
      <input type="text" className="form-control" value={note} onChange={e => setNote(e.target.value)} placeholder="Type the reason" required />
    )}
  </div>
);

const CompareRow = ({ label, unit, expected, value, setValue, short }) => {
  const pct = expected > 0 ? Math.min(100, Math.round(((Number(value) || 0) / expected) * 100)) : 0;
  return (
    <div className={`pr-compare ${short > 0 ? 'short' : 'ok'}`}>
      <div className="pr-compare-head">
        <span className="fw-600">{label}</span>
        {short > 0
          ? <span className="badge badge-danger">{fmtNum(short)} {unit} short</span>
          : <span className="badge badge-success"><Check size={12} /> Matches</span>}
      </div>
      <div className="pr-compare-grid">
        <div>
          <p className="detail-label">Sent</p>
          <p className="pr-compare-sent">{fmtNum(expected)} <span>{unit}</span></p>
        </div>
        <ArrowRight size={18} className="pr-compare-arrow" />
        <div>
          <p className="detail-label">Received<span className="req">*</span></p>
          <div className="input-affix">
            <input
              type="number"
              step="any"
              min="0"
              max={expected}
              value={value}
              onChange={(e) => {
                // Cannot receive more than was sent: warn and stop at the sent amount
                if (Number(e.target.value) > expected) {
                  alert(`Only ${fmtNum(expected)} ${unit} were sent. You cannot receive more than that.`);
                  setValue(expected);
                  return;
                }
                setValue(e.target.value);
              }}
              required
            />
            <span className="affix">{unit}</span>
          </div>
        </div>
        <button type="button" className="btn-secondary btn-sm pr-all-btn" onClick={() => setValue(expected)} disabled={Number(value) === expected}>
          Same as sent
        </button>
      </div>
      <span className="pr-meter"><span style={{ width: `${pct}%` }} /></span>
    </div>
  );
};

const PackagingList = () => {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const [showModal, setShowModal] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);

  const [showInfoModal, setShowInfoModal] = useState(false);
  const [infoRequest, setInfoRequest] = useState(null);

  // Form State
  const [receivedQuantity, setReceivedQuantity] = useState('');
  const [receivedPackagingRolls, setReceivedPackagingRolls] = useState('');
  // Raw material and rolls each get their own reason; saved as the difference and the admin reviews it
  const [rawReason, setRawReason] = useState('');
  const [rawNote, setRawNote] = useState('');
  const [rawPhoto, setRawPhoto] = useState('');
  const [rollReason, setRollReason] = useState('');
  const [rollNote, setRollNote] = useState('');
  const [savingId, setSavingId] = useState(null);
  const lossConfig = useLossConfig();
  const transferReasons = lossConfig?.reasons?.GODOWN_TRANSFER || { wastage: [], difference: [] };
  const shortReasons = [...new Set([...transferReasons.wastage, ...transferReasons.difference].filter(r => r !== 'Other')), 'Other'];

  const user = JSON.parse(localStorage.getItem('user') || 'null');
  const isPackagingUser = user?.role === 'packaging';

  const fetchRequests = async () => {
    try {
      let url = `${import.meta.env.VITE_API_URL}/packaging/requests`;
      if (user && user.role === 'packaging') {
        url += `?panelId=${user.id}`;
      }
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        setRequests(data);
      } else {
        console.error('Failed to fetch packaging requests');
      }
    } catch (error) {
      console.error('Error fetching packaging requests:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this packaging request? This will revert the stock quantities.")) {
      try {
        const response = await fetch(`${import.meta.env.VITE_API_URL}/packaging/requests/${id}`, {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        });
        if (response.ok) {
          fetchRequests();
        } else {
          alert('Failed to delete request');
        }
      } catch (error) {
        console.error('Error deleting request:', error);
      }
    }
  };

  const openInfoModal = (request) => {
    setInfoRequest(request);
    setShowInfoModal(true);
  };

  const closeInfoModal = () => {
    setShowInfoModal(false);
    setInfoRequest(null);
  };

  const openReceiveModal = (request) => {
    setSelectedRequest(request);
    setReceivedQuantity(request.sentQuantity);
    setReceivedPackagingRolls(request.packagingRollQuantity);
    setRawReason('');
    setRawNote('');
    setRawPhoto('');
    setRollReason('');
    setRollNote('');
    setShowModal(true);
  };

  const closeReceiveModal = () => {
    setShowModal(false);
    setSelectedRequest(null);
  };

  // Save a receipt; returns true when it went through
  const sendReceive = async (request, rQty, rRolls, raw = {}, roll = {}) => {
    const lossOf = ({ reason = '', note = '', photo = '' }) => ({ wastageQty: 0, wastageReason: '', wastageNote: '', differenceReason: reason, differenceNote: note.trim(), ...(photo ? { photo } : {}) });
    setSavingId(request._id);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/packaging/requests/${request._id}/receive`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          receivedQuantity: rQty,
          receivedPackagingRollQuantity: rRolls,
          rawLoss: lossOf(raw),
          rollLoss: lossOf(roll)
        })
      });
      if (response.ok) {
        fetchRequests();
        return true;
      }
      const errorData = await response.json();
      alert(`Could not save: ${errorData.message || 'Unknown error'}`);
    } catch (error) {
      console.error('Error receiving packaging request:', error);
      alert('Could not save. Please try again.');
    } finally {
      setSavingId(null);
    }
    return false;
  };

  const handleReceiveSubmit = async (e) => {
    e.preventDefault();
    if (!selectedRequest) return;
    if (gotQty > expQty) return alert(`Only ${fmtNum(expQty)} KG raw material was sent. You cannot receive more.`);
    if (gotRolls > expRolls) return alert(`Only ${fmtNum(expRolls)} rolls were sent. You cannot receive more.`);
    if (qtyShort > 0 && !rawReason) return alert('Raw material is short. Pick a reason.');
    if (qtyShort > 0 && rawReason === 'Other' && !rawNote.trim()) return alert('Type the raw material reason');
    if (rollShort > 0 && !rollReason) return alert('Rolls are short. Pick a reason.');
    if (rollShort > 0 && rollReason === 'Other' && !rollNote.trim()) return alert('Type the rolls reason');
    const ok = await sendReceive(
      selectedRequest, Number(receivedQuantity), Number(receivedPackagingRolls),
      qtyShort > 0 ? { reason: rawReason, note: rawNote, photo: rawPhoto } : {},
      rollShort > 0 ? { reason: rollReason, note: rollNote } : {}
    );
    if (ok) closeReceiveModal();
  };

  const statusInfo = (status) => STATUS[status] || { label: status ? status.replace(/_/g, ' ') : '-', cls: 'badge-neutral' };

  // ---- summary numbers ----
  const stats = useMemo(() => {
    const inTransit = requests.filter(r => r.status === 'IN_TRANSIT');
    const received = requests.filter(r => r.status !== 'IN_TRANSIT');
    const short = requests.filter(r => r.status === 'RECEIVED_WITH_SHORTAGE');
    return {
      total: requests.length,
      inTransit: inTransit.length,
      inTransitKg: inTransit.reduce((a, r) => a + (Number(r.sentQuantity) || 0), 0),
      inTransitRolls: inTransit.reduce((a, r) => a + (Number(r.packagingRollQuantity) || 0), 0),
      received: received.length,
      receivedKg: received.reduce((a, r) => a + (Number(r.receivedQuantity) || 0), 0),
      receivedRolls: received.reduce((a, r) => a + (Number(r.receivedPackagingRollQuantity) || 0), 0),
      short: short.length,
      shortKg: short.reduce((a, r) => a + (Number(r.shortageQuantity) || 0), 0),
      shortRolls: short.reduce((a, r) => a + (Number(r.shortageRollQuantity) || 0), 0),
    };
  }, [requests]);

  const visibleRequests = requests.filter(r => {
    const term = searchTerm.toLowerCase();
    const matchesSearch = !term || [r.productName, r.stockBatchId, r.requestId, r.driverName, r.tempoNumberPlate, r.targetPanelId?.name]
      .some(v => (v || '').toLowerCase().includes(term));
    const matchesStatus = statusFilter === 'All'
      || (statusFilter === 'IN_TRANSIT' && r.status === 'IN_TRANSIT')
      || (statusFilter === 'RECEIVED' && r.status === 'RECEIVED')
      || (statusFilter === 'RECEIVED_WITH_SHORTAGE' && r.status === 'RECEIVED_WITH_SHORTAGE');
    return matchesSearch && matchesStatus;
  });

  // ---- receive modal live numbers ----
  const expQty = Number(selectedRequest?.sentQuantity) || 0;
  const expRolls = Number(selectedRequest?.packagingRollQuantity) || 0;
  const gotQty = Number(receivedQuantity) || 0;
  const gotRolls = Number(receivedPackagingRolls) || 0;
  const qtyShort = Math.max(0, expQty - gotQty);
  const rollShort = Math.max(0, expRolls - gotRolls);
  const hasShortage = selectedRequest && (gotQty < expQty || gotRolls < expRolls);

  // Pagination (10 rows per page; back to page 1 when filters change)
  const reqPager = usePagination(visibleRequests, 10, `${searchTerm}|${statusFilter}`);

  return (
    <>
      <main className="page">
        <PageHeader
          title={isPackagingUser ? 'Receive' : 'Packaging Receive'}
          subtitle={isPackagingUser
            ? 'Raw material sent to you. Press Receive when it arrives.'
            : 'Raw material sent to packaging panels. Press Receive to accept it for the panel.'}
        />

        <div className="kpi-grid">
          <div className="kpi-card" style={{ '--kpi-color': 'var(--color-warning)' }}>
            <span className="kpi-icon"><Truck size={18} /></span>
            <p className="kpi-label">Incoming</p>
            <p className="kpi-value">{stats.inTransit}</p>
            <p className="kpi-meta">{fmtNum(stats.inTransitKg)} KG · {fmtNum(stats.inTransitRolls)} roll{stats.inTransitRolls === 1 ? '' : 's'} on the way</p>
          </div>
          <div className="kpi-card" style={{ '--kpi-color': 'var(--color-success)' }}>
            <span className="kpi-icon"><PackageCheck size={18} /></span>
            <p className="kpi-label">Received</p>
            <p className="kpi-value">{stats.received}</p>
            <p className="kpi-meta">{fmtNum(stats.receivedKg)} KG · {fmtNum(stats.receivedRolls)} roll{stats.receivedRolls === 1 ? '' : 's'}</p>
          </div>
          <div className="kpi-card" style={{ '--kpi-color': 'var(--color-danger)' }}>
            <span className="kpi-icon"><AlertTriangle size={18} /></span>
            <p className="kpi-label">Shortages</p>
            <p className="kpi-value">{stats.short}</p>
            <p className="kpi-meta">{fmtNum(stats.shortKg)} KG · {fmtNum(stats.shortRolls)} roll{stats.shortRolls === 1 ? '' : 's'} missing</p>
          </div>
          <div className="kpi-card" style={{ '--kpi-color': '#2a78d6' }}>
            <span className="kpi-icon"><Layers size={18} /></span>
            <p className="kpi-label">Total Requests</p>
            <p className="kpi-value">{stats.total}</p>
            <p className="kpi-meta">all time</p>
          </div>
        </div>

        <div className="filter-bar">
          <div className="filter-grow">
            <input
              type="text"
              className="search-input"
              placeholder="Search product, batch, request ID, driver or tempo..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <div className="tabs">
          {[
            { key: 'All', label: 'All', count: stats.total },
            { key: 'IN_TRANSIT', label: 'In Transit', count: stats.inTransit },
            { key: 'RECEIVED', label: 'Received', count: stats.received - stats.short },
            { key: 'RECEIVED_WITH_SHORTAGE', label: 'Short Received', count: stats.short },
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
                <th>Request</th>
                <th>Quantity</th>
                <th>Rolls</th>
                <th>Transport</th>
                {!isPackagingUser && <th>Panel</th>}
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="7" className="cell-empty">Loading requests...</td></tr>
              ) : visibleRequests.length === 0 ? (
                <tr>
                  <td colSpan="7" className="cell-empty">
                    {requests.length === 0
                      ? 'No packaging requests yet. They appear here when stock is dispatched from the Stocks page.'
                      : 'No requests match these filters.'}
                  </td>
                </tr>
              ) : (
                reqPager.pageItems.map((req) => {
                  const st = statusInfo(req.status);
                  const pending = req.status === 'IN_TRANSIT';
                  const sent = Number(req.sentQuantity) || 0;
                  const got = Number(req.receivedQuantity) || 0;
                  const pct = pending ? 100 : sent > 0 ? Math.min(100, Math.round((got / sent) * 100)) : 0;
                  return (
                    <tr key={req._id} className={pending ? 'pr-row-pending' : ''}>
                      <td data-label="Request" className="cell-primary">
                        {req.productName}
                        <span className="cell-sub" style={{ fontWeight: 400 }}>
                          {req.stockBatchId}{req.requestId ? ` · ${req.requestId}` : ''}
                        </span>
                        <span className="cell-sub" style={{ fontWeight: 400 }}>Sent {fmtDate(req.dispatchedAt || req.createdAt)}</span>
                      </td>
                      <td data-label="Quantity">
                        <div className="pr-qty">
                          <span className="fw-600">{fmtNum(sent)} KG</span>
                          <span className="pr-meter"><span className={pending ? 'pending' : got < sent ? 'short' : 'full'} style={{ width: `${pct}%` }} /></span>
                          <span className={`cell-sub ${!pending && got < sent ? 'text-danger' : ''}`}>
                            {pending ? 'Awaiting receipt' : got < sent ? `Received ${fmtNum(got)} · ${fmtNum(sent - got)} short` : 'Received in full'}
                          </span>
                        </div>
                      </td>
                      <td data-label="Rolls">
                        <span className="fw-600">{fmtNum(req.packagingRollQuantity)}</span>
                        {!pending && (
                          <span className={`cell-sub ${(req.receivedPackagingRollQuantity ?? 0) < (req.packagingRollQuantity ?? 0) ? 'text-danger' : ''}`}>
                            received {fmtNum(req.receivedPackagingRollQuantity)}
                          </span>
                        )}
                      </td>
                      <td data-label="Transport">
                        {req.driverName || '-'}
                        {req.tempoNumberPlate && <span className="cell-sub">{req.tempoNumberPlate}</span>}
                      </td>
                      {!isPackagingUser && <td data-label="Panel">{req.targetPanelId?.name || 'N/A'}</td>}
                      <td data-label="Status" className="cell-status">
                        <span className={`badge ${st.cls}`}>{st.label}</span>
                      </td>
                      <td data-label="Actions" className="cell-actions">
                        <div className="action-group">
                          {pending && (
                            <button className="btn-success btn-sm" onClick={() => openReceiveModal(req)} disabled={savingId === req._id}>
                              <CheckCircle size={14} /> Receive
                            </button>
                          )}
                          <button className="icon-btn view" onClick={() => openInfoModal(req)} title="View Details">
                            <Eye size={16} />
                          </button>
                          <button className="icon-btn download" onClick={() => generateSendChallanPDF(req)} title="Download Send Challan">
                            <Download size={16} />
                          </button>
                          {(pending || !isPackagingUser) && (
                            <button className="icon-btn delete" onClick={() => handleDelete(req._id)} title="Delete / Cancel Request">
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={reqPager.page} totalPages={reqPager.totalPages} onPageChange={reqPager.setPage} />
      </main>

      {/* Receive Modal */}
      <Modal
        isOpen={showModal && !!selectedRequest}
        title="Receive"
        subtitle="Filled with what was sent. Change only if less arrived."
        size="lg"
        onClose={closeReceiveModal}
        onSubmit={handleReceiveSubmit}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={closeReceiveModal}>Cancel</button>
            <button type="submit" className={hasShortage ? 'btn-danger' : 'btn-success'} disabled={!!savingId}>
              <Check size={16} /> Save
            </button>
          </>
        }
      >
        {selectedRequest && (
          <>
            <div className="pr-banner">
              <span className="pr-banner-icon"><Truck size={20} /></span>
              <div className="pr-banner-info">
                <span className="fw-600">{selectedRequest.productName}</span>
                <span className="cell-sub">
                  {selectedRequest.stockBatchId}{selectedRequest.requestId ? ` · ${selectedRequest.requestId}` : ''} · sent {fmtDate(selectedRequest.dispatchedAt || selectedRequest.createdAt)}
                </span>
              </div>
              <div className="pr-banner-driver">
                <span className="fw-600">{selectedRequest.driverName || 'Driver'}</span>
                <span className="cell-sub">{selectedRequest.tempoNumberPlate || '-'}</span>
              </div>
            </div>

            <CompareRow
              label="Raw Material"
              unit="KG"
              expected={expQty}
              value={receivedQuantity}
              setValue={setReceivedQuantity}
              short={qtyShort}
            />
            {qtyShort > 0 && (
              <ShortReason
                title={<>Raw material <strong>{fmtNum(qtyShort)} KG</strong> short. Why?</>}
                reasons={shortReasons} reason={rawReason} setReason={setRawReason} note={rawNote} setNote={setRawNote}
              />
            )}
            {qtyShort > 0 && <PhotoPicker value={rawPhoto} onChange={setRawPhoto} />}
            <CompareRow
              label="Packaging Rolls"
              unit="Rolls"
              expected={expRolls}
              value={receivedPackagingRolls}
              setValue={setReceivedPackagingRolls}
              short={rollShort}
            />
            {rollShort > 0 && (
              <ShortReason
                title={<>Rolls <strong>{fmtNum(rollShort)} roll{rollShort === 1 ? '' : 's'}</strong> short. Why?</>}
                reasons={shortReasons} reason={rollReason} setReason={setRollReason} note={rollNote} setNote={setRollNote}
              />
            )}
          </>
        )}
      </Modal>

      {/* Info Modal */}
      <Modal
        isOpen={showInfoModal && !!infoRequest}
        title="Request Details"
        subtitle={infoRequest ? `${infoRequest.requestId || ''} · ${infoRequest.productName || ''}` : ''}
        onClose={closeInfoModal}
        size="lg"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={closeInfoModal}>Close</button>
            {infoRequest?.status === 'IN_TRANSIT' && (
              <button type="button" className="btn-primary" onClick={() => { const r = infoRequest; closeInfoModal(); openReceiveModal(r); }}>
                <CheckCircle size={16} /> Receive Now
              </button>
            )}
          </>
        }
      >
        {infoRequest && (() => {
          const st = statusInfo(infoRequest.status);
          const done = infoRequest.status !== 'IN_TRANSIT';
          return (
            <>
              {/* Timeline */}
              <div className="pr-timeline">
                <div className="pr-tl-step done">
                  <span className="pr-tl-dot"><Check size={14} /></span>
                  <div>
                    <p className="pr-tl-title">Dispatched</p>
                    <p className="pr-tl-meta">{fmtDateTime(infoRequest.dispatchedAt || infoRequest.createdAt)}</p>
                  </div>
                </div>
                <span className={`pr-tl-line ${done ? 'done' : ''}`} />
                <div className={`pr-tl-step ${done ? 'done' : 'current'}`}>
                  <span className="pr-tl-dot"><Truck size={14} /></span>
                  <div>
                    <p className="pr-tl-title">In Transit</p>
                    <p className="pr-tl-meta">{infoRequest.tempoNumberPlate || 'Tempo'}</p>
                  </div>
                </div>
                <span className={`pr-tl-line ${done ? 'done' : ''}`} />
                <div className={`pr-tl-step ${done ? (infoRequest.status === 'RECEIVED_WITH_SHORTAGE' ? 'warn' : 'done') : ''}`}>
                  <span className="pr-tl-dot">{infoRequest.status === 'RECEIVED_WITH_SHORTAGE' ? <AlertTriangle size={14} /> : <PackageCheck size={14} />}</span>
                  <div>
                    <p className="pr-tl-title">{done ? st.label : 'Receive'}</p>
                    <p className="pr-tl-meta">{done ? fmtDateTime(infoRequest.receivedAt) : 'Waiting'}</p>
                  </div>
                </div>
              </div>

              <h3 className="detail-section-title">Quantities</h3>
              <div className="pr-qty-cards">
                <div className="pr-qty-card">
                  <p className="detail-label">Raw Material</p>
                  <p className="pr-qty-big">{fmtNum(infoRequest.sentQuantity)} <span>KG sent</span></p>
                  {done && (
                    <p className={`cell-sub ${infoRequest.shortageQuantity > 0 ? 'text-danger' : 'text-success'}`}>
                      {fmtNum(infoRequest.receivedQuantity)} KG received{infoRequest.shortageQuantity > 0 ? ` · ${fmtNum(infoRequest.shortageQuantity)} short` : ''}
                    </p>
                  )}
                </div>
                <div className="pr-qty-card">
                  <p className="detail-label">Packaging Rolls</p>
                  <p className="pr-qty-big">{fmtNum(infoRequest.packagingRollQuantity)} <span>sent</span></p>
                  {done && (
                    <p className={`cell-sub ${infoRequest.shortageRollQuantity > 0 ? 'text-danger' : 'text-success'}`}>
                      {fmtNum(infoRequest.receivedPackagingRollQuantity)} received{infoRequest.shortageRollQuantity > 0 ? ` · ${fmtNum(infoRequest.shortageRollQuantity)} short` : ''}
                    </p>
                  )}
                </div>
              </div>

              {(infoRequest.rawLoss || infoRequest.rollLoss) && (
                <>
                  <LossSummary split={infoRequest.rawLoss} unit="KG" title="Raw material" />
                  <LossSummary split={infoRequest.rollLoss} unit="rolls" title="Packaging rolls" />
                </>
              )}
              {!infoRequest.rawLoss && infoRequest.status === 'RECEIVED_WITH_SHORTAGE' && infoRequest.shortageReason && (
                <div className="alert alert-error" style={{ marginTop: 12 }}>
                  <strong>Shortage reason:</strong> {infoRequest.shortageReason}
                </div>
              )}

              <h3 className="detail-section-title">Transport</h3>
              <div className="detail-grid cols-3">
                <div>
                  <p className="detail-label">Driver</p>
                  <p className="detail-value">{infoRequest.driverName || '-'}</p>
                </div>
                <div>
                  <p className="detail-label">Mobile</p>
                  <p className="detail-value pr-inline">{infoRequest.driverMobileNumber ? <><Phone size={13} /> +91 {infoRequest.driverMobileNumber}</> : '-'}</p>
                </div>
                <div>
                  <p className="detail-label">Tempo Plate</p>
                  <p className="detail-value">{infoRequest.tempoNumberPlate || '-'}</p>
                </div>
              </div>

              <div className="pr-route">
                <div>
                  <p className="detail-label pr-inline"><MapPin size={13} /> From</p>
                  <p className="detail-value" style={{ whiteSpace: 'pre-wrap' }}>{infoRequest.fromAddress || '-'}</p>
                </div>
                <ArrowRight size={18} className="pr-compare-arrow" />
                <div>
                  <p className="detail-label pr-inline"><MapPin size={13} /> To</p>
                  <p className="detail-value" style={{ whiteSpace: 'pre-wrap' }}>{infoRequest.toAddress || '-'}</p>
                </div>
              </div>

              {!isPackagingUser && infoRequest.targetPanelId?.name && (
                <p className="cell-sub" style={{ marginTop: 14 }}>Packaging panel: <strong>{infoRequest.targetPanelId.name}</strong></p>
              )}
            </>
          );
        })()}
      </Modal>
    </>
  );
};

export default PackagingList;
