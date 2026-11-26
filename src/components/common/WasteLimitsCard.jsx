import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Save, Download } from 'lucide-react';
import { loadLossConfig, setLossConfigCache, unitLabel } from '../../utils/lossSplit';
import './WasteLimitsCard.css';

const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });

// Settings card: allowed wastage / difference (KG or packets per entry) per stage + approval switch + import of old entries
const WasteLimitsCard = () => {
  const [config, setConfig] = useState(null);
  const [limits, setLimits] = useState({});
  const [approvalEnabled, setApprovalEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);

  const apply = (c) => {
    setConfig(c);
    setLimits(c.limits || {});
    setApprovalEnabled(c.approvalEnabled !== false);
  };

  useEffect(() => { loadLossConfig(true).then(apply); }, []);

  const setLimit = (stage, field, value) => {
    setLimits(prev => ({ ...prev, [stage]: { ...prev[stage], [field]: value } }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {};
      Object.entries(limits).forEach(([k, v]) => {
        payload[k] = {};
        Object.entries(v || {}).forEach(([f, n]) => { payload[k][f] = n === '' ? '' : Number(n); });
      });
      const res = await axios.put(`${import.meta.env.VITE_API_URL}/loss/config`, { limits: payload, approvalEnabled }, { headers: authHeaders() });
      setLossConfigCache(res.data);
      apply(res.data);
      alert('Waste limits saved. New entries will be checked against these limits.');
    } catch (err) {
      alert(err.response?.data?.message || 'Could not save limits');
    }
    setSaving(false);
  };

  const handleImport = async () => {
    if (!window.confirm('Add old purchases, transfers, machine runs and dispatches to the waste reports? Old entries above the limit are auto-approved.')) return;
    setImporting(true);
    try {
      const res = await axios.post(`${import.meta.env.VITE_API_URL}/loss/backfill`, {}, { headers: authHeaders() });
      const c = res.data.counts || {};
      alert(`Imported: ${c.purchases || 0} purchases, ${c.transfers || 0} transfers, ${c.machineRuns || 0} machine runs, ${c.dispatches || 0} dispatches, ${c.storeReceipts || 0} store receipts.`);
    } catch (err) {
      alert(err.response?.data?.message || 'Import failed');
    }
    setImporting(false);
  };

  return (
    <div className="card" style={{ marginBottom: '24px' }}>
      <div className="card-header wl-header">
        <div className="wl-title">
          <h3 className="card-title">Waste & Difference Limits</h3>
          <p className="page-subtitle" style={{ marginTop: 2 }}>Allowed loss in one entry. An entry above this is sent to the admin for approval</p>
        </div>
        {/* Both buttons always sit next to each other */}
        <div className="wl-actions">
          <button type="button" className="btn-outline" onClick={handleImport} disabled={importing}>
            <Download size={16} /> {importing ? 'Importing...' : 'Import Old Entries'}
          </button>
          <button type="button" className="btn-primary" onClick={handleSave} disabled={saving || !config}>
            <Save size={16} /> {saving ? 'Saving...' : 'Save Limits'}
          </button>
        </div>
      </div>
      <div className="card-body">
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', marginBottom: 14 }}>
          <input type="checkbox" checked={approvalEnabled} onChange={e => setApprovalEnabled(e.target.checked)} />
          <span className="form-label" style={{ margin: 0 }}>Require admin approval when a limit is crossed</span>
        </label>
        <div className="table-card" style={{ marginBottom: 0 }}>
          <table className="data-table waste-limits-table">
            <thead>
              <tr>
                <th>Stage</th>
                <th>Allowed Wastage</th>
                <th>Allowed Difference</th>
              </tr>
            </thead>
            <tbody>
              {!config ? (
                <tr><td colSpan="3" className="cell-empty">Loading...</td></tr>
              ) : config.stages.flatMap(s => {
                // Godown transfer carries rolls too, so it gets a second row for them
                const rows = [{ id: s.key, name: `${s.no}. ${s.label}`, unit: s.unit, fields: ['wastageQty', 'differenceQty'] }];
                if (s.hasRolls) rows.push({ id: `${s.key}-roll`, name: `${s.no}. ${s.label} (rolls)`, unit: 'ROLL', fields: ['rollWastageQty', 'rollDifferenceQty'] });
                return rows.map(r => (
                  <tr key={r.id}>
                    <td data-label="Stage" className="cell-primary">
                      {r.name}
                      <span className="cell-sub" style={{ fontWeight: 400 }}>{s.flow}</span>
                    </td>
                    {r.fields.map((field, i) => (
                      <td key={field} data-label={i === 0 ? 'Allowed Wastage' : 'Allowed Difference'}>
                        <div className="input-affix" style={{ maxWidth: 140 }}>
                          <input
                            type="number" min="0" step={r.unit === 'KG' ? 'any' : '1'}
                            value={limits[s.key]?.[field] ?? ''}
                            onChange={e => setLimit(s.key, field, e.target.value)}
                          />
                          <span className="affix">{unitLabel(r.unit)}</span>
                        </div>
                      </td>
                    ))}
                  </tr>
                ));
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default WasteLimitsCard;
