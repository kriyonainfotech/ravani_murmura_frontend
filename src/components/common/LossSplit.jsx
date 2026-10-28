import PhotoPicker from './PhotoPicker';
import React from 'react';
import { AlertTriangle, Check, Trash2, Scale } from 'lucide-react';
import { computeSplit, splitPct, needsApproval, unitLabel } from '../../utils/lossSplit';
import './LossSplit.css';

const fmt = (n) => {
  const v = Number(n) || 0;
  return Number.isInteger(v) ? v.toLocaleString('en-IN') : v.toLocaleString('en-IN', { maximumFractionDigits: 3 });
};

// Reason chips + optional note (note is required when "Other" is picked)
const ReasonPicker = ({ reasons, reason, note, onReason, onNote, tone }) => (
  <>
    {!reason && <p className="ls-need">Pick a reason ↓</p>}
    {reason === 'Other' && !String(note || '').trim() && <p className="ls-need">Type the reason in the box ↓</p>}
    <div className="ls-chips">
      {reasons.map(r => (
        <button key={r} type="button" className={`ls-chip ${tone} ${reason === r ? 'on' : ''}`} onClick={() => onReason(reason === r ? '' : r)}>
          {r}
        </button>
      ))}
    </div>
    <input
      type="text"
      className="form-control ls-note"
      value={note}
      onChange={e => onNote(e.target.value)}
      placeholder={reason === 'Other' ? 'Describe what happened (required)' : 'Details (optional)'}
      required={reason === 'Other'}
    />
  </>
);

// Share of expected + the allowed quantity for this stage
const PctLine = ({ qty, expected, limit, limitUnit }) => {
  const p = splitPct(qty, expected);
  const over = limit != null && Math.abs(qty) > limit;
  return (
    <span className={`ls-pct ${over ? 'over' : ''}`}>
      {p}%{limit != null && <> · limit {fmt(limit)} {limitUnit}</>}
    </span>
  );
};

/**
 * Wastage / difference split for one stage.
 *
 * mode 'received' : difference = expected - received (automatic); wastage = damaged part of what was received
 * mode 'gap'      : expected vs actual is fixed; user enters wastage, difference is the rest (machine)
 * mode 'direct'   : user enters both (e.g. packets found damaged / missing while loading)
 */
const LossSplit = ({
  config, stage, title, expected = 0, actual = 0, unit = 'KG', mode = 'gap',
  value, onChange, integer = false, hideWhenNoGap = true
}) => {
  const v = value || {};
  const set = (patch) => onChange({ ...v, ...patch });
  const s = computeSplit({ expected, actual, value: v, mode });
  const reasons = config?.reasons?.[stage] || { wastage: ['Other'], difference: ['Other'] };
  const limit = config?.limits?.[stage];
  const limitUnit = unitLabel((config?.stages || []).find(x => x.key === stage)?.unit);
  const step = integer ? '1' : 'any';

  if (mode === 'gap' && s.gap === 0) {
    if (hideWhenNoGap) return null;
    return (
      <div className="ls-box ls-ok">
        <Check size={15} /> {title ? `${title}: ` : ''}No gap — nothing lost
      </div>
    );
  }

  const isReceived = mode === 'received';
  const wastageMax = isReceived ? Math.max(0, Number(actual) || 0) : Math.max(0, s.gap);
  const wastageTooHigh = mode !== 'direct' && s.wastage > wastageMax;
  const approval = needsApproval({ config, stage, expected, actual, value: v, mode });
  const diffLabel = s.difference > 0 ? 'short' : s.difference < 0 ? 'extra' : '';

  return (
    <div className="ls-box">
      <div className="ls-head">
        <div>
          <p className="ls-title">{title || 'Wastage & Difference'}</p>
          <p className="ls-sub">
            {isReceived
              ? <>Expected <strong>{fmt(s.expected)} {unit}</strong> · received <strong>{fmt(actual)} {unit}</strong> · usable after wastage <strong>{fmt(s.usable)} {unit}</strong></>
              : mode === 'gap'
              ? <>Expected <strong>{fmt(s.expected)} {unit}</strong> · actual <strong>{fmt(actual)} {unit}</strong> · gap <strong className={s.gap > 0 ? 'text-danger' : ''}>{fmt(s.gap)} {unit}</strong></>
              : <>Packets taken out of stock: <strong>{fmt(s.expected)} {unit}</strong> ({fmt(actual)} good + {fmt(s.gap)} damaged / missing)</>}
          </p>
        </div>
      </div>

      <div className="ls-grid">
        <div className="ls-part wastage">
          <div className="ls-part-head">
            <span className="ls-part-name"><Trash2 size={14} /> Wastage</span>
            <PctLine qty={s.wastage} expected={s.expected} limit={limit?.wastageQty} limitUnit={limitUnit} />
          </div>
          <p className="ls-hint">{isReceived ? 'Out of what was received, how much is damaged / not usable' : 'Material damaged, spilled or thrown away'}</p>
          <div className="input-affix" style={wastageTooHigh ? { borderColor: 'var(--color-danger)' } : undefined}>
            <input
              type="number" min="0" step={step}
              max={mode !== 'direct' ? wastageMax : undefined}
              value={v.wastageQty ?? ''}
              onChange={e => set({ wastageQty: e.target.value })}
              placeholder="0"
            />
            <span className="affix">{unit}</span>
          </div>
          {wastageTooHigh && <p className="form-hint text-danger">Cannot be more than {isReceived ? 'the received' : 'the gap of'} {fmt(wastageMax)} {unit}</p>}
          {s.wastage > 0 && (
            <ReasonPicker
              tone="wastage" reasons={reasons.wastage}
              reason={v.wastageReason} note={v.wastageNote || ''}
              onReason={r => set({ wastageReason: r })} onNote={n => set({ wastageNote: n })}
            />
          )}
        </div>

        <div className="ls-part difference">
          <div className="ls-part-head">
            <span className="ls-part-name"><Scale size={14} /> Difference</span>
            <PctLine qty={s.difference} expected={s.expected} limit={limit?.differenceQty} limitUnit={limitUnit} />
          </div>
          <p className="ls-hint">{isReceived ? 'Expected minus received — calculated automatically' : mode === 'gap' ? 'Weight / count mismatch — the rest of the gap' : 'Packets missing or count mismatch'}</p>
          {mode !== 'direct' ? (
            <p className="ls-auto">
              {fmt(Math.abs(s.difference))} <span>{unit} {diffLabel}</span>
            </p>
          ) : (
            <div className="input-affix">
              <input type="number" min="0" step={step} value={v.differenceQty ?? ''} onChange={e => set({ differenceQty: e.target.value })} placeholder="0" />
              <span className="affix">{unit}</span>
            </div>
          )}
          {s.difference !== 0 && (
            <ReasonPicker
              tone="difference" reasons={reasons.difference}
              reason={v.differenceReason} note={v.differenceNote || ''}
              onReason={r => set({ differenceReason: r })} onNote={n => set({ differenceNote: n })}
            />
          )}
        </div>
      </div>

      {(s.wastage > 0 || s.difference !== 0) && (
        <PhotoPicker value={v.photo || ''} onChange={photo => set({ photo })} />
      )}

      {approval && (
        <div className="alert alert-warning ls-approval">
          <AlertTriangle size={15} /> Above the allowed limit — this entry will be saved and sent to the admin for approval.
        </div>
      )}
    </div>
  );
};

// Read-only view of a saved split for detail popups
export const LossSummary = ({ split, unit = 'KG', title }) => {
  if (!split || (!split.wastageQty && !split.differenceQty)) return null;
  const why = (r, n) => [r, n].filter(Boolean).join(' – ') || 'No reason given';
  return (
    <div className="ls-summary">
      {title && <p className="detail-label">{title}</p>}
      <div className="ls-summary-grid">
        {split.wastageQty > 0 && (
          <div className="ls-summary-item wastage">
            <span className="ls-part-name"><Trash2 size={13} /> Wastage · {fmt(split.wastageQty)} {unit}</span>
            <span className="cell-sub">{why(split.wastageReason, split.wastageNote)}</span>
          </div>
        )}
        {split.differenceQty !== 0 && split.differenceQty != null && (
          <div className="ls-summary-item difference">
            <span className="ls-part-name"><Scale size={13} /> Difference · {fmt(Math.abs(split.differenceQty))} {unit} {split.differenceQty > 0 ? 'short' : 'extra'}</span>
            <span className="cell-sub">{why(split.differenceReason, split.differenceNote)}</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default LossSplit;
