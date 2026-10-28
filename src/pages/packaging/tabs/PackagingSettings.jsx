import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { Plus, Edit, Trash2, Settings2, Check, Activity, PauseCircle, Power } from 'lucide-react';
import Modal from '../../../components/common/Modal';
import PageHeader from '../../../components/common/PageHeader';
import './PackagingSettings.css';
import { isSuperAdmin } from '../../../utils/sessionGuard';

const API = import.meta.env.VITE_API_URL;

const fmtNum = (n) => {
  const v = Number(n) || 0;
  return Number.isInteger(v) ? v.toLocaleString('en-IN') : v.toLocaleString('en-IN', { maximumFractionDigits: 2 });
};

const emptyForm = { code: '', name: '', description: '', isActive: true };

const PackagingSettings = () => {
  const [machines, setMachines] = useState([]);
  const [activeRuns, setActiveRuns] = useState([]);
  const [historyRuns, setHistoryRuns] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const user = JSON.parse(localStorage.getItem('user') || '{}');

  const fetchAll = async () => {
    try {
      const [m, a, h] = await Promise.all([
        axios.get(`${API}/machines`),
        axios.get(`${API}/machine/active`),
        axios.get(`${API}/machine/history`),
      ]);
      setMachines(m.data || []);
      setActiveRuns(a.data || []);
      setHistoryRuns(h.data || []);
    } catch (err) {
      console.error(err);
      alert(err.response?.status === 404
        ? 'Machine settings are not available yet. Please restart the backend server.'
        : 'Failed to load machines');
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const nextCode = useMemo(() => {
    const nums = machines.map(m => parseInt(m.code, 10)).filter(n => !Number.isNaN(n));
    return String(nums.length ? Math.max(...nums) + 1 : 1);
  }, [machines]);

  const statsFor = (code) => {
    const runs = historyRuns.filter(r => String(r.machineNumber) === String(code) && r.status === 'COMPLETED');
    return {
      runs: runs.length,
      packedKg: runs.reduce((a, r) => a + (Number(r.readyWeightKg) || 0), 0),
      active: activeRuns.find(r => String(r.machineNumber) === String(code)),
    };
  };

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm, code: nextCode, name: `Machine ${nextCode}` });
    setShowModal(true);
  };

  const openEdit = (m) => {
    setEditing(m);
    setForm({ code: m.code, name: m.name, description: m.description || '', isActive: m.isActive });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await axios.put(`${API}/machines/${editing._id}`, form);
      } else {
        await axios.post(`${API}/machines`, { ...form, panelId: user.role === 'packaging' ? user.id : undefined, createdBy: user.name || user.email });
      }
      setShowModal(false);
      fetchAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Error saving machine');
    }
    setSaving(false);
  };

  const toggleActive = async (m) => {
    try {
      await axios.put(`${API}/machines/${m._id}`, { isActive: !m.isActive });
      fetchAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Error updating machine');
    }
  };

  const handleDelete = async (m) => {
    if (!window.confirm(`Delete ${m.name}? Past runs on this machine stay in the history.`)) return;
    try {
      await axios.delete(`${API}/machines/${m._id}`);
      fetchAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Error deleting machine');
    }
  };

  const usedInRuns = editing && historyRuns.concat(activeRuns).some(r => String(r.machineNumber) === String(editing.code));
  const activeCount = machines.filter(m => m.isActive).length;

  return (
    <main className="page">
      <PageHeader title="Settings" subtitle="Set up the packaging machines used in Machine Operation">
        <button className="btn-primary" onClick={openCreate}>
          <Plus size={16} /> Add Machine
        </button>
      </PageHeader>

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Packaging Machines</h2>
            <p className="page-subtitle" style={{ marginTop: 2 }}>
              {machines.length} machine{machines.length !== 1 ? 's' : ''} · {activeCount} turned on · only machines that are on can be started
            </p>
          </div>
        </div>

        <div className="ps-grid">
          {loading && <div className="empty-state">Loading machines...</div>}
          {!loading && machines.length === 0 && (
            <div className="empty-state">No machines yet. Click "Add Machine" to create one.</div>
          )}
          {machines.map(m => {
            const st = statsFor(m.code);
            const state = !m.isActive
              ? { label: 'Turned off', cls: 'badge-neutral', icon: <Power size={13} /> }
              : st.active?.status === 'PAUSED'
                ? { label: 'Paused', cls: 'badge-info', icon: <PauseCircle size={13} /> }
                : st.active
                  ? { label: 'Running', cls: 'badge-warning', icon: <Activity size={13} /> }
                  : { label: 'Idle', cls: 'badge-success', icon: <Check size={13} /> };
            return (
              <div key={m._id} className={`ps-machine ${m.isActive ? '' : 'off'}`}>
                <div className="ps-machine-head">
                  <span className="ps-machine-icon"><Settings2 size={20} /></span>
                  <div className="ps-machine-title">
                    <span className="ps-machine-name">{m.name}</span>
                    <span className="cell-sub">Machine No. {m.code}</span>
                  </div>
                  <span className={`badge ${state.cls}`}>{state.icon} {state.label}</span>
                </div>

                {m.description && <p className="ps-machine-desc">{m.description}</p>}

                <div className="ps-machine-stats">
                  <div><span className="detail-label">Completed runs</span><strong>{st.runs}</strong></div>
                  <div><span className="detail-label">Total packed</span><strong>{fmtNum(st.packedKg)} KG</strong></div>
                </div>

                <div className="ps-machine-foot">
                  <label className="ps-switch-label">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={!!m.isActive}
                      className={`switch ${m.isActive ? 'on' : ''}`}
                      onClick={() => toggleActive(m)}
                      title={m.isActive ? 'Turn off (cannot be started)' : 'Turn on'}
                    >
                      <span />
                    </button>
                    <span>{m.isActive ? 'On' : 'Off'}</span>
                  </label>
                  <div className="action-group">
                    <button className="icon-btn edit" title="Edit" onClick={() => openEdit(m)}><Edit size={16} /></button>
                    {isSuperAdmin() && (
                    <button className="icon-btn delete" title="Delete" onClick={() => handleDelete(m)}><Trash2 size={16} /></button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <Modal
        isOpen={showModal}
        title={editing ? `Edit ${editing.name}` : 'Add Machine'}
        subtitle={editing ? `Machine No. ${editing.code}` : 'It will appear in Machine Operation right away'}
        size="md"
        onClose={() => setShowModal(false)}
        onSubmit={handleSubmit}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={saving}><Check size={16} /> {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Machine'}</button>
          </>
        }
      >
        <div className="form-grid">
          <div className="form-group">
            <label className="form-label">Machine Number<span className="req">*</span></label>
            <input
              type="text"
              className="form-control"
              value={form.code}
              onChange={e => setForm({ ...form, code: e.target.value.replace(/\s+/g, '') })}
              required
              disabled={!!usedInRuns}
              placeholder="e.g. 3"
            />
            <p className="form-hint">{usedInRuns ? 'Cannot change — this machine already has runs' : 'Short unique number shown on runs'}</p>
          </div>
          <div className="form-group">
            <label className="form-label">Machine Name<span className="req">*</span></label>
            <input
              type="text"
              className="form-control"
              value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })}
              required
              placeholder="e.g. Machine 3"
            />
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">Description</label>
          <textarea
            className="form-control"
            rows={2}
            value={form.description}
            onChange={e => setForm({ ...form, description: e.target.value })}
            placeholder="Optional — e.g. 200g pouch line, near loading gate"
          />
        </div>
        <div className="ps-toggle-row">
          <div>
            <span className="fw-600">Machine is on</span>
            <span className="cell-sub">Turn off when the machine is under repair so nobody starts it</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={!!form.isActive}
            className={`switch ${form.isActive ? 'on' : ''}`}
            onClick={() => setForm({ ...form, isActive: !form.isActive })}
          >
            <span />
          </button>
        </div>
      </Modal>
    </main>
  );
};

export default PackagingSettings;
