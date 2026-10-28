import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import axios from 'axios';
import {
  ShieldAlert, BarChart3, CheckCircle, XCircle, Download, FileText, RefreshCw, Trash2, Scale, Package, AlertTriangle, ArrowRight, ChevronDown, ChevronRight, Eye
} from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import Modal from '../../components/common/Modal';
import CustomDropdown from '../../components/common/CustomDropdown';
import CustomDatePicker from '../../components/common/CustomDatePicker';
import Pagination from '../../components/common/Pagination';
import usePagination from '../../hooks/usePagination';
import { useLossConfig } from '../../utils/lossSplit';
import { generateTableReport } from '../../utils/pdfGenerator';
import EntryPhoto from '../../components/common/EntryPhoto';
import './WasteDifference.css';

const API = import.meta.env.VITE_API_URL;
const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });

const fmt = (n, digits = 2) => (Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: digits });
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-');
const unitLabel = (u) => (u === 'THELI' ? 'pkts' : u === 'ROLL' ? 'rolls' : 'KG');
const toYmd = (d) => {
  if (!d) return '';
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
const reasonText = (reason, note) => [reason, note].filter(Boolean).join(' – ') || '-';

// Friendly message when the backend has not been restarted with the new routes
const apiErrorText = (err) => (err?.response?.status === 404
  ? 'The server does not have the Waste & Difference feature yet. Please restart the backend server and refresh this page.'
  : err?.response?.data?.message || 'Could not reach the server. Check that the backend is running.');

const STATUS_INFO = {
  PENDING: { label: 'Pending', cls: 'badge-warning' },
  APPROVED: { label: 'Approved', cls: 'badge-success' },
  REJECTED: { label: 'Rejected', cls: 'badge-danger' },
  NOT_REQUIRED: { label: 'Within limit', cls: 'badge-neutral' }
};
const StatusBadge = ({ status }) => {
  const s = STATUS_INFO[status] || { label: status, cls: 'badge-neutral' };
  return <span className={`badge ${s.cls}`}>{s.label}</span>;
};

const downloadCsv = (fileName, columns, rows) => {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [columns.map(c => esc(c.label)).join(','), ...rows.map(r => columns.map(c => esc(c.value(r))).join(','))];
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
};

// ---- Period picker -------------------------------------------------------------
const PERIODS = [
  { key: 'month', label: 'This month', short: 'Month' },
  { key: '3months', label: 'Last 3 months', short: '3 Months' },
  { key: 'year', label: 'This year', short: 'Year' },
  { key: 'all', label: 'All time', short: 'All' }
];
const periodRange = (key) => {
  const now = new Date();
  if (key === 'month') return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: now };
  if (key === '3months') return { from: new Date(now.getFullYear(), now.getMonth() - 2, 1), to: now };
  if (key === 'year') return { from: new Date(now.getFullYear(), 0, 1), to: now };
  return { from: null, to: null };
};
const rangeText = (from, to) => (from || to ? `${from ? fmtDate(from) : 'Start'} – ${to ? fmtDate(to) : 'Today'}` : 'All dates');

// One-line segmented control: Month | 3 Months | Year | All (| Custom)
const PeriodSwitch = ({ value, onChange, withCustom = false }) => (
  <div className="wp-seg" role="tablist">
    {[...PERIODS, ...(withCustom ? [{ key: 'custom', label: 'Custom', short: 'Custom' }] : [])].map(p => (
      <button key={p.key} type="button" role="tab" aria-selected={value === p.key} className={value === p.key ? 'on' : ''} onClick={() => onChange(p.key)}>
        <span className="wp-long">{p.label}</span><span className="wp-short">{p.short}</span>
      </button>
    ))}
  </div>
);

// ---- Detail popups -------------------------------------------------------------
const DetailItem = ({ label, children }) => (
  <div className="wd-detail-item">
    <p className="detail-label">{label}</p>
    <div className="detail-value">{children}</div>
  </div>
);

// Everything about one ledger entry
const EntryDetailModal = ({ entry, config, onClose, footer }) => {
  if (!entry) return null;
  const u = unitLabel(entry.unit);
  return (
    <Modal
      isOpen
      title={stepTitle(entry.stage)}
      subtitle={`${entry.refCode || '-'} · ${fmtDate(entry.entryDate)}`}
      size="lg"
      onClose={onClose}
      footer={footer || <button type="button" className="btn-secondary" onClick={onClose}>Close</button>}
    >
      <div className="wd-detail-grid">
        <DetailItem label="Product">{entry.productName || '-'}</DetailItem>
        <DetailItem label="Batch">{entry.stockBatchId || '-'}</DetailItem>
        <DetailItem label="Party">{entry.party || '-'}</DetailItem>
        <DetailItem label="Expected">{fmt(entry.expectedQty, 3)} {u}</DetailItem>
        <DetailItem label="Actual">{fmt(entry.actualQty, 3)} {u}</DetailItem>
        <DetailItem label="Recorded by">{entry.recordedBy || '-'}</DetailItem>
      </div>

      <div className="wd-detail-boxes">
        <div className="wd-detail-box wastage">
          <p className="wd-detail-box-head"><Trash2 size={14} /> Damaged</p>
          <p className="wd-detail-box-qty">{fmt(entry.wastageQty, 3)} <span>{u}</span></p>
          <p className="wd-detail-box-reason">{entry.wastageQty > 0 ? reasonText(entry.wastageReason, entry.wastageNote) : 'Nothing damaged'}</p>
        </div>
        <div className="wd-detail-box difference">
          <p className="wd-detail-box-head"><Scale size={14} /> Weight short / extra</p>
          <p className="wd-detail-box-qty">
            {fmt(Math.abs(entry.differenceQty), 3)} <span>{u}{entry.differenceQty > 0 ? ' short' : entry.differenceQty < 0 ? ' extra' : ''}</span>
          </p>
          <p className="wd-detail-box-reason">{entry.differenceQty !== 0 ? reasonText(entry.differenceReason, entry.differenceNote) : 'No difference'}</p>
        </div>
      </div>

      <div className="wd-detail-approval">
        <div>
          <p className="detail-label">Approval</p>
          <StatusBadge status={entry.approvalStatus} />
        </div>
        {entry.approvalRemark && <DetailItem label="Admin remark">{entry.approvalRemark}</DetailItem>}
        {entry.approvedBy && <DetailItem label="Decided by">{entry.approvedBy} · {fmtDate(entry.approvedAt)}</DetailItem>}
      </div>

      <EntryPhoto entryId={entry._id} hasPhoto={entry.hasPhoto} />
    </Modal>
  );
};

const ViewButton = ({ onClick }) => (
  <button type="button" className="icon-btn view" title="View details" onClick={(e) => { e.stopPropagation(); onClick(); }}>
    <Eye size={16} />
  </button>
);

// ---- Batch groups --------------------------------------------------------------
// Put entries of the same batch together, newest batch first
const groupByBatch = (rows) => {
  const map = new Map();
  rows.forEach(e => {
    const key = e.stockBatchId || '(no batch)';
    if (!map.has(key)) map.set(key, { batch: key, productName: e.productName || '', rows: [], wastageCount: 0, wastageKg: 0, differenceCount: 0, differenceKg: 0, rolls: 0, last: null });
    const g = map.get(key);
    g.rows.push(e);
    if (e.wastageQty > 0) { g.wastageCount += 1; g.wastageKg += Number(e.wastageKg) || 0; }
    if (e.differenceQty !== 0) { g.differenceCount += 1; g.differenceKg += Number(e.differenceKg) || 0; }
    if (e.unit === 'ROLL') g.rolls += (Number(e.wastageQty) || 0) + (Number(e.differenceQty) || 0);
    if (!g.last || new Date(e.entryDate) > new Date(g.last)) g.last = e.entryDate;
  });
  const groups = [...map.values()];
  groups.forEach(g => g.rows.sort((a, b) => new Date(a.entryDate) - new Date(b.entryDate)));
  return groups.sort((a, b) => new Date(b.last) - new Date(a.last));
};

const times = (n) => `${n} time${n === 1 ? '' : 's'}`;

// Header row above a batch's entries: how many times wastage / difference happened
const BatchGroupRow = ({ group, colSpan, open, onToggle }) => (
  <tr className="wg-head" onClick={onToggle}>
    <td colSpan={colSpan}>
      <div className="wg-head-inner">
        {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        <span className="wg-batch">{group.batch}</span>
        {group.productName && <span className="text-muted">{group.productName}</span>}
        <span className="wg-stats">
          {group.wastageCount > 0 && <span className="wb-count wastage">Wastage {times(group.wastageCount)} · {fmt(group.wastageKg, 2)} KG</span>}
          {group.differenceCount > 0 && <span className="wb-count difference">Difference {times(group.differenceCount)} · {fmt(group.differenceKg, 2)} KG</span>}
          {group.rolls > 0 && <span className="wb-count neutral">{fmt(group.rolls)} roll{group.rolls === 1 ? '' : 's'}</span>}
          <span className="text-muted">{group.rows.length} entr{group.rows.length === 1 ? 'y' : 'ies'}</span>
        </span>
      </div>
    </td>
  </tr>
);

// Collapsed batch groups (all open by default)
const useClosedGroups = (resetKey) => {
  const [closed, setClosed] = useState(() => new Set());
  useEffect(() => { setClosed(new Set()); }, [resetKey]);
  const toggle = (key) => setClosed(prev => {
    const next = new Set(prev);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });
  return [closed, toggle];
};

// ---- Approvals tab -------------------------------------------------------------
const ApprovalsTab = ({ config, onChanged }) => {
  const [status, setStatus] = useState('PENDING');
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [decision, setDecision] = useState(null); // { entry, action }
  const [viewEntry, setViewEntry] = useState(null);
  const openDecision = (entry, action) => { setViewEntry(null); setDecision({ entry, action }); setRemark(''); };
  const [remark, setRemark] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = status === 'ALL' ? '?overLimit=true' : `?status=${status}`;
      const res = await axios.get(`${API}/loss/entries${q}`);
      setEntries(status === 'ALL' ? res.data.filter(e => e.approvalStatus !== 'NOT_REQUIRED') : res.data);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  }, [status]);

  useEffect(() => { load(); }, [load]);

  const submitDecision = async (e) => {
    e.preventDefault();
    if (!decision || saving) return;
    if (decision.action === 'reject' && !remark.trim()) {
      alert('Please write why this entry is rejected');
      return;
    }
    setSaving(true);
    try {
      await axios.put(`${API}/loss/entries/${decision.entry._id}/${decision.action}`, { remark: remark.trim() }, { headers: authHeaders() });
      setDecision(null);
      setRemark('');
      load();
      onChanged();
    } catch (err) {
      alert(err.response?.data?.message || 'Could not save the decision');
    }
    setSaving(false);
  };

  const groups = useMemo(() => groupByBatch(entries), [entries]);
  const pager = usePagination(groups, 8, status);
  const [closed, toggleGroup] = useClosedGroups(status);
  const statusOptions = [
    { label: 'Pending approval', value: 'PENDING' },
    { label: 'Approved', value: 'APPROVED' },
    { label: 'Rejected', value: 'REJECTED' },
    { label: 'All over-limit entries', value: 'ALL' }
  ];

  return (
    <>
      <div className="filter-bar">
        <div className="filter-item" style={{ minWidth: 220 }}>
          <CustomDropdown options={statusOptions} value={status} onChange={opt => setStatus(opt.value)} />
        </div>
        <button type="button" className="btn-outline" onClick={load}><RefreshCw size={16} /> Refresh</button>
      </div>

      <div className="table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Entry</th>
              <th>Loss</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="4" className="cell-empty">Loading...</td></tr>
            ) : entries.length === 0 ? (
              <tr><td colSpan="4" className="cell-empty">{status === 'PENDING' ? 'Nothing waiting for approval.' : 'No entries.'}</td></tr>
            ) : pager.pageItems.map(g => (
              <React.Fragment key={g.batch}>
              <BatchGroupRow group={g} colSpan={4} open={!closed.has(g.batch)} onToggle={() => toggleGroup(g.batch)} />
              {!closed.has(g.batch) && g.rows.map(e => (
              <tr key={e._id} className="wg-row">
                <td data-label="Entry" className="cell-primary">
                  {stepTitle(e.stage)}
                  <span className="cell-sub" style={{ fontWeight: 400 }}>{e.refCode} · {fmtDate(e.entryDate)}</span>
                </td>
                <td data-label="Loss">
                  <span className="fw-600 text-danger">{lossText(e)}</span>
                  {reasonOf(e) && <span className="cell-sub">{reasonOf(e)}</span>}
                </td>
                <td data-label="Status" className="cell-status">
                  <StatusBadge status={e.approvalStatus} />
                </td>
                <td data-label="Action" className="cell-actions">
                  <div className="action-group">
                    <ViewButton onClick={() => setViewEntry(e)} />
                    {e.approvalStatus !== 'APPROVED' && (
                      <button type="button" className="btn-success btn-sm" onClick={() => openDecision(e, 'approve')}>
                        <CheckCircle size={14} /> <span className="wd-btn-text">Approve</span>
                      </button>
                    )}
                    {e.approvalStatus !== 'REJECTED' && (
                      <button type="button" className="btn-danger btn-sm" onClick={() => openDecision(e, 'reject')}>
                        <XCircle size={14} /> <span className="wd-btn-text">Reject</span>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
              ))}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination currentPage={pager.page} totalPages={pager.totalPages} onPageChange={pager.setPage} />

      <EntryDetailModal
        entry={viewEntry}
        config={config}
        onClose={() => setViewEntry(null)}
        footer={viewEntry && (
          <>
            <button type="button" className="btn-secondary" onClick={() => setViewEntry(null)}>Close</button>
            {viewEntry.approvalStatus !== 'REJECTED' && viewEntry.approvalStatus !== 'NOT_REQUIRED' && (
              <button type="button" className="btn-danger" onClick={() => openDecision(viewEntry, 'reject')}><XCircle size={16} /> Reject</button>
            )}
            {viewEntry.approvalStatus !== 'APPROVED' && viewEntry.approvalStatus !== 'NOT_REQUIRED' && (
              <button type="button" className="btn-success" onClick={() => openDecision(viewEntry, 'approve')}><CheckCircle size={16} /> Approve</button>
            )}
          </>
        )}
      />

      <Modal
        isOpen={!!decision}
        title={decision?.action === 'approve' ? 'Approve Entry' : 'Reject Entry'}
        subtitle={decision ? `${stepTitle(decision.entry.stage)} · ${decision.entry.refCode}` : ''}
        size="sm"
        onClose={() => setDecision(null)}
        onSubmit={submitDecision}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setDecision(null)}>Cancel</button>
            <button type="submit" className={decision?.action === 'approve' ? 'btn-success' : 'btn-danger'} disabled={saving}>
              {saving ? 'Saving...' : decision?.action === 'approve' ? 'Approve' : 'Reject'}
            </button>
          </>
        }
      >
        {decision && (
          <>
            <p style={{ marginTop: 0, fontSize: 14 }}>
              <strong className="text-danger">{lossText(decision.entry)}</strong>
              {reasonOf(decision.entry) && <span className="text-muted"> · {reasonOf(decision.entry)}</span>}
            </p>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Remark{decision.action === 'reject' && <span className="req">*</span>}</label>
              <textarea
                className="form-control" rows="3" value={remark} onChange={e => setRemark(e.target.value)}
                placeholder={decision.action === 'approve' ? 'Optional note, e.g. supplier informed' : 'Why is this not acceptable? What should be checked?'}
                required={decision.action === 'reject'}
                autoFocus
              />
            </div>
          </>
        )}
      </Modal>
    </>
  );
};

// ---- Reports tab ---------------------------------------------------------------
// Three plain reports. Each column: label, value (text, also used for CSV / PDF), optional cell (JSX), align.
// `table` = the few columns shown on screen; `export` = everything for CSV / PDF.
const statusText = (s) => (STATUS_INFO[s] || {}).label || s || '-';
const SIMPLE_REPORTS = {
  losses: {
    title: 'All losses',
    hint: 'Every loss, one line each',
    table: [
      { label: 'When / Where', value: r => `${fmtDate(r.entryDate)} · ${stepTitle(r.stage)}`, cell: r => <><span className="fw-600">{stepTitle(r.stage)}</span><span className="cell-sub">{fmtDate(r.entryDate)}</span></> },
      { label: 'Batch', value: r => r.stockBatchId || r.refCode || '-' },
      { label: 'Lost', value: r => lossText(r), cell: r => <><span className="fw-600 text-danger">{lossText(r)}</span>{reasonOf(r) && <span className="cell-sub">{reasonOf(r)}</span>}</> },
      { label: 'Approval', value: r => statusText(r.approvalStatus), cell: r => <StatusBadge status={r.approvalStatus} /> }
    ],
    export: [
      { label: 'Date', value: r => fmtDate(r.entryDate) },
      { label: 'Where', value: r => stepTitle(r.stage) },
      { label: 'Reference', value: r => r.refCode || '-' },
      { label: 'Product', value: r => r.productName || '-' },
      { label: 'Batch', value: r => r.stockBatchId || '-' },
      { label: 'Expected', value: r => `${fmt(r.expectedQty, 3)} ${unitLabel(r.unit)}` },
      { label: 'Lost', value: r => lossText(r) },
      { label: 'Reason', value: r => reasonOf(r) || '-' },
      { label: 'Recorded by', value: r => r.recordedBy || '-' },
      { label: 'Approval', value: r => statusText(r.approvalStatus) }
    ],
    summary: (rows) => {
      // Totals count only approved losses
      const accepted = rows.filter(r => r.approvalStatus === 'APPROVED');
      const kg = (k) => accepted.filter(r => r.unit !== 'ROLL').reduce((a, r) => a + Math.max(0, Number(r[k]) || 0), 0);
      const waiting = rows.filter(r => r.approvalStatus === 'PENDING').length;
      return [
        ['Losses', rows.length], ['Damaged', `${fmt(kg('wastageQty'), 2)} KG`], ['Weight short', `${fmt(kg('differenceQty'), 2)} KG`],
        ['Approved', accepted.length],
        ...(waiting ? [['Waiting approval (not counted)', waiting]] : [])
      ];
    }
  },
  reasons: {
    endpoint: 'reason-analysis',
    title: 'Why we lose',
    hint: 'Reasons with the most loss',
    table: [
      { label: 'Reason', value: r => r.reason, cell: r => <><span className="fw-600">{r.reason}</span><span className="cell-sub">{r.type === 'Wastage' ? 'Damaged' : 'Weight short'}</span></> },
      { label: 'Times', value: r => r.count, align: 'right' },
      { label: 'Lost', value: r => `${fmt(r.kg, 2)} KG${r.rolls ? ` · ${fmt(r.rolls)} rolls` : ''}`, align: 'right', cell: r => <span className="fw-600 text-danger">{fmt(r.kg, 2)} KG{r.rolls ? ` · ${fmt(r.rolls)} rolls` : ''}</span> },
      // Bar only: longer bar = bigger reason (no % to read)
      { label: '', value: () => '', cell: r => <span className="wr-bar"><span style={{ width: `${Math.min(100, r.sharePct)}%` }} /></span> }
    ],
    export: [
      { label: 'Type', value: r => (r.type === 'Wastage' ? 'Damaged' : 'Weight short') },
      { label: 'Reason', value: r => r.reason },
      { label: 'Times', value: r => r.count },
      { label: 'Lost (KG)', value: r => fmt(r.kg, 3) },
      { label: 'Rolls', value: r => (r.rolls ? fmt(r.rolls) : '-') },
      { label: 'Share', value: r => `${fmt(r.sharePct)}%` }
    ],
    summary: (rows) => [['Reasons', rows.length], ['Total lost', `${fmt(rows.reduce((a, r) => a + (Number(r.kg) || 0), 0), 2)} KG`]]
  },
  batches: {
    endpoint: 'batch-trace',
    title: 'Each batch',
    hint: 'How much each batch lost',
    table: [
      { label: 'Batch', value: r => r.stockBatchId, cell: r => <><span className="fw-600">{r.stockBatchId}</span><span className="cell-sub">{r.productName || '-'}</span></> },
      { label: 'Bought', value: r => `${fmt(r.purchasedKg, 2)} KG`, align: 'right' },
      { label: 'Lost', value: r => `${fmt(r.totalLossKg, 2)} KG (${fmt(r.lossPct)}%)`, align: 'right', cell: r => <><span className="fw-600 text-danger">{fmt(r.totalLossKg, 2)} KG</span><span className="cell-sub">out of {fmt(r.purchasedKg, 2)} KG</span></> },
      { label: 'Damaged / Short', value: r => `${fmt(r.wastageKg, 2)} / ${fmt(r.differenceKg, 2)} KG`, align: 'right' }
    ],
    export: [
      { label: 'Batch', value: r => r.stockBatchId },
      { label: 'Product', value: r => r.productName || '-' },
      { label: 'Bought (KG)', value: r => fmt(r.purchasedKg, 3) },
      { label: 'Damaged (KG)', value: r => fmt(r.wastageKg, 3) },
      { label: 'Weight short (KG)', value: r => fmt(r.differenceKg, 3) },
      { label: 'Total lost (KG)', value: r => fmt(r.totalLossKg, 3) },
      { label: 'Lost %', value: r => `${fmt(r.lossPct)}%` },
      { label: 'Rolls lost', value: r => (r.rolls ? fmt(r.rolls) : '-') }
    ],
    summary: (rows) => [['Batches', rows.length], ['Total lost', `${fmt(rows.reduce((a, r) => a + (Number(r.totalLossKg) || 0), 0), 2)} KG`]]
  },
  members: {
    endpoint: 'member-wise',
    title: 'Each member',
    hint: 'Who entered how much loss',
    table: [
      { label: 'Member', value: r => r.member, cell: r => <><span className="fw-600">{r.member}</span><span className="cell-sub">{r.entries} entries{r.pending ? ` · ${r.pending} waiting` : ''}</span></> },
      { label: 'Lost', value: r => `${fmt(r.lossKg, 2)} KG`, align: 'right', cell: r => <span className="fw-600 text-danger">{fmt(r.lossKg, 2)} KG</span> },
      { label: 'Damaged / Short', value: r => `${fmt(r.wastageKg, 2)} / ${fmt(r.differenceKg, 2)} KG`, align: 'right' },
      { label: 'Main reasons', value: r => r.topReasons || '-' }
    ],
    export: [
      { label: 'Member', value: r => r.member },
      { label: 'Entries', value: r => r.entries },
      { label: 'Damaged (KG)', value: r => fmt(r.wastageKg, 3) },
      { label: 'Weight short (KG)', value: r => fmt(r.differenceKg, 3) },
      { label: 'Total lost (KG)', value: r => fmt(r.lossKg, 3) },
      { label: 'Rolls lost', value: r => (r.rolls ? fmt(r.rolls) : '-') },
      { label: 'Above limit', value: r => r.overLimit },
      { label: 'Main reasons', value: r => r.topReasons || '-' }
    ],
    summary: (rows) => [['Members', rows.length], ['Total lost', `${fmt(rows.reduce((a, r) => a + (Number(r.lossKg) || 0), 0), 2)} KG`]]
  },
  rates: {
    endpoint: 'rate-loss',
    title: 'Loss value (Rs)',
    hint: 'Loss value per purchase rate',
    table: [
      { label: 'Purchase rate', value: r => `₹${fmt(r.rate, 2)} / KG`, cell: r => <><span className="fw-600">₹{fmt(r.rate, 2)} / KG</span><span className="cell-sub">{r.batchCount} {r.batchCount === 1 ? 'batch' : 'batches'}</span></> },
      { label: 'Lost', value: r => `${fmt(r.wastageKg + r.differenceKg, 2)} KG`, align: 'right' },
      { label: 'Loss value', value: r => `₹${fmt(r.totalValue, 2)}`, align: 'right', cell: r => <><span className="fw-600 text-danger">₹{fmt(r.totalValue, 2)}</span><span className="cell-sub">damaged ₹{fmt(r.wastageValue, 2)}</span></> }
    ],
    export: [
      { label: 'Purchase rate (Rs/KG)', value: r => fmt(r.rate, 2) },
      { label: 'Batches', value: r => r.batches || '-' },
      { label: 'Damaged (KG)', value: r => fmt(r.wastageKg, 3) },
      { label: 'Weight short (KG)', value: r => fmt(r.differenceKg, 3) },
      { label: 'Damaged value (Rs)', value: r => fmt(r.wastageValue, 2) },
      { label: 'Short value (Rs)', value: r => fmt(r.differenceValue, 2) },
      { label: 'Total value (Rs)', value: r => fmt(r.totalValue, 2) }
    ],
    summary: (rows) => [['Rates', rows.length], ['Total loss value', `Rs ${fmt(rows.reduce((a, r) => a + (Number(r.totalValue) || 0), 0), 2)}`]]
  },
  days: {
    endpoint: 'date-wise',
    title: 'Each day',
    hint: 'Loss per day',
    table: [
      { label: 'Date', value: r => fmtDate(r.date), cell: r => <><span className="fw-600">{fmtDate(r.date)}</span><span className="cell-sub">{r.entries} entries</span></> },
      { label: 'Lost', value: r => `${fmt(r.lossKg, 2)} KG`, align: 'right', cell: r => <span className="fw-600 text-danger">{fmt(r.lossKg, 2)} KG</span> },
      { label: 'Damaged / Short', value: r => `${fmt(r.wastageKg, 2)} / ${fmt(r.differenceKg, 2)} KG`, align: 'right' }
    ],
    export: [
      { label: 'Date', value: r => fmtDate(r.date) },
      { label: 'Entries', value: r => r.entries },
      { label: 'Damaged (KG)', value: r => fmt(r.wastageKg, 3) },
      { label: 'Weight short (KG)', value: r => fmt(r.differenceKg, 3) },
      { label: 'Total lost (KG)', value: r => fmt(r.lossKg, 3) },
      { label: 'Rolls lost', value: r => (r.rolls ? fmt(r.rolls) : '-') }
    ],
    summary: (rows) => [['Days', rows.length], ['Total lost', `${fmt(rows.reduce((a, r) => a + (Number(r.lossKg) || 0), 0), 2)} KG`]]
  },
  runs: {
    endpoint: 'run-wise',
    title: 'Each machine run',
    hint: 'Waste per run and per roll',
    table: [
      { label: 'Run', value: r => `${r.runId} · Machine ${r.machine}`, cell: r => <><span className="fw-600">{r.runId}</span><span className="cell-sub">{String(r.machine || '').startsWith('Machine') ? r.machine : `Machine ${r.machine}`} · {fmtDate(r.date)}</span></> },
      { label: 'Batch', value: r => r.stockBatchId || '-' },
      { label: 'Waste', value: r => `${fmt(r.wastageKg, 2)} KG (${fmt(r.wastagePct)}%)`, align: 'right', cell: r => <><span className="fw-600 text-danger">{fmt(r.wastageKg, 2)} KG</span><span className="cell-sub">{fmt(r.wastagePct)}% of {fmt(r.rawKg, 2)} KG</span></> },
      { label: 'Per roll', value: r => (r.rolls ? `${fmt(r.wastePerRollKg, 3)} KG × ${r.rolls}` : '-'), align: 'right' }
    ],
    export: [
      { label: 'Run', value: r => r.runId },
      { label: 'Machine', value: r => r.machine },
      { label: 'Date', value: r => fmtDate(r.date) },
      { label: 'Operator', value: r => r.operator || '-' },
      { label: 'Batch', value: r => r.stockBatchId || '-' },
      { label: 'Raw used (KG)', value: r => fmt(r.rawKg, 3) },
      { label: 'Ready theli', value: r => r.readyTheli },
      { label: 'Rolls', value: r => r.rolls },
      { label: 'Damaged (KG)', value: r => fmt(r.wastageKg, 3) },
      { label: 'Weight short (KG)', value: r => fmt(r.differenceKg, 3) },
      { label: 'Waste %', value: r => `${fmt(r.wastagePct)}%` },
      { label: 'Waste per roll (KG)', value: r => fmt(r.wastePerRollKg, 3) },
      { label: 'Reason', value: r => r.reason || '-' }
    ],
    summary: (rows) => [['Runs', rows.length], ['Total waste', `${fmt(rows.reduce((a, r) => a + (Number(r.wastageKg) || 0), 0), 2)} KG`]]
  }
};

const ReportsTab = ({ config }) => {
  const [type, setType] = useState('losses');
  const [period, setPeriod] = useState('month');
  const [customFrom, setCustomFrom] = useState(() => { const d = new Date(); d.setDate(1); return d; });
  const [customTo, setCustomTo] = useState(new Date());
  const { from, to } = period === 'custom' ? { from: customFrom, to: customTo } : periodRange(period);
  const [product, setProduct] = useState('');
  const [filterOptions, setFilterOptions] = useState({ products: [] });
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [viewRow, setViewRow] = useState(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    axios.get(`${API}/loss/filters`).then(res => setFilterOptions(res.data)).catch(() => {});
  }, []);

  const query = useMemo(() => {
    const p = new URLSearchParams();
    if (from) p.set('from', toYmd(from));
    if (to) p.set('to', toYmd(to));
    if (product) p.set('product', product);
    return p.toString();
  }, [from, to, product]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (type === 'losses') {
        const res = await axios.get(`${API}/loss/entries?${query}`);
        setRows((res.data || []).filter(e => e.wastageQty > 0 || e.differenceQty !== 0));
      } else {
        const res = await axios.get(`${API}/loss/reports/${SIMPLE_REPORTS[type].endpoint}?${query}`);
        setRows(res.data.rows || []);
      }
    } catch (err) {
      setRows([]);
      console.error(apiErrorText(err));
    }
    setLoading(false);
  }, [type, query]);

  useEffect(() => { load(); }, [load]);

  const report = SIMPLE_REPORTS[type];
  // Search over every column of the report (date, where, batch, product, reason, who, approval...)
  const term = search.trim().toLowerCase();
  const shownRows = term
    ? rows.filter(r => report.export.some(c => String(c.value(r) ?? '').toLowerCase().includes(term)))
    : rows;
  const summary = report.summary(shownRows);
  const pager = usePagination(shownRows, 15, `${type}|${query}|${term}`);
  const periodText = `${rangeText(from, to)} · ${product || 'All products'}`;
  const fileBase = `${report.title.replace(/[^a-z0-9]+/gi, '_')}_${toYmd(new Date())}`;
  const productOptions = [{ label: 'All products', value: '' }, ...(filterOptions.products || []).map(p => ({ label: p, value: p }))];

  return (
    <>
      <div className="wr-picker">
        {Object.entries(SIMPLE_REPORTS).map(([key, r]) => (
          <button key={key} type="button" className={`wr-pill ${type === key ? 'on' : ''}`} onClick={() => setType(key)}>
            <span className="wr-pill-title">{r.title}</span>
            <span className="wr-pill-hint">{r.hint}</span>
          </button>
        ))}
      </div>

      <div className="filter-bar wp-filters">
        <input
          type="text"
          className="search-input filter-grow"
          placeholder={type === 'reasons' ? 'Search reason...' : type === 'batches' ? 'Search batch, product...' : 'Search batch, product, reason, person...'}
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <PeriodSwitch value={period} onChange={setPeriod} withCustom />
        {period === 'custom' && (
          <div className="wp-dates">
            <CustomDatePicker value={customFrom} onChange={setCustomFrom} placeholder="From date" />
            <CustomDatePicker value={customTo} onChange={setCustomTo} placeholder="To date" alignRight />
          </div>
        )}
        <div className="filter-item" style={{ minWidth: 170 }}>
          <CustomDropdown options={productOptions} value={product} onChange={opt => setProduct(opt.value)} placeholder="All products" />
        </div>
        <div className="wp-export">
          <button
            type="button" className="btn-primary" disabled={!shownRows.length}
            onClick={() => generateTableReport({
              title: report.title, subtitle: term ? `${periodText} · search "${search.trim()}"` : periodText, columns: report.export,
              rows: shownRows.map(r => report.export.map(c => String(c.value(r)))),
              summary, fileName: `${fileBase}.pdf`
            })}
          >
            <FileText size={16} /> Download PDF
          </button>
          <button type="button" className="btn-outline" onClick={() => downloadCsv(`${fileBase}.csv`, report.export, shownRows)} disabled={!shownRows.length}>
            <Download size={16} /> Excel (CSV)
          </button>
        </div>
      </div>

      <div className="wd-summary">
        {summary.map(([label, value]) => (
          <div key={label} className="wd-summary-item"><span>{label}</span><strong>{value}</strong></div>
        ))}
      </div>

      <div className="table-card">
        <table className="data-table wd-report-table">
          <thead>
            <tr>{report.table.map(c => <th key={c.label} style={c.align === 'right' ? { textAlign: 'right' } : undefined}>{c.label}</th>)}</tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={report.table.length} className="cell-empty">Loading...</td></tr>
            ) : !shownRows.length ? (
              <tr><td colSpan={report.table.length} className="cell-empty">{rows.length ? `Nothing matches "${search.trim()}".` : 'Nothing lost in this period.'}</td></tr>
            ) : pager.pageItems.map((r, i) => (
              <tr
                key={r._id || `${r.stockBatchId || r.reason}-${r.type || ''}-${i}`}
                className={type === 'losses' ? 'wr-click' : ''}
                onClick={type === 'losses' ? () => setViewRow(r) : undefined}
                title={type === 'losses' ? 'See details' : undefined}
              >
                {report.table.map((c, ci) => (
                  <td key={c.label} data-label={c.label} className={ci === 0 ? 'cell-primary' : undefined} style={c.align === 'right' ? { textAlign: 'right' } : undefined}>
                    {c.cell ? c.cell(r) : c.value(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination currentPage={pager.page} totalPages={pager.totalPages} onPageChange={pager.setPage} />

      <EntryDetailModal entry={viewRow} config={config} onClose={() => setViewRow(null)} />
    </>
  );
};

// ---- Summary tab ---------------------------------------------------------------
// Plain wording for each stage: what happens there
const STEP_TEXT = {
  PURCHASE_RECEIVE: { title: 'Supplier → Shop', what: 'Ordered from the supplier, counted at the shop godown' },
  GODOWN_TRANSFER: { title: 'Shop → Packaging', what: 'Sent from the shop, counted at the packaging unit' },
  MACHINE_PRODUCTION: { title: 'Machine packing', what: 'Raw material in the machine, ready packets out' },
  DISPATCH: { title: 'Loading for store', what: 'Taken from ready stock, loaded in the tempo' },
  STORE_RECEIVE: { title: 'Reached store', what: 'Counted at the store' }
};
const stepTitle = (key) => STEP_TEXT[key]?.title || key;

// Colour per stage
const STEP_COLORS = ['#ef4444', '#f97316', '#eab308', '#8b5cf6', '#ec4899'];

// "2 KG damaged + 1 KG short" for one entry
const lossText = (e) => {
  const u = unitLabel(e.unit);
  const parts = [];
  if (e.wastageQty > 0) parts.push(`${fmt(e.wastageQty)} ${u} damaged`);
  if (e.differenceQty > 0) parts.push(`${fmt(e.differenceQty)} ${u} short`);
  if (e.differenceQty < 0) parts.push(`${fmt(-e.differenceQty)} ${u} extra`);
  return parts.join(' + ') || 'No loss';
};
const reasonOf = (e) => [
  e.wastageQty > 0 && reasonText(e.wastageReason, e.wastageNote),
  e.differenceQty !== 0 && reasonText(e.differenceReason, e.differenceNote)
].filter(Boolean).join(' · ');

const SummaryTab = ({ config, onOpenApprovals }) => {
  const [period, setPeriod] = useState('month');
  const [product, setProduct] = useState('');
  const [data, setData] = useState(null);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [viewStep, setViewStep] = useState(null);
  const [viewEntry, setViewEntry] = useState(null);

  // Only the latest request may update the tab (dev mode runs effects twice; period can change mid-request)
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setFailed(false);
    const { from, to } = periodRange(period);
    const p = new URLSearchParams();
    if (from) p.set('from', toYmd(from));
    if (to) p.set('to', toYmd(to));
    const url = `${API}/loss/reports/product-stages?${p.toString()}`;
    try {
      // Retry once after a short pause (server restarting / first request dropped)
      const [stagesRes, entriesRes] = await Promise.all([
        axios.get(url).catch(() => new Promise(r => setTimeout(r, 1500)).then(() => axios.get(url))),
        axios.get(`${API}/loss/entries?${p.toString()}`).catch(() => ({ data: [] }))
      ]);
      if (id !== requestId.current) return;
      setData(stagesRes.data);
      setEntries(entriesRes.data || []);
    } catch (err) {
      if (id !== requestId.current) return;
      console.error(apiErrorText(err));
      setData(null);
      setFailed(true);
    }
    setLoading(false);
  }, [period]);

  useEffect(() => { load(); }, [load]);

  const rows = data?.rows || [];
  const selected = product ? rows.find(r => r.productName === product) : data?.totals?.all;
  const hasData = selected && selected.stages.some(s => s.entries > 0);
  const name = product || 'all products';
  const maxLoss = hasData ? Math.max(...selected.stages.map(s => Math.max(0, s.lossKg)), 0) : 0;
  const pending = hasData ? selected.stages.reduce((a, s) => a + (s.pending || 0), 0) : 0;
  const latest = entries
    .filter(e => (!product || e.productName === product) && (e.wastageQty > 0 || e.differenceQty !== 0))
    .slice(0, 10);

  return (
    <>
      {/* Pick product + period */}
      <div className="wp-bar card">
        <div className="wp-product">
          <CustomDropdown
            options={[{ label: 'All products', value: '' }, ...rows.map(r => ({ label: r.productName, value: r.productName }))]}
            value={product}
            onChange={opt => setProduct(opt.value)}
            placeholder="All products"
          />
        </div>
        <PeriodSwitch value={period} onChange={setPeriod} />
        <span className="wp-range">{rangeText(periodRange(period).from, periodRange(period).to)}</span>
      </div>

      {loading ? (
        <div className="card card-body text-muted">Loading...</div>
      ) : failed ? (
        <div className="card card-body wj-empty">
          <AlertTriangle size={28} />
          <p className="fw-600">Could not load the waste data</p>
          <p className="text-muted">The server did not answer. Check that the backend is running, then try again.</p>
          <button type="button" className="btn-primary" style={{ marginTop: 8 }} onClick={load}><RefreshCw size={16} /> Try again</button>
        </div>
      ) : !hasData ? (
        <div className="card card-body wj-empty">
          <CheckCircle size={28} />
          <p className="fw-600">Nothing lost for {name} in this period</p>
          <p className="text-muted">Losses show here after purchases, transfers, machine runs and dispatches are saved.</p>
        </div>
      ) : (
        <>
          {/* Three numbers */}
          <div className="ws-cards">
            <div className="ws-card lost">
              <span className="ws-card-label">Total lost</span>
              <strong>{fmt(selected.lossKg, 2)} KG</strong>
              <span className="ws-card-sub">{selected.purchasedKg > 0 ? `out of ${fmt(selected.purchasedKg, 2)} KG bought` : name}</span>
              {pending > 0 && <span className="ws-card-sub">{pending} waiting approval, not counted yet</span>}
            </div>
            <div className="ws-card damaged">
              <span className="ws-card-label"><Trash2 size={14} /> Damaged</span>
              <strong>{fmt(selected.wastageKg, 2)} KG</strong>
              <span className="ws-card-sub">broken, spilled, thrown</span>
            </div>
            <div className="ws-card short">
              <span className="ws-card-label"><Scale size={14} /> Weight short</span>
              <strong>{fmt(selected.differenceKg, 2)} KG</strong>
              <span className="ws-card-sub">less on scale or count</span>
            </div>
            <button type="button" className={`ws-card approve ${pending > 0 ? 'has' : ''}`} onClick={onOpenApprovals}>
              <span className="ws-card-label"><ShieldAlert size={14} /> To approve</span>
              <strong>{pending}</strong>
              <span className="ws-card-sub">{pending > 0 ? 'tap to check' : 'nothing waiting'}</span>
            </button>
          </div>

          {/* Where it was lost */}
          <div className="card ws-steps">
            <h3 className="card-title">Where was it lost?</h3>
            {selected.stages.map((s, i) => {
              const lost = Math.max(0, s.lossKg);
              return (
                <button
                  key={s.stage}
                  type="button"
                  className={`ws-step ${s.entries === 0 ? 'empty' : ''}`}
                  onClick={() => s.lossKg !== 0 && setViewStep(s)}
                  disabled={s.lossKg === 0}
                >
                  <span className="ws-step-no" style={{ background: s.entries === 0 ? 'var(--color-border-strong)' : STEP_COLORS[i] }}>{s.stageNo}</span>
                  <span className="ws-step-name">
                    {stepTitle(s.stage)}
                  </span>
                  <span className="ws-step-bar">
                    {lost > 0 && <span style={{ width: `${maxLoss > 0 ? (lost / maxLoss) * 100 : 0}%`, background: STEP_COLORS[i] }} />}
                  </span>
                  <span className={`ws-step-kg ${lost > 0 ? 'bad' : ''}`}>
                    {s.entries === 0 ? 'no entries' : lost > 0 ? `−${fmt(lost, 2)} KG` : <><CheckCircle size={13} /> nothing lost</>}
                  </span>
                </button>
              );
            })}
            <p className="ws-hint">Tap a step to see the reasons.</p>
          </div>

          {/* Latest losses in plain sentences */}
          <div className="card ws-latest">
            <h3 className="card-title">Latest losses</h3>
            {latest.length === 0 ? <p className="text-muted">No losses in this period.</p> : (
              <ul className="ws-list">
                {latest.map(e => (
                  <li key={e._id}>
                    <button type="button" className="ws-item" onClick={() => setViewEntry(e)}>
                      <span className="ws-item-main">
                        <span className="fw-600">{stepTitle(e.stage)} · {e.stockBatchId || e.refCode}</span>
                        <span className="cell-sub">{fmtDate(e.entryDate)}{reasonOf(e) ? ` · ${reasonOf(e)}` : ''}</span>
                      </span>
                      <span className="ws-item-right">
                        <span className="ws-item-loss">{lossText(e)}</span>
                        {e.approvalStatus === 'PENDING' && <span className="badge badge-warning">Needs approval</span>}
                        {e.approvalStatus === 'REJECTED' && <span className="badge badge-danger">Rejected</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      {viewStep && (
        <Modal
          isOpen
          title={`${viewStep.stageNo}. ${stepTitle(viewStep.stage)}`}
          subtitle={`${name} · ${STEP_TEXT[viewStep.stage]?.what || viewStep.flow}`}
          size="md"
          onClose={() => setViewStep(null)}
          footer={<button type="button" className="btn-secondary" onClick={() => setViewStep(null)}>Close</button>}
        >
          <div className="wd-detail-grid">
            <DetailItem label="Came in">{fmt(viewStep.expectedKg, 2)} KG</DetailItem>
            <DetailItem label="Went ahead">{fmt(viewStep.expectedKg - viewStep.lossKg, 2)} KG</DetailItem>
            <DetailItem label="Lost">{fmt(viewStep.lossKg, 2)} KG</DetailItem>
          </div>
          <div className="wd-detail-boxes">
            {[
              { kind: 'wastage', title: 'Damaged', icon: Trash2, kg: viewStep.wastageKg, pct: viewStep.wastagePct, limit: viewStep.limitWastagePct, reasons: viewStep.wastageReasons },
              { kind: 'difference', title: 'Weight short', icon: Scale, kg: viewStep.differenceKg, pct: viewStep.differencePct, limit: viewStep.limitDifferencePct, reasons: viewStep.differenceReasons }
            ].map(p => (
              <div key={p.kind} className={`wd-detail-box ${p.kind}`}>
                <p className="wd-detail-box-head"><p.icon size={14} /> {p.title}</p>
                <p className="wd-detail-box-qty">{fmt(p.kg, 2)} <span>KG</span></p>
                {p.reasons.length === 0 ? <p className="wd-detail-box-reason">None</p> : (
                  <ul className="wj-reasons">
                    {p.reasons.map(r => <li key={r.reason}><span className={`wd-dot ${p.kind}`} /> {r.reason} <strong>{fmt(r.kg, 2)} KG</strong></li>)}
                  </ul>
                )}
              </div>
            ))}
          </div>
          {viewStep.pending > 0 && <p className="wj-warn"><AlertTriangle size={13} /> {viewStep.pending} entr{viewStep.pending === 1 ? 'y' : 'ies'} waiting for approval</p>}
        </Modal>
      )}

      <EntryDetailModal
        entry={viewEntry}
        config={config}
        onClose={() => setViewEntry(null)}
        footer={viewEntry && (
          <>
            <button type="button" className="btn-secondary" onClick={() => setViewEntry(null)}>Close</button>
            {viewEntry.approvalStatus === 'PENDING' && (
              <button type="button" className="btn-primary" onClick={() => { setViewEntry(null); onOpenApprovals(); }}>
                <ShieldAlert size={16} /> Approve / Reject
              </button>
            )}
          </>
        )}
      />

      {/* Compare products */}
      {!loading && rows.length > 1 && (
        <div className="table-card" style={{ marginTop: 20 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th style={{ textAlign: 'right' }}>Bought</th>
                <th style={{ textAlign: 'right' }}>Lost</th>
                <th>Lost most at</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => {
                const top = [...r.stages].sort((a, b) => b.lossKg - a.lossKg)[0];
                return (
                  <tr key={r.productName} className={r.productName === product ? 'wd-row-active' : ''} style={{ cursor: 'pointer' }} onClick={() => setProduct(r.productName)} title="Show this product">
                    <td data-label="Product" className="cell-primary">{r.productName}</td>
                    <td data-label="Bought" style={{ textAlign: 'right' }}>{fmt(r.purchasedKg, 2)} KG</td>
                    <td data-label="Lost" style={{ textAlign: 'right' }}>
                      <span className="fw-600 text-danger">{fmt(r.lossKg, 2)} KG</span>
                    </td>
                    <td data-label="Lost most at">{top && top.lossKg > 0 ? `${stepTitle(top.stage)} (${fmt(top.lossKg, 2)} KG)` : '-'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
};

// ---- Page ----------------------------------------------------------------------
const WasteDifference = () => {
  const config = useLossConfig();
  const [tab, setTab] = useState('product');
  const [pendingCount, setPendingCount] = useState(0);
  const [loadError, setLoadError] = useState('');

  // Only the latest request may set the banner (dev mode fires this twice on open)
  const pendingRequest = useRef(0);

  const loadPending = useCallback(async () => {
    const id = ++pendingRequest.current;
    const url = `${API}/loss/pending-count`;
    try {
      const res = await axios.get(url).catch(() => new Promise(r => setTimeout(r, 1500)).then(() => axios.get(url)));
      if (id !== pendingRequest.current) return;
      setPendingCount(res.data.count);
      setLoadError('');
      window.dispatchEvent(new Event('loss-pending-changed'));
    } catch (err) {
      if (id !== pendingRequest.current) return;
      setLoadError(apiErrorText(err));
    }
  }, []);

  useEffect(() => { loadPending(); }, [loadPending]);

  return (
    <main className="page">
      <PageHeader title="Waste & Difference" subtitle="How much was lost, where, and why" />

      {loadError && <div className="alert alert-error" style={{ marginBottom: 16 }}>{loadError}</div>}

      {pendingCount > 0 && tab !== 'approvals' && (
        <button type="button" className="alert alert-warning wj-pending" onClick={() => setTab('approvals')}>
          <AlertTriangle size={16} />
          <span><strong>{pendingCount} loss{pendingCount === 1 ? '' : 'es'}</strong> waiting for your check.</span>
          <span className="wj-pending-go">Check <ArrowRight size={15} /></span>
        </button>
      )}

      <div className="tabs">
        <button className={`tab ${tab === 'product' ? 'active' : ''}`} onClick={() => setTab('product')} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Package size={16} /> Summary
        </button>
        <button className={`tab ${tab === 'approvals' ? 'active' : ''}`} onClick={() => setTab('approvals')} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <ShieldAlert size={16} /> Approve {pendingCount > 0 && <span className="tab-count">{pendingCount}</span>}
        </button>
        <button className={`tab ${tab === 'reports' ? 'active' : ''}`} onClick={() => setTab('reports')} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <BarChart3 size={16} /> Reports
        </button>
      </div>

      {tab === 'product' && <SummaryTab config={config} onOpenApprovals={() => setTab('approvals')} />}
      {tab === 'approvals' && <ApprovalsTab config={config} onChanged={loadPending} />}
      {tab === 'reports' && <ReportsTab config={config} />}
    </main>
  );
};

export default WasteDifference;
