import { useEffect, useState } from 'react';
import axios from 'axios';

// Shared helpers for the wastage / difference split used on every stage form.
// Wastage = material physically lost or damaged. Difference = weight / count mismatch.

const FALLBACK_CONFIG = {
  stages: [
    { key: 'PURCHASE_RECEIVE', no: 1, label: 'Purchase Receive', flow: 'Supplier → Shop godown', unit: 'KG' },
    { key: 'GODOWN_TRANSFER', no: 2, label: 'Godown Transfer', flow: 'Shop → Packaging unit', unit: 'KG', hasRolls: true },
    { key: 'MACHINE_PRODUCTION', no: 3, label: 'Machine Production', flow: 'Raw material → Ready theli', unit: 'KG' },
    { key: 'DISPATCH', no: 4, label: 'Store Dispatch', flow: 'Ready stock → Tempo', unit: 'THELI' },
    { key: 'STORE_RECEIVE', no: 5, label: 'Store Receive', flow: 'Tempo → Store', unit: 'THELI' }
  ],
  // Same lists as the backend (utils/lossLedger.js) so the form works even if config could not load
  reasons: {
    PURCHASE_RECEIVE: {
      wastage: ['Damaged / torn bags', 'Wet / moisture damaged', 'Spillage while unloading', 'Dust / impurity rejected', 'Other'],
      difference: ['Supplier short supply', 'Weighing scale difference', 'Moisture / weight loss', 'Extra received', 'Other']
    },
    GODOWN_TRANSFER: {
      wastage: ['Spilled during transport', 'Damaged bags', 'Damaged rolls', 'Wet in transit', 'Other'],
      difference: ['Weight difference on scale', 'Less loaded at godown', 'Missing bag / roll', 'Counting mistake', 'Other']
    },
    MACHINE_PRODUCTION: {
      wastage: ['Machine jam', 'Sealing failure', 'Spillage', 'Broken pieces sieved out', 'Roll damaged', 'Other'],
      difference: ['Moisture / weight loss', 'Packet over-fill / under-fill', 'Weighing difference', 'Loose stock left in machine', 'Other']
    },
    DISPATCH: {
      wastage: ['Torn / damaged packets', 'Sealing opened', 'Crushed while loading', 'Wet packets', 'Other'],
      difference: ['Count mismatch in ready stock', 'Packets missing', 'Entry mistake', 'Other']
    },
    STORE_RECEIVE: {
      wastage: ['Damaged in transit', 'Torn packets', 'Crushed / wet packets', 'Other'],
      difference: ['Short received / missing', 'Count mismatch', 'Extra received', 'Other']
    }
  },
  limits: {},
  approvalEnabled: true
};

let cached = null;
let pending = null;

export const loadLossConfig = async (force = false) => {
  if (cached && !force) return cached;
  if (!pending || force) {
    pending = axios.get(`${import.meta.env.VITE_API_URL}/loss/config`)
      .then(res => { cached = res.data; return cached; })
      .catch(() => FALLBACK_CONFIG)
      .finally(() => { pending = null; });
  }
  return pending;
};

export const setLossConfigCache = (config) => { cached = config; };

export const useLossConfig = () => {
  const [config, setConfig] = useState(cached || FALLBACK_CONFIG);
  useEffect(() => {
    let alive = true;
    loadLossConfig().then(c => { if (alive) setConfig(c); });
    // The server may have been down when the page opened — try again a little later
    const retry = setInterval(() => {
      if (cached) { clearInterval(retry); if (alive) setConfig(cached); return; }
      loadLossConfig().then(c => { if (alive) setConfig(c); });
    }, 15000);
    return () => { alive = false; clearInterval(retry); };
  }, []);
  return config;
};

export const stageLabel = (config, key) => {
  const s = (config?.stages || FALLBACK_CONFIG.stages).find(x => x.key === key);
  return s ? `${s.no}. ${s.label}` : key;
};

export const emptySplit = () => ({
  wastageQty: '', wastageReason: '', wastageNote: '',
  differenceQty: '', differenceReason: '', differenceNote: ''
});

const r3 = (n) => Math.round((Number(n) || 0) * 1000) / 1000;

/**
 * mode 'received' : difference = expected - received (full gap); wastage = damaged part of what was received
 * mode 'gap'      : expected and actual are known, difference = gap - wastage (machine)
 * mode 'direct'   : user types both wastage and difference; expected = actual + both
 */
export const computeSplit = ({ expected, actual, value, mode = 'gap' }) => {
  const v = value || {};
  const wastage = r3(Math.max(0, Number(v.wastageQty) || 0));
  if (mode === 'direct') {
    const difference = r3(Math.max(0, Number(v.differenceQty) || 0));
    const total = r3((Number(actual) || 0) + wastage + difference);
    return { expected: total, gap: r3(wastage + difference), wastage, difference };
  }
  const exp = r3(expected);
  const gap = r3(exp - (Number(actual) || 0));
  if (mode === 'received') return { expected: exp, gap, wastage, difference: gap, usable: r3((Number(actual) || 0) - wastage) };
  return { expected: exp, gap, wastage, difference: r3(gap - wastage) };
};

export const splitPct = (qty, expected) => (expected > 0 ? Math.round((Math.abs(qty) / expected) * 10000) / 100 : 0);

// Same rules as the backend so the user sees the problem before saving
export const splitError = ({ expected, actual, value, mode = 'gap', unit = '', integer = false, label = '' }) => {
  const v = value || {};
  const { gap, wastage, difference } = computeSplit({ expected, actual, value: v, mode });
  const prefix = label ? `${label}: ` : '';
  if (integer && (!Number.isInteger(wastage) || !Number.isInteger(difference))) return `${prefix}Packets must be whole numbers`;
  if (mode === 'received' && wastage > Math.max(0, Number(actual) || 0)) {
    return `${prefix}Wastage cannot be more than the received ${r3(actual)} ${unit}`;
  }
  if (mode === 'gap' && wastage > Math.max(0, gap)) {
    return gap > 0 ? `${prefix}Wastage cannot be more than the total gap of ${gap} ${unit}` : `${prefix}Nothing is short, so wastage must be 0`;
  }
  const reasonCheck = (what, reason, note) => {
    if (!String(reason || '').trim()) return `${prefix}Please pick a reason for the ${what} (click one of the reason buttons)`;
    if (reason === 'Other' && !String(note || '').trim()) return `${prefix}You picked "Other" for the ${what} — please type the reason in the box below it`;
    return '';
  };
  if (wastage > 0) {
    const e = reasonCheck(`wastage of ${wastage} ${unit}`, v.wastageReason, v.wastageNote);
    if (e) return e;
  }
  if (difference !== 0) {
    const e = reasonCheck(`difference of ${Math.abs(difference)} ${unit}`, v.differenceReason, v.differenceNote);
    if (e) return e;
  }
  return '';
};

export const splitPayload = ({ value, mode = 'gap' }) => {
  const v = value || {};
  const payload = {
    wastageQty: Number(v.wastageQty) || 0,
    wastageReason: v.wastageReason || '',
    wastageNote: (v.wastageNote || '').trim(),
    differenceReason: v.differenceReason || '',
    differenceNote: (v.differenceNote || '').trim()
  };
  if (mode === 'direct') payload.differenceQty = Number(v.differenceQty) || 0;
  if (v.photo) payload.photo = v.photo; // optional proof, saved on the waste entry
  return payload;
};

// Short unit name shown next to a limit
export const unitLabel = (unit) => (unit === 'THELI' ? 'pkts' : unit === 'ROLL' ? 'rolls' : 'KG');

// Will this entry need admin approval with the current limits? (limits are KG / packets per entry)
export const needsApproval = ({ config, stage, expected, actual, value, mode = 'gap' }) => {
  if (!config?.approvalEnabled) return false;
  const limit = config?.limits?.[stage];
  if (!limit || limit.wastageQty == null) return false;
  const s = computeSplit({ expected, actual, value, mode });
  return s.wastage > limit.wastageQty || Math.abs(s.difference) > limit.differenceQty;
};

// Load a saved split back into the form
export const splitFromSaved = (saved) => (saved ? {
  wastageQty: saved.wastageQty ? String(saved.wastageQty) : '',
  wastageReason: saved.wastageReason || '',
  wastageNote: saved.wastageNote || '',
  differenceQty: saved.differenceQty ? String(saved.differenceQty) : '',
  differenceReason: saved.differenceReason || '',
  differenceNote: saved.differenceNote || ''
} : emptySplit());
