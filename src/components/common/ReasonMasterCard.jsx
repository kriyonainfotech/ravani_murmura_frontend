import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Save, X, Plus, RotateCcw } from 'lucide-react';
import { loadLossConfig, setLossConfigCache } from '../../utils/lossSplit';
import './WasteLimitsCard.css';

const KINDS = [
  { key: 'wastage', label: 'Waste reasons' },
  { key: 'difference', label: 'Quantity difference reasons' }
];

// Without "Other": it is always kept last by the server so a note can be typed
const editable = (list) => (list || []).filter(r => r !== 'Other');

// Settings card: reason lists shown in every waste / difference form, per stage
const ReasonMasterCard = () => {
  const [config, setConfig] = useState(null);
  const [reasons, setReasons] = useState({});
  const [draft, setDraft] = useState({}); // text being typed, per stage+kind
  const [saving, setSaving] = useState(false);

  const apply = (c) => {
    setConfig(c);
    const r = {};
    Object.entries(c.reasons || {}).forEach(([stage, v]) => {
      r[stage] = { wastage: editable(v.wastage), difference: editable(v.difference) };
    });
    setReasons(r);
  };

  useEffect(() => { loadLossConfig(true).then(apply); }, []);

  const add = (stage, kind) => {
    const id = `${stage}|${kind}`;
    const text = String(draft[id] || '').trim();
    if (!text) return;
    const list = reasons[stage]?.[kind] || [];
    if (text.toLowerCase() === 'other' || list.some(r => r.toLowerCase() === text.toLowerCase())) {
      setDraft(d => ({ ...d, [id]: '' }));
      return;
    }
    setReasons(prev => ({ ...prev, [stage]: { ...prev[stage], [kind]: [...list, text] } }));
    setDraft(d => ({ ...d, [id]: '' }));
  };

  const remove = (stage, kind, reason) => {
    setReasons(prev => ({ ...prev, [stage]: { ...prev[stage], [kind]: prev[stage][kind].filter(r => r !== reason) } }));
  };

  const resetStage = (stage) => {
    const d = config?.defaultReasons?.[stage];
    if (!d) return;
    setReasons(prev => ({ ...prev, [stage]: { wastage: editable(d.wastage), difference: editable(d.difference) } }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await axios.put(`${import.meta.env.VITE_API_URL}/loss/config`, { reasons });
      setLossConfigCache(res.data);
      apply(res.data);
      alert('Reasons saved. All waste / difference forms now show these reasons.');
    } catch (err) {
      alert(err.response?.data?.message || 'Could not save reasons');
    }
    setSaving(false);
  };

  return (
    <div className="card" style={{ marginBottom: '24px' }}>
      <div className="card-header wl-header">
        <div className="wl-title">
          <h3 className="card-title">Reason Master</h3>
          <p className="page-subtitle" style={{ marginTop: 2 }}>Reasons staff can pick for waste and quantity difference at each stage. "Other" (with a note) is always available.</p>
        </div>
        <div className="wl-actions">
          <button type="button" className="btn-primary" onClick={handleSave} disabled={saving || !config}>
            <Save size={16} /> {saving ? 'Saving...' : 'Save Reasons'}
          </button>
        </div>
      </div>
      <div className="card-body">
        {!config ? (
          <p className="text-muted">Loading...</p>
        ) : config.stages.map(s => (
          <div key={s.key} className="rm-stage">
            <div className="rm-stage-head">
              <strong>{s.no}. {s.label}</strong>
              <span className="cell-sub">{s.flow}</span>
              <button type="button" className="btn-secondary btn-sm rm-reset" onClick={() => resetStage(s.key)} title="Back to the default list">
                <RotateCcw size={14} /> Default
              </button>
            </div>
            <div className="rm-kinds">
              {KINDS.map(k => {
                const id = `${s.key}|${k.key}`;
                return (
                  <div key={k.key} className="rm-kind">
                    <p className="form-label" style={{ marginBottom: 6 }}>{k.label}</p>
                    <div className="rm-chips">
                      {(reasons[s.key]?.[k.key] || []).map(r => (
                        <span key={r} className="rm-chip">
                          {r}
                          <button type="button" onClick={() => remove(s.key, k.key, r)} title="Remove"><X size={12} /></button>
                        </span>
                      ))}
                      <span className="rm-chip fixed">Other</span>
                    </div>
                    <div className="rm-add">
                      <input
                        type="text" className="form-control" placeholder="Add a reason" maxLength={60}
                        value={draft[id] || ''}
                        onChange={e => setDraft(d => ({ ...d, [id]: e.target.value }))}
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(s.key, k.key); } }}
                      />
                      <button type="button" className="btn-secondary btn-sm" onClick={() => add(s.key, k.key)}><Plus size={14} /> Add</button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ReasonMasterCard;
