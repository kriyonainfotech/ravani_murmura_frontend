import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { Eye } from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import Modal from '../components/common/Modal';
import CustomDropdown from '../components/common/CustomDropdown';
import Pagination from '../components/common/Pagination';

const API = import.meta.env.VITE_API_URL;

const ACTION_BADGE = {
  CREATE: { label: 'Created', cls: 'badge-success' },
  UPDATE: { label: 'Edited', cls: 'badge-info' },
  DELETE: { label: 'Deleted', cls: 'badge-danger' }
};

// Friendly names for the collections
const NAMES = {
  Purchase: 'Purchase', Stock: 'Stock batch', PackagingRequest: 'Send to packaging', MachineRun: 'Machine run',
  ReadyStock: 'Ready stock', PackagingDispatch: 'Dispatch', ShopStock: 'Store stock', Sale: 'Sale',
  LossEntry: 'Waste / difference', LossSetting: 'Waste settings', ProductSetting: 'Product setting',
  Payment: 'Payment', Expense: 'Expense', Account: 'Account', Machine: 'Machine', Store: 'Store login',
  PackagingPanel: 'Packaging login', User: 'Admin login'
};
const nameOf = (c) => NAMES[c] || c;

const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-');

const show = (v) => {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'object') return JSON.stringify(v);
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return fmtDateTime(v);
  return String(v);
};

// Photos are huge base64 strings: never print them
const tidy = (field, v) => (field === 'photo' && v ? '(photo)' : show(v));

const AuditLog = () => {
  const [logs, setLogs] = useState([]);
  const [collections, setCollections] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState('UPDATE');
  const [collection, setCollection] = useState('');
  const [search, setSearch] = useState('');
  const [view, setView] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams({ page: String(page), limit: '30' });
      if (action) p.set('action', action);
      if (collection) p.set('collection', collection);
      if (search.trim()) p.set('search', search.trim());
      const res = await axios.get(`${API}/audit?${p.toString()}`);
      setLogs(res.data.logs || []);
      setPages(res.data.pages || 1);
      setTotal(res.data.total || 0);
      setCollections(res.data.collections || []);
    } catch (err) {
      setLogs([]);
      console.error(err);
    }
    setLoading(false);
  }, [page, action, collection, search]);

  useEffect(() => {
    const t = setTimeout(load, 250); // wait for typing to stop
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => { setPage(1); }, [action, collection, search]);

  return (
    <main className="page">
      <PageHeader title="Audit Log" subtitle="Every change made in the app: old value, new value, who and when. Entries here can never be edited or deleted." />

      <div className="filter-bar" style={{ alignItems: 'flex-end' }}>
        <div className="filter-grow">
          <label className="form-label">Search</label>
          <input type="text" className="search-input" placeholder="Bill no, batch, person, field..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <div className="filter-item">
          <label className="form-label">Action</label>
          <CustomDropdown
            options={[{ value: '', label: 'All actions' }, { value: 'UPDATE', label: 'Edited' }, { value: 'DELETE', label: 'Deleted' }, { value: 'CREATE', label: 'Created' }]}
            value={action} onChange={opt => setAction(opt.value)} placeholder="All actions"
          />
        </div>
        <div className="filter-item">
          <label className="form-label">Record</label>
          <CustomDropdown
            options={[{ value: '', label: 'All records' }, ...collections.map(c => ({ value: c, label: nameOf(c) }))]}
            value={collection} onChange={opt => setCollection(opt.value)} placeholder="All records"
          />
        </div>
      </div>

      <div className="table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>When</th>
              <th>Who</th>
              <th>Action</th>
              <th>Record</th>
              <th>What changed</th>
              <th className="text-center">View</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="6" className="cell-empty">Loading...</td></tr>
            ) : logs.length === 0 ? (
              <tr><td colSpan="6" className="cell-empty">No changes found.</td></tr>
            ) : logs.map(l => (
              <tr key={l._id}>
                <td data-label="When">{fmtDateTime(l.at)}</td>
                <td data-label="Who" className="cell-primary">
                  {l.byName || '-'}
                  <span className="cell-sub" style={{ fontWeight: 400 }}>{(l.byRole || '').replace('_', ' ')}</span>
                </td>
                <td data-label="Action"><span className={`badge ${ACTION_BADGE[l.action]?.cls || 'badge-neutral'}`}>{ACTION_BADGE[l.action]?.label || l.action}</span></td>
                <td data-label="Record">
                  {nameOf(l.collectionName)}
                  {l.docCode && <span className="cell-sub">{l.docCode}</span>}
                </td>
                <td data-label="What changed">
                  {l.action === 'UPDATE'
                    ? (l.changes || []).slice(0, 3).map(c => c.field).join(', ') + ((l.changes || []).length > 3 ? ` +${l.changes.length - 3}` : '')
                    : l.action === 'DELETE' ? 'Whole record removed' : 'New record'}
                </td>
                <td data-label="View" className="cell-actions text-center">
                  <button type="button" className="icon-btn view" title="See old and new values" onClick={() => setView(l)}><Eye size={16} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-muted" style={{ fontSize: 12 }}>{total} changes</p>
      <Pagination currentPage={page} totalPages={pages} onPageChange={setPage} />

      <Modal
        isOpen={!!view}
        title={view ? `${ACTION_BADGE[view.action]?.label || view.action} · ${nameOf(view.collectionName)} ${view.docCode || ''}` : ''}
        subtitle={view ? `${view.byName || '-'} · ${fmtDateTime(view.at)}` : ''}
        size="lg"
        onClose={() => setView(null)}
        footer={<button type="button" className="btn-secondary" onClick={() => setView(null)}>Close</button>}
      >
        {view?.action === 'UPDATE' && (
          <div className="table-card" style={{ marginBottom: 0 }}>
            <table className="data-table">
              <thead><tr><th>Field</th><th>Old value</th><th>New value</th></tr></thead>
              <tbody>
                {(view.changes || []).map(c => (
                  <tr key={c.field}>
                    <td data-label="Field" className="cell-primary">{c.field}</td>
                    <td data-label="Old value" className="text-danger" style={{ wordBreak: 'break-word' }}>{tidy(c.field, c.oldValue)}</td>
                    <td data-label="New value" style={{ wordBreak: 'break-word', color: 'var(--color-success-text)' }}>{tidy(c.field, c.newValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {view?.action === 'DELETE' && view.snapshot && (
          <div className="table-card" style={{ marginBottom: 0 }}>
            <table className="data-table">
              <thead><tr><th>Field</th><th>Value before delete</th></tr></thead>
              <tbody>
                {Object.entries(view.snapshot).filter(([k]) => !['_id', '__v', 'createdAt', 'updatedAt'].includes(k)).map(([k, v]) => (
                  <tr key={k}>
                    <td data-label="Field" className="cell-primary">{k}</td>
                    <td data-label="Value" style={{ wordBreak: 'break-word' }}>{tidy(k, v)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {view?.action === 'CREATE' && <p className="text-muted">New record created.</p>}
        {view?.path && <p className="cell-sub" style={{ marginTop: 10 }}>{view.path}</p>}
      </Modal>
    </main>
  );
};

export default AuditLog;
