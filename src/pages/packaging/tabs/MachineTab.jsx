import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { Edit, Trash2, Eye, Play, Pause, Disc3, Settings2, PackageCheck, Gauge, AlertTriangle, Check, User, Coffee, X, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import Modal from '../../../components/common/Modal';
import PageHeader from '../../../components/common/PageHeader';
import CustomDropdown from '../../../components/common/CustomDropdown';
import './MachineTab.css';
import Pagination from '../../../components/common/Pagination';
import usePagination from '../../../hooks/usePagination';
import { LossSummary } from '../../../components/common/LossSplit';
import { useLossConfig, needsApproval } from '../../../utils/lossSplit';
import { isSuperAdmin } from '../../../utils/sessionGuard';
import PhotoPicker from '../../../components/common/PhotoPicker';

const FALLBACK_MACHINES = [{ code: '1', name: 'Machine 1', isActive: true }, { code: '2', name: 'Machine 2', isActive: true }];
const PAUSE_REASONS = ['Lunch / tea break', 'Shift change', 'Power cut', 'Machine fault', 'Waiting for material', 'Cleaning'];

const fmtNum = (n) => {
  const v = Number(n) || 0;
  return Number.isInteger(v) ? v.toLocaleString('en-IN') : v.toLocaleString('en-IN', { maximumFractionDigits: 2 });
};
const fmtTime = (d) => (d ? new Date(d).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '');
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-');
const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-');
const elapsed = (from, to) => {
  if (!from) return '';
  const mins = Math.max(0, Math.round(((to ? new Date(to) : new Date()) - new Date(from)) / 60000));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h < 24) return `${h}h ${m}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
};
// Time the machine actually ran: start → now/end, minus every pause
const runMs = (run, end) => {
  const start = new Date(run.startTime || run.createdAt).getTime();
  const stop = end ? new Date(end).getTime() : Date.now();
  const paused = (run.pauses || []).reduce((a, p) => {
    const from = new Date(p.pausedAt).getTime();
    const to = p.resumedAt ? new Date(p.resumedAt).getTime() : stop;
    return a + Math.max(0, to - from);
  }, 0);
  return Math.max(0, stop - start - paused);
};
const fmtMs = (ms) => {
  const mins = Math.round(ms / 60000);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h}h ${mins % 60}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
};
const yieldPct = (raw, ready) => (Number(raw) > 0 ? Math.round((Number(ready) / Number(raw)) * 100) : 0);

// Roll chips: every mounted roll with how long it lasted; the last one on a running machine is "running".
// Only the latest `limit` rolls are shown — older ones fold into a "+N earlier" chip so the card keeps its size.
const RollTrack = ({ rolls = [], running, limit = 8 }) => {
  const [expanded, setExpanded] = useState(false);
  if (rolls.length === 0) return <div className="mc-rolls"><span className="text-muted">No roll loaded</span></div>;

  const hidden = expanded ? 0 : Math.max(0, rolls.length - limit);
  return (
    <div className="mc-rolls">
      {hidden > 0 && (
        <button type="button" className="mc-roll more" onClick={() => setExpanded(true)} title="Show all rolls">
          +{hidden} earlier
        </button>
      )}
      {rolls.slice(hidden).map((r, idx) => {
        const i = hidden + idx;
        const isCurrent = running && i === rolls.length - 1;
        const next = rolls[i + 1];
        return (
          <span
            key={r._id || i}
            className={`mc-roll ${isCurrent ? 'current' : 'done'}`}
            title={`Roll ${i + 1} loaded at ${fmtDateTime(r.mountedAt)}${next ? ` · finished at ${fmtDateTime(next.mountedAt)}` : ''}`}
          >
            {isCurrent ? <span className="mc-pulse" /> : <Check size={12} />}
            Roll {i + 1}
            <small>{next ? elapsed(r.mountedAt, next.mountedAt) : fmtTime(r.mountedAt)}</small>
          </span>
        );
      })}
      {expanded && rolls.length > limit && (
        <button type="button" className="mc-roll more" onClick={() => setExpanded(false)}>Show less</button>
      )}
    </div>
  );
};

const MachineTab = () => {
  const [activeRuns, setActiveRuns] = useState([]);
  const [historyRuns, setHistoryRuns] = useState([]);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [infoRun, setInfoRun] = useState(null);
  const [godownStock, setGodownStock] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [, setTick] = useState(0);
  const [machines, setMachines] = useState(FALLBACK_MACHINES);

  // Pause State
  const [pauseRun, setPauseRun] = useState(null);
  const [pauseReason, setPauseReason] = useState('');

  const [showStartModal, setShowStartModal] = useState(false);
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [selectedRun, setSelectedRun] = useState(null);

  // Form State
  const [machineNumber, setMachineNumber] = useState('1');
  const [stockId, setStockId] = useState('');
  const [plannedRaw, setPlannedRaw] = useState('');
  const [rollType] = useState('250g Roll');
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  // Only the admin edits or deletes runs; packaging staff start, pause and finish them
  const canEdit = user.role !== 'packaging';
  const defaultOperator = user.name || user.username || user.email?.split('@')[0] || '';
  const [operator, setOperator] = useState(defaultOperator);

  // Complete State
  const [actualRaw, setActualRaw] = useState('');
  const [actualRolls, setActualRolls] = useState('');
  const [readyProductType, setReadyProductType] = useState('');
  const [settingsProducts, setSettingsProducts] = useState([]);
  const [packetSize, setPacketSize] = useState('250');
  const [readyWeight, setReadyWeight] = useState('');
  const [actualPackets, setActualPackets] = useState('');
  // The whole raw-vs-ready gap is saved as wastage with one reason; the admin reviews it later
  const [wasteReason, setWasteReason] = useState('');
  const [wasteNote, setWasteNote] = useState('');
  const [wastePhoto, setWastePhoto] = useState('');
  const [finishEdit, setFinishEdit] = useState(false);
  const lossConfig = useLossConfig();

  // Run Edit State
  const [showRunEditModal, setShowRunEditModal] = useState(false);
  const [editRun, setEditRun] = useState(null);
  const [editActualRaw, setEditActualRaw] = useState('');
  const [editReadyWeight, setEditReadyWeight] = useState('');
  const [editPackets, setEditPackets] = useState('');

  const fetchProducts = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/settings/products`);
      setSettingsProducts(res.data);
    } catch (err) {
      console.error('Error fetching products:', err);
    }
  };

  const fetchHistoryRuns = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/machine/history`);
      setHistoryRuns(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchActiveRuns = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/machine/active`);
      setActiveRuns(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchMachines = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/machines`);
      if (Array.isArray(res.data)) setMachines(res.data);
    } catch (err) {
      console.error('Error fetching machines:', err);
    }
  };

  const fetchGodownStock = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/packaging/godown`);
      setGodownStock(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchActiveRuns();
    fetchHistoryRuns();
    fetchGodownStock();
    fetchProducts();
    fetchMachines();
    // refresh the "running for" timers every minute
    const t = setInterval(() => setTick(x => x + 1), 60000);
    return () => clearInterval(t);
  }, []);

  const nameOf = (code) => machines.find(m => String(m.code) === String(code))?.name || `Machine ${code}`;

  const freeRawOf = (s) => (Number(s?.packagingGodownQuantity) || 0) - (Number(s?.packagingGodownReservedQuantity) || 0);

  const handleBatchChange = (e) => {
    const id = e.target.value;
    setStockId(id);
    const selectedBatch = godownStock.find(s => s._id === id);
    if (selectedBatch) {
      setPlannedRaw(freeRawOf(selectedBatch));
    } else {
      setPlannedRaw('');
    }
  };

  const handleEditRun = (run) => {
    setEditRun(run);
    setEditActualRaw(run.actualRawConsumed || '');
    setEditReadyWeight(run.actualReadyWeight ?? run.readyWeightKg ?? '');
    setEditPackets(run.actualPackets ?? run.totalReadyPackets ?? '');
    setShowRunEditModal(true);
  };

  const handleEditRunSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.put(`${import.meta.env.VITE_API_URL}/machine/${editRun._id}`, {
        actualRawConsumed: Number(editActualRaw),
        actualReadyWeight: Number(editReadyWeight),
        actualPackets: Number(editPackets)
      });
      setShowRunEditModal(false);
      fetchActiveRuns();
      fetchHistoryRuns();
      fetchGodownStock();
    } catch (error) {
      alert('Error updating run: ' + (error.response?.data?.message || error.message));
    }
  };

  const handleDeleteRun = async (id) => {
    if (!window.confirm('Are you sure you want to delete this machine run? Godown stock will be restored if this was a completed run.')) return;
    try {
      await axios.delete(`${import.meta.env.VITE_API_URL}/machine/${id}`);
      fetchActiveRuns();
      fetchHistoryRuns();
      fetchGodownStock();
    } catch (error) {
      alert('Error deleting run: ' + (error.response?.data?.message || error.message));
    }
  };

  const openStartModal = (machine) => {
    const free = machines.filter(m => m.isActive).map(m => String(m.code)).find(c => !activeRuns.some(r => String(r.machineNumber) === c));
    setMachineNumber(machine || free || String(machines.find(m => m.isActive)?.code || ''));
    // First godown batch with free raw material, fully loaded
    const batch = godownStock.find(s => freeRawOf(s) > 0);
    setStockId(batch ? batch._id : '');
    setPlannedRaw(batch ? freeRawOf(batch) : '');
    setOperator(defaultOperator);
    setShowStartModal(true);
  };

  const handleStartMachine = async (e) => {
    e.preventDefault();
    if (!machineNumber) {
      alert('Please select a machine. You can add machines in Settings.');
      return;
    }
    if (!stockId) {
      alert('Please select a raw material batch');
      return;
    }
    // Roll 1 is loaded on start, so the batch needs at least one free roll
    if (rollsLeftFor(stockId) === 0) {
      alert('No roll left for this batch. All its rolls are already loaded on other machines.\n\nSend more rolls to packaging first.');
      return;
    }
    try {
      await axios.post(`${import.meta.env.VITE_API_URL}/machine/start`, {
        machineNumber, stockId, plannedRawQuantity: Number(plannedRaw), rollType, operatorName: operator
      });
      setShowStartModal(false);
      fetchActiveRuns();
      fetchHistoryRuns();
      fetchGodownStock();
    } catch (err) {
      alert(err.response?.data?.message || 'Error starting machine');
    }
  };

  const handleMountRoll = async (run) => {
    const loaded = run.mountedRolls ? run.mountedRolls.length : 0;
    // No spare roll in the godown for this batch: say so instead of trying
    if (rollsLeftFor(run.stockId) === 0) {
      alert(`No spare roll left for this batch. All ${loaded} roll${loaded === 1 ? ' is' : 's are'} already loaded.\n\nSend more rolls to packaging first.`);
      return;
    }
    if (!window.confirm(`Roll ${loaded} finished on ${nameOf(run.machineNumber)}?\n\nLoad Roll ${loaded + 1} now?`)) return;
    try {
      await axios.post(`${import.meta.env.VITE_API_URL}/machine/${run._id}/mount-roll`);
      fetchActiveRuns();
    } catch (err) {
      alert(err.response?.data?.message || 'Error mounting roll');
    }
  };

  // Started by mistake: stop without packing anything; the loaded raw material goes back to the godown
  const handleCancelRun = async (run) => {
    if (!window.confirm(`Stop ${nameOf(run.machineNumber)} without packing?\n\n${fmtNum(run.plannedRawQuantity)} KG goes back to the godown. Nothing is added to ready stock.`)) return;
    try {
      await axios.put(`${import.meta.env.VITE_API_URL}/machine/${run._id}/cancel`);
      fetchActiveRuns();
      fetchHistoryRuns();
      fetchGodownStock();
    } catch (err) {
      alert(err.response?.data?.message || 'Could not cancel the run');
    }
  };

  const openPause = (run) => {
    setPauseRun(run);
    setPauseReason('');
  };

  const handlePauseSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.put(`${import.meta.env.VITE_API_URL}/machine/${pauseRun._id}/pause`, { reason: pauseReason.trim() });
      setPauseRun(null);
      fetchActiveRuns();
    } catch (err) {
      alert(err.response?.data?.message || 'Error pausing machine');
    }
  };

  const handleResume = async (run) => {
    try {
      await axios.put(`${import.meta.env.VITE_API_URL}/machine/${run._id}/resume`);
      fetchActiveRuns();
    } catch (err) {
      alert(err.response?.data?.message || 'Error resuming machine');
    }
  };

  const handleProductChange = (e) => {
    const pName = e.target.value;
    setReadyProductType(pName);
    const selected = settingsProducts.find(p => p.productName === pName);
    if (selected) {
      setPacketSize(selected.packetSizeGrams);
      // Auto-calculate packets if readyWeight is already filled
      if (readyWeight) {
        setActualPackets(Math.floor(Number(readyWeight) * selected.packetsPerKg));
      }
    }
  };

  const handleWeightChange = (e) => {
    const w = e.target.value;
    setReadyWeight(w);
    const selected = settingsProducts.find(p => p.productName === readyProductType);
    if (selected && w) {
      setActualPackets(Math.floor(Number(w) * selected.packetsPerKg));
    }
  };

  // Product packed on a run: only the one named like the batch — never a guess, staff pick it otherwise
  const productForRun = (run) => {
    const name = String(run?.productName || '').trim().toLowerCase();
    return settingsProducts.find(p => p.productName.trim().toLowerCase() === name);
  };

  const handleOpenCompleteModal = (run) => {
    setSelectedRun(run);
    setActualRaw(run.plannedRawQuantity || '');
    setActualRolls(String(Math.max(1, run.mountedRolls?.length || 0)));
    const product = productForRun(run);
    setReadyProductType(product ? product.productName : '');
    if (product) setPacketSize(product.packetSizeGrams);
    setReadyWeight('');
    setActualPackets('');
    setWasteReason('');
    setWasteNote('');
    setWastePhoto('');
    setFinishEdit(false);
    setShowCompleteModal(true);
  };

  const handleCompleteRun = async (e) => {
    e.preventDefault();
    if (!readyProductType) {
      setFinishEdit(true);
      alert('Pick the product');
      return;
    }
    if (cRolls > cRollMax) {
      alert(rollsTooMany());
      return;
    }
    if (cReadyTooHigh) {
      alert('Ready weight is more than the raw used. Please check.');
      return;
    }
    if (cGap > 0 && !wasteReason) {
      alert(`${fmtNum(cGap)} KG is short. Pick a reason.`);
      return;
    }
    if (cGap > 0 && wasteReason === 'Other' && !wasteNote.trim()) {
      alert('Type the reason');
      return;
    }
    try {
      await axios.put(`${import.meta.env.VITE_API_URL}/machine/${selectedRun._id}/complete`, {
        actualRawConsumed: Number(actualRaw),
        actualRollsConsumed: Number(actualRolls),
        readyProductType,
        packetSizeGrams: Number(packetSize),
        readyWeightKg: Number(readyWeight),
        totalReadyPackets: Number(actualPackets),
        loss: {
          wastageQty: cGap > 0 ? cGap : 0,
          wastageReason: cGap > 0 ? wasteReason : '',
          wastageNote: cGap > 0 ? wasteNote.trim() : '',
          differenceReason: '',
          differenceNote: '',
          ...(cGap > 0 && wastePhoto ? { photo: wastePhoto } : {})
        },
        operatorName: selectedRun.operatorName
      });
      setShowCompleteModal(false);
      fetchActiveRuns();
      fetchHistoryRuns();
      fetchGodownStock();
    } catch (err) {
      alert(err.response?.data?.message || 'Error completing run');
    }
  };

  // ---- derived ----
  // Rolls still in the godown for a batch that are not already loaded on a running machine
  const rollsLeftFor = (stockRef) => {
    const s = godownStock.find(g => g._id === stockRef);
    if (!s) return null;
    const mounted = activeRuns.filter(r => r.stockId === stockRef).reduce((a, r) => a + (r.mountedRolls?.length || 0), 0);
    return Math.max(0, (Number(s.packagingRollQuantity) || 0) - mounted);
  };

  // Machines that are on, plus any machine that still has a run in progress
  const machineList = useMemo(() => {
    const ids = new Set(machines.filter(m => m.isActive).map(m => String(m.code)));
    activeRuns.forEach(r => ids.add(String(r.machineNumber)));
    return [...ids].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [activeRuns, machines]);

  const stats = useMemo(() => {
    const today = new Date().toDateString();
    const done = historyRuns.filter(r => r.status === 'COMPLETED');
    const todayRuns = done.filter(r => r.endTime && new Date(r.endTime).toDateString() === today);
    const raw = done.reduce((a, r) => a + (Number(r.actualRawConsumed) || 0), 0);
    const ready = done.reduce((a, r) => a + (Number(r.readyWeightKg) || 0), 0);
    return {
      running: activeRuns.filter(r => r.status !== 'PAUSED').length,
      paused: activeRuns.filter(r => r.status === 'PAUSED').length,
      rawOnMachines: activeRuns.reduce((a, r) => a + (Number(r.plannedRawQuantity) || 0), 0),
      todayKg: todayRuns.reduce((a, r) => a + (Number(r.readyWeightKg) || 0), 0),
      todayPackets: todayRuns.reduce((a, r) => a + (Number(r.totalReadyPackets) || 0), 0),
      yield: yieldPct(raw, ready),
      wastage: done.reduce((a, r) => a + (Number(r.wastageWeightKg) || 0), 0),
    };
  }, [activeRuns, historyRuns]);

  const visibleHistory = historyRuns.filter(r => {
    const term = searchTerm.toLowerCase();
    return !term || [r.runId, r.stockBatchId, r.productName, r.readyProductType, r.operatorName, `machine ${r.machineNumber}`]
      .some(v => (v || '').toLowerCase().includes(term));
  });

  const machineOptions = machines.filter(m => m.isActive).map(m => ({
    label: activeRuns.some(r => String(r.machineNumber) === String(m.code)) ? `${m.name} (busy)` : m.name,
    value: String(m.code)
  }));
  const batchOptions = godownStock
    .filter(s => freeRawOf(s) > 0)
    .map(s => ({
      label: `${s.batchId} · ${s.productName} · ${fmtNum(freeRawOf(s))} KG free`,
      value: s._id
    }));
  const productOptions = settingsProducts.map(p => ({ label: p.productName, value: p.productName }));

  // start modal preview
  const startBatch = godownStock.find(s => s._id === stockId);
  const startFree = freeRawOf(startBatch);
  const startOver = startBatch && Number(plannedRaw) > startFree;
  const startRolls = startBatch ? rollsLeftFor(startBatch._id) : null;
  const machineBusy = activeRuns.some(r => String(r.machineNumber) === String(machineNumber));

  // complete modal preview
  const cRaw = Number(actualRaw) || 0;
  const cReady = Number(readyWeight) || 0;
  const cGap = readyWeight !== '' ? Math.round((cRaw - cReady) * 1000) / 1000 : 0;
  const cYield = readyWeight !== '' ? yieldPct(cRaw, cReady) : null;
  const cReadyTooHigh = readyWeight !== '' && cReady > cRaw;
  const cApproval = cGap > 0 && needsApproval({ config: lossConfig, stage: 'MACHINE_PRODUCTION', expected: cRaw, actual: cReady, value: { wastageQty: cGap } });
  const wasteReasons = lossConfig?.reasons?.MACHINE_PRODUCTION?.wastage || ['Other'];
  // Rolls this run can use: the ones on it plus the spare rolls of the batch
  const cRollsLeft = selectedRun ? rollsLeftFor(selectedRun.stockId) : null;
  const cRollMax = selectedRun && cRollsLeft !== null ? (selectedRun.mountedRolls?.length || 0) + cRollsLeft : Infinity;
  const cRolls = Number(actualRolls) || 0;
  const rollsTooMany = () => `Only ${cRollMax} roll${cRollMax !== 1 ? 's are' : ' is'} available for this batch. You cannot add more rolls.`;
  // More rolls than the batch has: warn and stop at the most it can be
  const setRollsUsed = (v) => {
    if (Number(v) > cRollMax) {
      alert(rollsTooMany());
      setActualRolls(String(cRollMax));
      return;
    }
    setActualRolls(String(v));
  };

  // Pagination (10 rows per page; back to page 1 when filters change)
  const historyPager = usePagination(visibleHistory, 10, searchTerm);

  return (
    <main className="page">
      <PageHeader title="Machines" subtitle="Start a machine. Finish it when packing is done.">
        <button onClick={() => openStartModal()} className="btn-primary">
          <Play size={16} /> Start Machine
        </button>
      </PageHeader>

      <div className="kpi-grid">
        <div className="kpi-card" style={{ '--kpi-color': '#eda100' }}>
          <span className="kpi-icon"><Settings2 size={18} /></span>
          <p className="kpi-label">Machines Running</p>
          <p className="kpi-value">{stats.running} <span>/ {machineList.length}</span></p>
          <p className="kpi-meta">{stats.paused > 0 ? `${stats.paused} paused · ` : ''}{fmtNum(stats.rawOnMachines)} KG loaded</p>
        </div>
        <div className="kpi-card" style={{ '--kpi-color': 'var(--color-success)' }}>
          <span className="kpi-icon"><PackageCheck size={18} /></span>
          <p className="kpi-label">Packed Today</p>
          <p className="kpi-value">{fmtNum(stats.todayKg)} <span>KG</span></p>
          <p className="kpi-meta">{fmtNum(stats.todayPackets)} packets</p>
        </div>
        <div className="kpi-card" style={{ '--kpi-color': '#2a78d6' }}>
          <span className="kpi-icon"><Gauge size={18} /></span>
          <p className="kpi-label">Average Yield</p>
          <p className="kpi-value">{stats.yield}<span>%</span></p>
          <p className="kpi-meta">ready weight ÷ raw used</p>
        </div>
        <div className="kpi-card" style={{ '--kpi-color': 'var(--color-danger)' }}>
          <span className="kpi-icon"><AlertTriangle size={18} /></span>
          <p className="kpi-label">Total Wastage</p>
          <p className="kpi-value">{fmtNum(stats.wastage)} <span>KG</span></p>
          <p className="kpi-meta">across completed runs</p>
        </div>
      </div>

      {/* Live machine board */}
      <div className="mc-board-head">
        <h2 className="section-title" style={{ margin: 0 }}>Machines</h2>
        <Link to="/packaging/settings" className="mc-settings-link"><Settings2 size={14} /> Manage machines</Link>
      </div>
      {machineList.length === 0 && (
        <div className="card empty-state" style={{ marginBottom: 28 }}>
          No machines are turned on. <Link to="/packaging/settings" className="text-primary fw-600">Add or turn on a machine in Settings</Link>.
        </div>
      )}
      <div className="mc-board">
        {machineList.flatMap(m => {
          const runsHere = activeRuns.filter(r => String(r.machineNumber) === m);
          if (runsHere.length === 0) {
            return (
              <div key={m} className="mc-card idle">
                <div className="mc-card-head">
                  <div className="mc-title">
                    <span className="mc-icon"><Settings2 size={18} /></span>
                    <div>
                      <span className="mc-name">{nameOf(m)}</span>
                      <span className="cell-sub">Machine No. {m} · not running</span>
                    </div>
                  </div>
                  <span className="badge badge-neutral">Idle</span>
                </div>
                <div className="mc-idle-body">
                  <p className="text-muted">Not running.</p>
                  <button type="button" className="btn-outline" onClick={() => openStartModal(m)}>
                    <Play size={16} /> Start {nameOf(m)}
                  </button>
                </div>
              </div>
            );
          }
          return runsHere.map(run => {
          const rolls = run.mountedRolls || [];
          const currentRoll = rolls[rolls.length - 1];
          const left = rollsLeftFor(run.stockId);
          const noRollLeft = left === 0;
          const paused = run.status === 'PAUSED';
          const lastPause = paused ? (run.pauses || [])[run.pauses.length - 1] : null;
          return (
            <div key={run._id} className={`mc-card ${paused ? 'paused' : 'running'}`}>
              <div className="mc-card-head">
                <div className="mc-title">
                  <span className="mc-icon"><Settings2 size={18} className={paused ? '' : 'mc-spin'} /></span>
                  <div>
                    <span className="mc-name">{nameOf(m)}</span>
                    <span className="cell-sub">{run.runId}</span>
                  </div>
                </div>
                {paused
                  ? <span className="badge badge-info"><Pause size={12} /> Paused · {elapsed(lastPause?.pausedAt)}</span>
                  : <span className="badge badge-warning"><span className="mc-pulse" /> Running · {fmtMs(runMs(run))}</span>}
              </div>

              {paused && (
                <div className="mc-paused-bar">
                  <Coffee size={16} />
                  <span>
                    Paused at <strong>{fmtTime(lastPause?.pausedAt)}</strong>{lastPause?.reason ? <> · {lastPause.reason}</> : ''}.
                    {' '}Raw material stays loaded — press <strong>Resume</strong> to continue this same run.
                  </span>
                </div>
              )}

              <div className="mc-facts">
                <div>
                  <p className="detail-label">Batch</p>
                  <p className="detail-value">{run.stockBatchId}</p>
                  <span className="cell-sub">{run.productName}</span>
                </div>
                <div>
                  <p className="detail-label">Raw Loaded</p>
                  <p className="detail-value">{fmtNum(run.plannedRawQuantity)} KG</p>
                  {(() => {
                    // What is left of this batch besides what went on this machine
                    const batch = godownStock.find(s => s._id === run.stockId);
                    return batch ? <span className="cell-sub">{fmtNum(freeRawOf(batch))} KG still in godown</span> : null;
                  })()}
                </div>
                <div>
                  <p className="detail-label">Operator</p>
                  <p className="detail-value">{run.operatorName || '-'}</p>
                  <span className="cell-sub">since {fmtTime(run.startTime || run.createdAt)}</span>
                </div>
              </div>

              <div className="mc-roll-box">
                <div className="mc-roll-now">
                  <span className={`mc-roll-badge ${paused ? 'paused' : ''}`}><Disc3 size={18} className={paused ? '' : 'mc-spin'} /></span>
                  <div className="mc-roll-now-text">
                    <span className="mc-roll-now-title">Roll {rolls.length} {paused ? 'on machine' : 'running'}</span>
                    {currentRoll && <span className="cell-sub">loaded {fmtTime(currentRoll.mountedAt)} · {elapsed(currentRoll.mountedAt)} ago</span>}
                  </div>
                  <div className="mc-roll-count">
                    <span className="mc-roll-count-num">{rolls.length}{left !== null && <small> / {rolls.length + left}</small>}</span>
                    <span className={`cell-sub ${noRollLeft ? 'text-danger' : ''}`}>{left === null ? 'rolls loaded' : noRollLeft ? 'no spare left' : `${left} spare`}</span>
                  </div>
                </div>
                {left !== null && rolls.length + left > 0 && (
                  <span className="mc-roll-meter"><span className={noRollLeft ? 'empty' : ''} style={{ width: `${Math.round((rolls.length / (rolls.length + left)) * 100)}%` }} /></span>
                )}
                {rolls.length > 1 && (
                  <>
                    <p className="mc-roll-sub">Roll history</p>
                    <RollTrack rolls={rolls} running={!paused} limit={4} />
                  </>
                )}
              </div>

              <div className="mc-actions">
                <button type="button" className="btn-success btn-sm" onClick={() => handleOpenCompleteModal(run)}>
                  <Check size={14} /> Finish
                </button>
                {paused ? (
                  <button type="button" className="btn-primary btn-sm" onClick={() => handleResume(run)}>
                    <Play size={14} /> Resume
                  </button>
                ) : (
                  <>
                    <button type="button" className="btn-secondary btn-sm" onClick={() => handleMountRoll(run)} title={noRollLeft ? 'No spare rolls for this batch' : `Current roll finished — load roll ${rolls.length + 1}`}>
                      <Plus size={14} /> Load Roll {rolls.length + 1}
                    </button>
                    <button type="button" className="btn-secondary btn-sm" onClick={() => openPause(run)} title="Stop for a while and continue later">
                      <Pause size={14} /> Pause
                    </button>
                  </>
                )}
                <button type="button" className="btn-secondary btn-sm mc-cancel" onClick={() => handleCancelRun(run)} title="Started by mistake — stop without packing">
                  <X size={14} /> Cancel
                </button>
                <span className="mc-actions-spacer" />
                {canEdit && (
                  <>
                    {isSuperAdmin() && (
                    <button className="icon-btn edit" title="Edit" onClick={() => handleEditRun(run)}><Edit size={16} /></button>
                    )}
                    {isSuperAdmin() && (
                    <button className="icon-btn delete" title="Cancel & delete run" onClick={() => handleDeleteRun(run._id)}><Trash2 size={16} /></button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
          });
        })}
      </div>

      {/* History */}
      <div className="mc-history-head">
        <h2 className="section-title" style={{ margin: 0 }}>Run History <span className="tab-count">{historyRuns.length}</span></h2>
        <div className="mc-history-search">
          <input
            type="text"
            className="search-input"
            placeholder="Search run, batch, product or operator..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Run</th>
              <th>Batch</th>
              <th>Raw → Ready</th>
              <th>Packets</th>
              <th>Rolls</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {historyPager.pageItems.map(run => {
              const y = yieldPct(run.actualRawConsumed, run.readyWeightKg);
              const completed = run.status === 'COMPLETED';
              return (
                <tr key={run._id}>
                  <td data-label="Run" className="cell-primary">
                    {nameOf(run.machineNumber)}
                    <span className="cell-sub" style={{ fontWeight: 400 }}>{fmtDate(run.endTime || run.startTime)} · {run.operatorName || '-'}</span>
                  </td>
                  <td data-label="Batch">
                    <span className="fw-600">{run.stockBatchId}</span>
                    <span className="cell-sub">{run.readyProductType || run.productName}{run.packetSizeGrams ? ` · ${run.packetSizeGrams}g` : ''}</span>
                  </td>
                  <td data-label="Raw → Ready">
                    {completed ? (
                      <div className="mc-yield">
                        <span><strong>{fmtNum(run.actualRawConsumed)}</strong> → <strong>{fmtNum(run.readyWeightKg)}</strong> KG</span>
                        <span className="mc-meter"><span className={y >= 95 ? 'good' : y >= 85 ? 'ok' : 'low'} style={{ width: `${Math.min(100, y)}%` }} /></span>
                        <span className={`cell-sub ${run.wastageWeightKg > 0 ? 'text-danger' : ''}`}>
                          {y}% yield{run.wastageWeightKg > 0 ? ` · ${fmtNum(run.wastageWeightKg)} KG wasted` : ''}
                        </span>
                      </div>
                    ) : <span className="text-muted">—</span>}
                  </td>
                  <td data-label="Packets" className="fw-600">{fmtNum(run.totalReadyPackets)}</td>
                  <td data-label="Rolls">
                    {fmtNum(run.actualRollsConsumed || run.mountedRolls?.length || 0)}
                    <span className="cell-sub">{fmtMs(runMs(run, run.endTime))}{run.pauses?.length ? ` · ${run.pauses.length} pause${run.pauses.length !== 1 ? 's' : ''}` : ''}</span>
                  </td>
                  <td data-label="Status" className="cell-status">
                    <span className={`badge ${completed ? 'badge-success' : 'badge-danger'}`}>{completed ? 'Completed' : 'Cancelled'}</span>
                  </td>
                  <td data-label="Actions" className="cell-actions">
                    <div className="action-group">
                      <button className="icon-btn view" title="View Details" onClick={() => { setInfoRun(run); setShowInfoModal(true); }}><Eye size={16} /></button>
                      {canEdit && (
                        <>
                          {isSuperAdmin() && (
                          <button className="icon-btn edit" title="Edit" onClick={() => handleEditRun(run)}><Edit size={16} /></button>
                          )}
                          {isSuperAdmin() && (
                          <button className="icon-btn delete" title="Delete" onClick={() => handleDeleteRun(run._id)}><Trash2 size={16} /></button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {visibleHistory.length === 0 && (
              <tr><td colSpan="7" className="cell-empty">{historyRuns.length === 0 ? 'No completed runs yet. Finished machine runs will appear here.' : 'No runs match your search.'}</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination currentPage={historyPager.page} totalPages={historyPager.totalPages} onPageChange={historyPager.setPage} />

      {/* Run details */}
      <Modal
        isOpen={showInfoModal && !!infoRun}
        title={infoRun ? `${nameOf(infoRun.machineNumber)} · Run Details` : ''}
        subtitle={infoRun ? `${infoRun.runId} · ${infoRun.stockBatchId}` : ''}
        size="lg"
        onClose={() => setShowInfoModal(false)}
        footer={<button type="button" onClick={() => setShowInfoModal(false)} className="btn-secondary">Close</button>}
      >
        {infoRun && (() => {
          const y = yieldPct(infoRun.actualRawConsumed, infoRun.readyWeightKg);
          return (
            <>
              <div className="mc-detail-stats">
                <div><p className="detail-label">Raw Used</p><p className="mc-big">{fmtNum(infoRun.actualRawConsumed)} <span>KG</span></p><span className="cell-sub">planned {fmtNum(infoRun.plannedRawQuantity)} KG</span></div>
                <div><p className="detail-label">Ready Weight</p><p className="mc-big">{fmtNum(infoRun.readyWeightKg)} <span>KG</span></p><span className="cell-sub">{fmtNum(infoRun.totalReadyPackets)} packets</span></div>
                <div><p className="detail-label">Yield</p><p className="mc-big">{y}<span>%</span></p><span className={`cell-sub ${infoRun.wastageWeightKg > 0 ? 'text-danger' : ''}`}>{fmtNum(infoRun.wastageWeightKg)} KG wastage</span></div>
              </div>

              <h3 className="detail-section-title">Rolls Used</h3>
              <RollTrack rolls={infoRun.mountedRolls || []} running={false} />

              <h3 className="detail-section-title">Run Info</h3>
              <div className="detail-grid">
                <div><p className="detail-label">Product Packed</p><p className="detail-value">{infoRun.readyProductType || '-'}{infoRun.packetSizeGrams ? ` (${infoRun.packetSizeGrams}g)` : ''}</p></div>
                <div><p className="detail-label">Operator</p><p className="detail-value">{infoRun.operatorName || '-'}</p></div>
                <div><p className="detail-label">Started</p><p className="detail-value">{fmtDateTime(infoRun.startTime)}</p></div>
                <div><p className="detail-label">Finished</p><p className="detail-value">{fmtDateTime(infoRun.endTime)}</p><span className="cell-sub">ran for {fmtMs(runMs(infoRun, infoRun.endTime))}</span></div>
              </div>
              {infoRun.pauses?.length > 0 && (
                <>
                  <h3 className="detail-section-title">Pauses</h3>
                  <div className="mc-pause-list">
                    {infoRun.pauses.map((p, i) => (
                      <div key={p._id || i} className="mc-pause-item">
                        <Pause size={14} />
                        <span><strong>{fmtTime(p.pausedAt)}</strong> → <strong>{p.resumedAt ? fmtTime(p.resumedAt) : '—'}</strong></span>
                        <span className="text-muted">{p.resumedAt ? elapsed(p.pausedAt, p.resumedAt) : ''}</span>
                        <span className="mc-pause-reason">{p.reason || 'No reason given'}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
              {infoRun.productionLoss && <LossSummary split={infoRun.productionLoss} unit="KG" title="Wastage & Difference" />}
              {!infoRun.productionLoss && infoRun.wastageReason && (
                <div className="alert alert-error" style={{ marginTop: 14, marginBottom: 0 }}><strong>Wastage reason:</strong> {infoRun.wastageReason}</div>
              )}
            </>
          );
        })()}
      </Modal>

      {/* Start */}
      <Modal
        isOpen={showStartModal}
        title="Start Machine"
        subtitle="Check and press Start"
        size="md"
        onClose={() => setShowStartModal(false)}
        onSubmit={handleStartMachine}
        footer={
          <>
            <button type="button" onClick={() => setShowStartModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary" disabled={startOver || machineBusy || !machineNumber}><Play size={16} /> Start {machineNumber ? nameOf(machineNumber) : 'Machine'}</button>
          </>
        }
      >
        <div className="form-grid">
          <div className="form-group">
            <label className="form-label">Machine<span className="req">*</span></label>
            <CustomDropdown
              options={machineOptions}
              value={machineNumber}
              onChange={(opt) => opt.value && setMachineNumber(opt.value)}
              placeholder={machineOptions.length === 0 ? 'No machines — add one in Settings' : 'Select Machine'}
              disabled={machineOptions.length === 0}
            />
            {machineBusy && <p className="form-hint text-danger">This machine already has a run in progress. Resume or complete it first.</p>}
          </div>
          <div className="form-group">
            <label className="form-label">Operator<span className="req">*</span></label>
            <div className="input-affix">
              <span className="affix"><User size={14} /></span>
              <input type="text" value={operator} onChange={e => setOperator(e.target.value)} required />
            </div>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Raw Material Batch<span className="req">*</span></label>
          <CustomDropdown
            options={batchOptions}
            value={stockId}
            onChange={(opt) => handleBatchChange({ target: { value: opt.value } })}
            placeholder={batchOptions.length === 0 ? 'No free raw material in godown' : 'Select batch from godown'}
            disabled={batchOptions.length === 0}
          />
        </div>

        <div className="form-group">
          <label className="form-label">Raw Material to Load<span className="req">*</span></label>
          <div className="input-affix" style={startOver ? { borderColor: 'var(--color-danger)' } : undefined}>
            <input type="number" step="any" min="0" value={plannedRaw} onChange={e => setPlannedRaw(e.target.value)} required placeholder="0" />
            <span className="affix">KG</span>
          </div>
          {startBatch && (
            <p className={`form-hint ${startOver ? 'text-danger' : ''}`}>
              {startOver
                ? `Only ${fmtNum(startFree)} KG is free in this batch.`
                : Number(plannedRaw) > 0 && Number(plannedRaw) < startFree
                  ? `Loading ${fmtNum(plannedRaw)} of ${fmtNum(startFree)} KG · ${fmtNum(startFree - Number(plannedRaw))} KG stays in godown`
                  : `${fmtNum(startFree)} KG free in ${startBatch.batchId} (all of it)`}
            </p>
          )}
        </div>

        <div className="mc-start-note">
          <Disc3 size={18} />
          <div>
            <span className="fw-600">Roll 1 is loaded automatically when the machine starts.</span>
            <span className="cell-sub">
              When it finishes, press <strong>Load Roll 2</strong> on the machine card.
              {startRolls !== null && ` ${startRolls} roll${startRolls !== 1 ? 's' : ''} available for this batch.`}
            </span>
          </div>
        </div>
      </Modal>

      {/* Finish */}
      <Modal
        isOpen={showCompleteModal && !!selectedRun}
        title={selectedRun ? `Finish ${nameOf(selectedRun.machineNumber)}` : 'Finish'}
        subtitle={selectedRun ? `${selectedRun.stockBatchId} · ${fmtNum(selectedRun.plannedRawQuantity)} KG loaded · ran ${fmtMs(runMs(selectedRun))}` : ''}
        size="md"
        onClose={() => setShowCompleteModal(false)}
        onSubmit={handleCompleteRun}
        footer={
          <>
            <button type="button" onClick={() => setShowCompleteModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-success" disabled={cReadyTooHigh}><Check size={16} /> Finish</button>
          </>
        }
      >
        {selectedRun && (
          <>
            <p className="fm-packing">
              Packing <strong>{readyProductType || 'no product'}{readyProductType && packetSize ? ` · ${packetSize}g` : ''}</strong>
            </p>

            <div className="form-group">
              <label className="form-label">Ready Weight<span className="req">*</span></label>
              <div className="input-affix fm-big" style={cReadyTooHigh ? { borderColor: 'var(--color-danger)' } : undefined}>
                <input type="number" step="any" min="0" value={readyWeight} onChange={handleWeightChange} required placeholder="0" autoFocus />
                <span className="affix">KG</span>
              </div>
              {cReadyTooHigh
                ? <p className="form-hint text-danger">More than the {fmtNum(cRaw)} KG used. Please check.</p>
                : <p className="form-hint">Weight of all packed theli</p>}
            </div>

            <div className="form-group">
              <label className="form-label">Rolls Used<span className="req">*</span></label>
              <div className="fm-stepper">
                <button type="button" onClick={() => setActualRolls(String(Math.max(0, cRolls - 1)))} disabled={cRolls <= 0} aria-label="One roll less">−</button>
                <input type="number" min="0" max={Number.isFinite(cRollMax) ? cRollMax : undefined} value={actualRolls} onChange={e => setRollsUsed(e.target.value)} required />
                <button type="button" onClick={() => setRollsUsed(cRolls + 1)} aria-label="One roll more">+</button>
              </div>
              {Number.isFinite(cRollMax) && <p className="form-hint">{cRollMax} roll{cRollMax !== 1 ? 's' : ''} available</p>}
            </div>

            {readyWeight !== '' && !cReadyTooHigh && (
              <div className="fm-result">
                <div>
                  <p className="detail-label">Packets</p>
                  <p className="fm-result-num">{fmtNum(actualPackets)}</p>
                </div>
                <div>
                  <p className="detail-label">Yield</p>
                  <p className="fm-result-num">{cYield}%</p>
                </div>
                {cGap <= 0 && <span className="fm-ok"><Check size={14} /> No loss</span>}
              </div>
            )}

            {readyWeight !== '' && !cReadyTooHigh && cGap > 0 && (
              <div className="mc-waste">
                <p className="fm-waste-title"><strong>{fmtNum(cGap)} KG</strong> short. Why?</p>
                <div className="mc-chips">
                  {wasteReasons.map(r => (
                    <button key={r} type="button" className={`mc-chip ${wasteReason === r ? 'on' : ''}`} onClick={() => setWasteReason(r)}>{r}</button>
                  ))}
                </div>
                {wasteReason === 'Other' && (
                  <input type="text" className="form-control" value={wasteNote} onChange={e => setWasteNote(e.target.value)} placeholder="Type the reason" required />
                )}
                <PhotoPicker value={wastePhoto} onChange={setWastePhoto} />
                {cApproval && <p className="form-hint" style={{ marginBottom: 0 }}><AlertTriangle size={12} /> Admin will check this.</p>}
              </div>
            )}

            <button type="button" className="fm-more" onClick={() => setFinishEdit(v => !v)}>
              {finishEdit ? 'Hide' : 'Change product, raw used or packets'}
            </button>
            {finishEdit && (
              <div className="form-grid fm-more-body">
                <div className="form-group">
                  <label className="form-label">Product</label>
                  <CustomDropdown
                    options={productOptions}
                    value={readyProductType}
                    onChange={(opt) => handleProductChange({ target: { value: opt.value } })}
                    placeholder={settingsProducts.length === 0 ? 'No products in settings' : 'Select Product'}
                    disabled={settingsProducts.length === 0}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Raw Used</label>
                  <div className="input-affix">
                    <input type="number" step="any" min="0" value={actualRaw} onChange={e => setActualRaw(e.target.value)} required />
                    <span className="affix">KG</span>
                  </div>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Packets</label>
                  <div className="input-affix">
                    <input type="number" min="0" value={actualPackets} onChange={e => setActualPackets(e.target.value)} required placeholder="Auto" />
                    <span className="affix">pkts</span>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </Modal>

      {/* Edit */}
      <Modal
        isOpen={showRunEditModal && !!editRun}
        title="Edit Machine Run"
        subtitle={editRun ? `${nameOf(editRun.machineNumber)} · ${editRun.runId}` : ''}
        size="sm"
        onClose={() => setShowRunEditModal(false)}
        onSubmit={handleEditRunSubmit}
        footer={
          <>
            <button type="button" onClick={() => setShowRunEditModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary"><Check size={16} /> Save Changes</button>
          </>
        }
      >
        <div className="form-group">
          <label className="form-label">Raw Material Used<span className="req">*</span></label>
          <div className="input-affix">
            <input type="number" step="any" min="0" value={editActualRaw} onChange={e => setEditActualRaw(e.target.value)} required />
            <span className="affix">KG</span>
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">Ready Weight</label>
          <div className="input-affix">
            <input type="number" step="any" min="0" value={editReadyWeight} onChange={e => setEditReadyWeight(e.target.value)} />
            <span className="affix">KG</span>
          </div>
        </div>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Packets</label>
          <div className="input-affix">
            <input type="number" min="0" value={editPackets} onChange={e => setEditPackets(e.target.value)} />
            <span className="affix">pkts</span>
          </div>
        </div>
      </Modal>
      {/* Pause */}
      <Modal
        isOpen={!!pauseRun}
        title={pauseRun ? `Pause ${nameOf(pauseRun.machineNumber)}` : 'Pause'}
        subtitle="The run stays open — resume it any time to continue"
        size="sm"
        onClose={() => setPauseRun(null)}
        onSubmit={handlePauseSubmit}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setPauseRun(null)}>Cancel</button>
            <button type="submit" className="btn-primary"><Pause size={16} /> Pause Machine</button>
          </>
        }
      >
        <label className="form-label">Why are you pausing?</label>
        <div className="mc-chips mc-chips-neutral">
          {PAUSE_REASONS.map(r => (
            <button key={r} type="button" className={`mc-chip ${pauseReason === r ? 'on' : ''}`} onClick={() => setPauseReason(r)}>{r}</button>
          ))}
        </div>
        <input type="text" className="form-control" value={pauseReason} onChange={e => setPauseReason(e.target.value)} placeholder="Pick one above or type a reason (optional)" />
        <p className="form-hint">Loaded raw material and rolls stay reserved for this run while it is paused.</p>
      </Modal>
    </main>
  );
};
export default MachineTab;
