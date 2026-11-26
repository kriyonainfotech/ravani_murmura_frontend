import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import {
  Truck, ShoppingBag, Download, Edit, Trash2, Eye, Plus, PackageCheck, Clock, IndianRupee, Send, Check, Store } from 'lucide-react';
import { generateChallanPDF, generateSaleBill } from '../../../utils/pdfGenerator';
import AddSaleModal from '../../../components/sale/AddSaleModal';
import ViewSaleModal from '../../../components/sale/ViewSaleModal';
import Modal from '../../../components/common/Modal';
import PageHeader from '../../../components/common/PageHeader';
import CustomDropdown from '../../../components/common/CustomDropdown';
import './DispatchTab.css';
import Pagination from '../../../components/common/Pagination';
import usePagination from '../../../hooks/usePagination';
import { LossSummary } from '../../../components/common/LossSplit';
import { useLossConfig } from '../../../utils/lossSplit';
import { isSuperAdmin } from '../../../utils/sessionGuard';
import PhotoPicker from '../../../components/common/PhotoPicker';

const fmtNum = (n) => {
  const v = Number(n) || 0;
  return Number.isInteger(v) ? v.toLocaleString('en-IN') : v.toLocaleString('en-IN', { maximumFractionDigits: 2 });
};
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-');

const DispatchTab = () => {
  // 'store_dispatch' or 'direct_sale'
  const [activeTab, setActiveTab] = useState('store_dispatch');

  // Store Dispatch State
  const [dispatches, setDispatches] = useState([]);
  const [readyStock, setReadyStock] = useState([]);
  const [stores, setStores] = useState([]);
  const [showDispatchModal, setShowDispatchModal] = useState(false);
  const [isSubmittingDispatch, setIsSubmittingDispatch] = useState(false);

  // Form State
  const [challanNumber, setChallanNumber] = useState('');
  const [readyStockId, setReadyStockId] = useState('');
  const [packetsToDispatch, setPacketsToDispatch] = useState('');
  const [destinationStore, setDestinationStore] = useState('');
  const [destinationAddress, setDestinationAddress] = useState('');
  const [fromAddress, setFromAddress] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverMobileNumber, setDriverMobileNumber] = useState('');
  const [tempoNumberPlate, setTempoNumberPlate] = useState('');
  const [selectedDriverId, setSelectedDriverId] = useState(null);
  const [driverRatePerKg, setDriverRatePerKg] = useState('');
  const [driverRateUnit, setDriverRateUnit] = useState('rupee');
  // Packets found damaged / missing while loading: one number and one reason
  const [showLoss, setShowLoss] = useState(false);
  const [lostPackets, setLostPackets] = useState('');
  const [lostReason, setLostReason] = useState('');
  const [lostNote, setLostNote] = useState('');
  const [lostPhoto, setLostPhoto] = useState('');
  const [showTransport, setShowTransport] = useState(false);
  const lossConfig = useLossConfig();
  const dispatchReasons = (() => {
    const r = lossConfig?.reasons?.DISPATCH || { wastage: [], difference: [] };
    return [...new Set([...r.wastage, ...r.difference].filter(x => x !== 'Other')), 'Other'];
  })();

  // Edit State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editDispatch, setEditDispatch] = useState(null);
  const [editChallanNumber, setEditChallanNumber] = useState('');
  const [editPackets, setEditPackets] = useState('');
  const [editWeight, setEditWeight] = useState('');
  const [editWeightUnit, setEditWeightUnit] = useState('KG');

  // Direct Sale State
  const [directSales, setDirectSales] = useState([]);
  const [registeredDrivers, setRegisteredDrivers] = useState([]);
  const [showSaleModal, setShowSaleModal] = useState(false);
  const [viewSale, setViewSale] = useState(null);

  useEffect(() => {
    fetchDispatches();
    fetchReadyStock();
    fetchStores();
    fetchDirectSales();
    fetchDrivers();
  }, []);

  const fetchDrivers = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/drivers`);
      if (Array.isArray(res.data)) setRegisteredDrivers(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchDispatches = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/dispatch`);
      setDispatches(res.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchReadyStock = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/dispatch/ready-stock`);
      setReadyStock(res.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchStores = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/stores`);
      setStores(res.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchDirectSales = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/sales?sellFrom=Packaging%20Godown`);
      setDirectSales(res.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const selectedStockObj = readyStock.find(s => s._id === readyStockId);
  const pSize = Number(selectedStockObj?.packetSizeGrams) || (selectedStockObj?.costing?.packetsPerKg ? 1000 / selectedStockObj.costing.packetsPerKg : 200);
  const calculatedWeightKg = selectedStockObj && packetsToDispatch
    ? ((Number(packetsToDispatch) * pSize) / 1000).toFixed(2)
    : 0;
  const numWeightKg = Number(calculatedWeightKg) || 0;
  const numRate = Number(driverRatePerKg) || 0;
  const calculatedFreight = driverRateUnit === 'paise'
    ? Math.round((numWeightKg * numRate / 100) * 100) / 100
    : Math.round((numWeightKg * numRate) * 100) / 100;

  const handleDispatch = async (e) => {
    e.preventDefault();
    if (isSubmittingDispatch) return;

    if (!readyStockId) {
      alert('Please select a ready stock batch');
      return;
    }
    if (!destinationStore.trim()) {
      alert('Pick the store');
      return;
    }
    if (!(dQty > 0)) {
      alert('Enter how many packets to send');
      return;
    }
    if (driverMobileNumber && driverMobileNumber.length !== 10) {
      setShowTransport(true);
      alert('Driver mobile must be 10 digits');
      return;
    }
    if (selectedStockObj && dTaken > selectedStockObj.availablePackets) {
      alert(`Only ${selectedStockObj.availablePackets} packets available${dLost > 0 ? ` (${dTaken} needed incl. ${dLost} damaged / missing)` : ''}`);
      return;
    }
    if (dLost > 0 && !Number.isInteger(dLost)) {
      alert('Damaged / missing packets must be a whole number');
      return;
    }
    if (dLost > 0 && !lostReason) {
      alert(`${dLost} packets damaged / missing. Pick a reason.`);
      return;
    }
    if (dLost > 0 && lostReason === 'Other' && !lostNote.trim()) {
      alert('Type the reason');
      return;
    }

    setIsSubmittingDispatch(true);
    try {
      const numWeightKg = Number(calculatedWeightKg) || 0;
      const numRate = Number(driverRatePerKg) || 0;
      const calculatedFreight = driverRateUnit === 'paise'
        ? Math.round((numWeightKg * numRate / 100) * 100) / 100
        : Math.round((numWeightKg * numRate) * 100) / 100;

      await axios.post(`${import.meta.env.VITE_API_URL}/dispatch`, {
        dispatchId: challanNumber ? challanNumber.trim() : undefined,
        readyStockId,
        packetsToDispatch: Number(packetsToDispatch),
        destinationStore,
        destinationAddress,
        fromAddress,
        driverId: selectedDriverId || undefined,
        driverName,
        driverMobileNumber,
        tempoNumberPlate,
        driverRatePerKg: numRate,
        driverRateUnit,
        driverFreightTotal: calculatedFreight,
        preparedBy: 'Packaging User',
        // Damaged / missing packets are saved as wastage with one reason
        dispatchLoss: dLost > 0 ? {
          wastageQty: dLost, wastageReason: lostReason, wastageNote: lostNote.trim(),
          differenceQty: 0, differenceReason: '', differenceNote: '',
          ...(lostPhoto ? { photo: lostPhoto } : {})
        } : undefined
      });
      setShowDispatchModal(false);

      fetchDispatches();
      fetchReadyStock();
    } catch (err) {
      alert(err.response?.data?.message || 'Error creating dispatch');
    } finally {
      setIsSubmittingDispatch(false);
    }
  };

  const driverDropdownOptions = useMemo(() => {
    const list = [];
    const seen = new Set();

    // 1. Registered drivers from Driver Management (with tempo/vehicle number and default rate)
    registeredDrivers.forEach(d => {
      const k = (d.name || '').trim().toLowerCase();
      if (!k) return;
      seen.add(k);
      const vehicle = d.vehicleNumber ? `${d.vehicleNumber}` : (d.vehicleType || 'Tempo');
      const rLabel = d.defaultRatePerKg ? ` · ${d.rateUnit === 'paise' ? `${d.defaultRatePerKg}p` : `₹${d.defaultRatePerKg}`}/KG` : '';
      list.push({
        label: `${d.name} (${vehicle}${rLabel})`,
        value: d.name,
        driver: d
      });
    });

    // 2. Previously used dispatches (in case any was entered manually)
    dispatches.forEach(d => {
      const k = (d.driverName || '').trim().toLowerCase();
      if (k && !seen.has(k)) {
        seen.add(k);
        const t = d.tempoNumberPlate ? ` (${d.tempoNumberPlate})` : '';
        list.push({
          label: `${d.driverName}${t}`,
          value: d.driverName,
          mobile: d.driverMobileNumber || '',
          tempo: d.tempoNumberPlate || '',
          ratePerKg: d.driverRatePerKg,
          rateUnit: d.driverRateUnit
        });
      }
    });

    return list;
  }, [registeredDrivers, dispatches]);

  const handleDriverSelect = (opt) => {
    const val = opt?.value || opt?.label || '';
    setDriverName(val);
    const d = opt?.driver || registeredDrivers.find(x =>
      (x.name || '').toLowerCase() === val.toLowerCase() ||
      (x._id && x._id === opt?.value)
    );
    if (d) {
      setSelectedDriverId(d._id);
      setDriverName(d.name);
      setDriverMobileNumber(d.phone || '');
      setTempoNumberPlate(d.vehicleNumber || '');
      if (d.defaultRatePerKg != null && d.defaultRatePerKg !== '') {
        setDriverRatePerKg(String(d.defaultRatePerKg));
      }
      if (d.rateUnit) {
        setDriverRateUnit(d.rateUnit);
      }
    } else {
      setSelectedDriverId(null);
      if (opt?.mobile) setDriverMobileNumber(opt.mobile);
      if (opt?.tempo) setTempoNumberPlate(opt.tempo);
      if (opt?.ratePerKg != null && opt.ratePerKg > 0) setDriverRatePerKg(String(opt.ratePerKg));
      if (opt?.rateUnit) setDriverRateUnit(opt.rateUnit);
    }
  };

  const handleAddDriver = (newDriver) => {
    const clean = (newDriver || '').trim();
    const d = registeredDrivers.find(x =>
      clean.toLowerCase() === (x.name || '').toLowerCase() ||
      clean.toLowerCase().startsWith((x.name || '').toLowerCase())
    );
    if (d) {
      setSelectedDriverId(d._id);
      setDriverName(d.name);
      setDriverMobileNumber(d.phone || '');
      setTempoNumberPlate(d.vehicleNumber || '');
      if (d.defaultRatePerKg != null && d.defaultRatePerKg !== '') {
        setDriverRatePerKg(String(d.defaultRatePerKg));
      }
      if (d.rateUnit) {
        setDriverRateUnit(d.rateUnit);
      }
      return;
    }
    setDriverName(clean);
    setSelectedDriverId(null);
  };

  const handleStoreSelect = (e) => {
    const selectedName = e.target.value;
    setDestinationStore(selectedName);
    const matchedStore = stores.find(s => s.name?.toLowerCase() === selectedName.toLowerCase());
    if (matchedStore && matchedStore.address && !destinationAddress) {
      setDestinationAddress(matchedStore.address);
    }
  };

  const handleEditClick = (d) => {
    setEditDispatch(d);
    setEditChallanNumber(d.dispatchId || '');
    setEditPackets(d.packetsDispatched || d.packetsToDispatch || 0);
    setEditWeight(d.weightDispatched || d.weightToDispatchKg || 0);
    setEditWeightUnit('KG');
    setShowEditModal(true);
  };

  const handleWeightUnitToggle = (unit) => {
    if (unit === editWeightUnit) return;
    setEditWeightUnit(unit);
    if (editWeight !== '') {
      const num = Number(editWeight);
      if (!isNaN(num)) {
        const converted = unit === 'GM' ? Number((num * 1000).toFixed(4)) : Number((num / 1000).toFixed(4));
        setEditWeight(String(converted));
      }
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    try {
      const weightKg = editWeightUnit === 'GM' ? Number(editWeight) / 1000 : Number(editWeight);
      await axios.put(`${import.meta.env.VITE_API_URL}/dispatch/${editDispatch._id}`, {
        dispatchId: editChallanNumber ? editChallanNumber.trim() : undefined,
        packetsDispatched: Number(editPackets),
        weightDispatched: weightKg
      });
      setShowEditModal(false);
      fetchDispatches();
    } catch (err) {
      alert(err.response?.data?.message || 'Error updating dispatch');
    }
  };

  const handleDeleteDispatch = async (id) => {
    if (!window.confirm('Are you sure you want to delete this dispatch? Ready stock will be restored.')) return;
    try {
      await axios.delete(`${import.meta.env.VITE_API_URL}/dispatch/${id}`);
      fetchDispatches();
      fetchReadyStock();
    } catch (err) {
      alert(err.response?.data?.message || 'Error deleting dispatch');
    }
  };

  const handleDeleteSale = async (id) => {
    if (!window.confirm('Are you sure you want to delete this sale?')) return;
    try {
      await axios.delete(`${import.meta.env.VITE_API_URL}/sales/${id}`);
      fetchDirectSales();
      fetchReadyStock();
    } catch (err) {
      alert(err.response?.data?.message || 'Error deleting sale');
    }
  };

  const readyStockOptions = readyStock.map(s => {
    const ppk = s.costing?.packetsPerKg || (s.packetSizeGrams > 0 ? 1000 / s.packetSizeGrams : 5);
    const pkts = Number(s.availablePackets) > 0 ? Number(s.availablePackets) : Math.floor((Number(s.availableWeightKg) || 0) * ppk);
    const sizePart = (s.packetSizeGrams && s.packetSizeGrams !== 1000) ? ` (${s.packetSizeGrams}g)` : (ppk > 0 ? ` (${Math.round(1000 / ppk)}g)` : '');
    return {
      label: `${s.productType}${sizePart} · ${fmtNum(pkts)} theli available (${fmtNum(s.availableWeightKg)} KG)`,
      value: s._id
    };
  });
  const storeOptions = [
    { label: 'Super Admin', value: 'Super Admin' },
    ...stores
      .filter(st => (st.name || '').trim().toLowerCase() !== 'super admin')
      .map(st => ({
        label: st.mobileNumber ? `${st.name} (${st.mobileNumber})` : st.name,
        value: st.name
      }))
  ];

  // A dispatch counts as received once the store confirms it
  const isReceived = (d) => !!(d && (d.isReceivedAtShop || String(d.status).toUpperCase() === 'RECEIVED'));

  const stats = {
    dispatches: dispatches.length,
    packetsSent: dispatches.reduce((a, d) => a + (Number(d.packetsToDispatch) || 0), 0),
    kgSent: dispatches.reduce((a, d) => a + (Number(d.weightToDispatchKg) || 0), 0),
    awaiting: dispatches.filter(d => !isReceived(d)).length,
    sales: directSales.length,
    revenue: directSales.reduce((a, s) => a + (Number(s.finalAmount) || 0), 0),
    profit: directSales.reduce((a, s) => a + (Number(s.totalProfit) || 0), 0),
    pending: directSales.filter(s => s.paymentStatus !== 'Paid').length,
  };
  const readyPackets = readyStock.reduce((a, s) => {
    const ppk = s.costing?.packetsPerKg || (s.packetSizeGrams > 0 ? 1000 / s.packetSizeGrams : 5);
    const pkts = Number(s.availablePackets) > 0 ? Number(s.availablePackets) : Math.floor((Number(s.availableWeightKg) || 0) * ppk);
    return a + pkts;
  }, 0);

  // ---- new dispatch preview ----
  const sPpk = selectedStockObj?.costing?.packetsPerKg || (selectedStockObj?.packetSizeGrams > 0 ? 1000 / selectedStockObj.packetSizeGrams : 5);
  const dAvail = selectedStockObj
    ? (Number(selectedStockObj.availablePackets) > 0
        ? Number(selectedStockObj.availablePackets)
        : Math.floor((Number(selectedStockObj.availableWeightKg) || 0) * sPpk))
    : 0;
  const dQty = Number(packetsToDispatch) || 0;
  const dLost = showLoss ? Math.max(0, Number(lostPackets) || 0) : 0;
  const dTaken = dQty + dLost;
  const dOver = !!selectedStockObj && dTaken > dAvail;

  // Pick a batch and send all of it by default (minus anything marked damaged)
  const chooseBatch = (id) => {
    setReadyStockId(id);
    const s = readyStock.find(x => x._id === id);
    if (s) {
      const ppk = s.costing?.packetsPerKg || (s.packetSizeGrams > 0 ? 1000 / s.packetSizeGrams : 5);
      const avail = Number(s.availablePackets) > 0 ? Number(s.availablePackets) : Math.floor((Number(s.availableWeightKg) || 0) * ppk);
      setPacketsToDispatch(String(Math.max(0, avail - dLost)));
    } else {
      setPacketsToDispatch('');
    }
  };

  // Store, address and tempo start blank: a pre-filled value looks like someone already entered it
  const openDispatch = async () => {
    const first = readyStock.find(s => Number(s.availablePackets) > 0 || Number(s.availableWeightKg) > 0);
    setReadyStockId(first ? first._id : '');
    if (first) {
      const ppk = first.costing?.packetsPerKg || (first.packetSizeGrams > 0 ? 1000 / first.packetSizeGrams : 5);
      const avail = Number(first.availablePackets) > 0 ? Number(first.availablePackets) : Math.floor((Number(first.availableWeightKg) || 0) * ppk);
      setPacketsToDispatch(String(avail));
    } else {
      setPacketsToDispatch('');
    }
    setDestinationStore('');
    setDestinationAddress('');
    setFromAddress('');
    setSelectedDriverId(null);
    setDriverName('');
    setDriverMobileNumber('');
    setTempoNumberPlate('');
    setDriverRatePerKg('');
    setDriverRateUnit('rupee');
    setShowLoss(false);
    setLostPackets('');
    setLostReason('');
    setLostNote('');
    setLostPhoto('');
    setShowTransport(true);
    fetchDrivers();
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/dispatch/next-challan-id`);
      setChallanNumber(res.data?.nextChallanId || 'CH-1');
    } catch {
      setChallanNumber('CH-1');
    }
    setShowDispatchModal(true);
  };

  // Damaged packets come out of the same stock, so lower what is sent when "all" was picked
  const handleLostChange = (val) => {
    const prevLost = dLost;
    setLostPackets(val);
    const nextLost = Math.max(0, Number(val) || 0);
    if (selectedStockObj && dQty + prevLost === dAvail) setPacketsToDispatch(String(Math.max(0, dAvail - nextLost)));
  };

  // ---- edit preview ----
  const editSizeG = Number(editDispatch?.packetSizeGrams) || 0;
  const handleEditPackets = (val) => {
    setEditPackets(val);
    if (editSizeG && val !== '') {
      const kg = Math.round(Number(val) * editSizeG) / 1000;
      setEditWeight(editWeightUnit === 'GM' ? String(Number((kg * 1000).toFixed(4))) : String(kg));
    }
  };

  // Pagination (10 rows per page; back to page 1 when filters change)
  const dispatchPager = usePagination(dispatches, 10, activeTab);
  const salePager = usePagination(directSales, 10, activeTab);

  return (
    <main className="page">
      <PageHeader title="Send" subtitle="Send ready stock to a store, or sell from here">
        {activeTab === 'store_dispatch' ? (
          <button onClick={openDispatch} className="btn-primary">
            <Send size={16} /> Send to Store
          </button>
        ) : (
          <button onClick={() => setShowSaleModal(true)} className="btn-primary">
            <Plus size={16} /> New Sale
          </button>
        )}
      </PageHeader>

      <div className="kpi-grid">
        <div className="kpi-card" style={{ '--kpi-color': 'var(--color-success)' }}>
          <span className="kpi-icon"><PackageCheck size={18} /></span>
          <p className="kpi-label">Ready to Send</p>
          <p className="kpi-value">{fmtNum(readyPackets)} <span>theli</span></p>
          <p className="kpi-meta">{readyStock.length} batch{readyStock.length !== 1 ? 'es' : ''} in ready stock</p>
        </div>
        <div className="kpi-card" style={{ '--kpi-color': '#2a78d6' }}>
          <span className="kpi-icon"><Truck size={18} /></span>
          <p className="kpi-label">Sent to Stores</p>
          <p className="kpi-value">{fmtNum(stats.packetsSent)} <span>theli</span></p>
          <p className="kpi-meta">{stats.dispatches} challan{stats.dispatches !== 1 ? 's' : ''} · {fmtNum(stats.kgSent)} KG</p>
        </div>
        <div className="kpi-card" style={{ '--kpi-color': 'var(--color-warning)' }}>
          <span className="kpi-icon"><Clock size={18} /></span>
          <p className="kpi-label">Awaiting Store</p>
          <p className="kpi-value">{stats.awaiting}</p>
          <p className="kpi-meta">not yet confirmed by store</p>
        </div>
        <div className="kpi-card" style={{ '--kpi-color': 'var(--color-primary)' }}>
          <span className="kpi-icon"><IndianRupee size={18} /></span>
          <p className="kpi-label">Direct Sales</p>
          <p className="kpi-value">₹{fmtNum(Math.round(stats.revenue))}</p>
          <p className="kpi-meta">{stats.sales} bill{stats.sales !== 1 ? 's' : ''} · profit ₹{fmtNum(Math.round(stats.profit))}</p>
        </div>
      </div>

      <div className="tabs">
        <button type="button" className={`tab ${activeTab === 'store_dispatch' ? 'active' : ''}`} onClick={() => setActiveTab('store_dispatch')} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Truck size={16} /> Store Dispatch <span className="tab-count">{dispatches.length}</span>
        </button>
        <button type="button" className={`tab ${activeTab === 'direct_sale' ? 'active' : ''}`} onClick={() => setActiveTab('direct_sale')} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <ShoppingBag size={16} /> Direct Sale <span className="tab-count">{directSales.length}</span>
        </button>
      </div>

      {/* 1. STORE DISPATCH VIEW */}
      {activeTab === 'store_dispatch' && (
        <>
        <div className="table-card">
          <table className="data-table">
            <thead>
              <tr>
                <th>Challan</th>
                <th>Product</th>
                <th>Theli / Qty</th>
                <th>Store</th>
                <th>Transport</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {dispatchPager.pageItems.map(d => (
                <tr key={d._id}>
                  <td data-label="Challan" className="cell-primary">
                    {d.dispatchId}
                    <span className="cell-sub" style={{ fontWeight: 400 }}>{fmtDate(d.dispatchedAt)}</span>
                  </td>
                  <td data-label="Product">
                    <span className="fw-600">{d.productType}</span> <span className="text-muted">({d.packetSizeGrams}g)</span>
                    <span className="cell-sub">Batch: {d.stockBatchId || d.productionBatchId || 'N/A'}</span>
                  </td>
                  <td data-label="Theli / Qty">
                    <span className="fw-600">{fmtNum(d.packetsToDispatch)} theli</span>
                    <span className="cell-sub">{fmtNum(d.weightToDispatchKg)} KG</span>
                  </td>
                  <td data-label="Store">
                    <span className="dp-store"><Store size={14} />{d.destinationStore}</span>
                  </td>
                  <td data-label="Transport">
                    {d.driverName || '-'}
                    {d.tempoNumberPlate && <span className="cell-sub">{d.tempoNumberPlate}</span>}
                    {d.driverFreightTotal > 0 && <span className="cell-sub text-success" style={{ fontWeight: 600 }}>₹{fmtNum(d.driverFreightTotal)}</span>}
                  </td>
                  <td data-label="Status" className="cell-status">
                    <span className={`badge ${isReceived(d) ? 'badge-success' : 'badge-warning'}`}>
                      {isReceived(d) ? 'Received' : 'Sent to Store'}
                    </span>
                  </td>
                  <td data-label="Actions" className="cell-actions">
                    <div className="action-group">
                      <button className="icon-btn download" onClick={() => generateChallanPDF(d)} title="Download Challan"><Download size={16} /></button>
                      <button className="icon-btn edit" onClick={() => handleEditClick(d)} title="Edit"><Edit size={16} /></button>
                      <button className="icon-btn delete" onClick={() => handleDeleteDispatch(d._id)} title="Delete"><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {dispatches.length === 0 && (
                <tr><td colSpan="7" className="cell-empty">Nothing sent yet. Press "Send to Store" to send ready packets.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={dispatchPager.page} totalPages={dispatchPager.totalPages} onPageChange={dispatchPager.setPage} />
        </>
      )}

      {/* 2. DIRECT SALE VIEW */}
      {activeTab === 'direct_sale' && (
        <>
        <div className="table-card">
          <table className="data-table">
            <thead>
              <tr>
                <th>Bill</th>
                <th>Customer</th>
                <th>Items</th>
                <th className="text-right">Amount</th>
                <th>Payment</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {salePager.pageItems.map(sale => (
                <tr key={sale._id}>
                  <td data-label="Bill" className="cell-primary">
                    {sale.saleId}
                    <span className="cell-sub" style={{ fontWeight: 400 }}>{fmtDate(sale.saleDate)}</span>
                  </td>
                  <td data-label="Customer">
                    <span className="fw-600">{sale.customerName || 'Walk-in'}</span>
                    {sale.customerMobile && <span className="cell-sub">+91 {sale.customerMobile}</span>}
                  </td>
                  <td data-label="Items" className="cell-full">
                    <span className="fw-600">{fmtNum(sale.totalTheli)} pkts</span>
                    <span className="cell-sub">{sale.items.map(it => `${it.productName} ${it.packetSizeGrams}g × ${it.quantityTheli}`).join(', ')}</span>
                  </td>
                  <td data-label="Amount" className="text-right cell-right">
                    <span className="fw-600">₹{(sale.finalAmount || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
                    <span className={`cell-sub ${sale.totalProfit >= 0 ? 'text-success' : 'text-danger'}`}>profit ₹{(sale.totalProfit || 0).toFixed(2)}</span>
                  </td>
                  <td data-label="Payment" className="cell-status">
                    <span className={`badge ${sale.paymentStatus === 'Paid' ? 'badge-success' : 'badge-warning'}`}>
                      {sale.paymentMode} · {sale.paymentStatus}
                    </span>
                  </td>
                  <td data-label="Actions" className="cell-actions">
                    <div className="action-group">
                      <button className="icon-btn download" onClick={() => generateSaleBill(sale)} title="Download Bill"><Download size={16} /></button>
                      <button className="icon-btn view" onClick={() => setViewSale(sale)} title="View"><Eye size={16} /></button>
                      <button className="icon-btn delete" onClick={() => handleDeleteSale(sale._id)} title="Delete"><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {directSales.length === 0 && (
                <tr><td colSpan="6" className="cell-empty">No direct sales yet. Click "New Sale" to sell packets straight from the packaging godown.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={salePager.page} totalPages={salePager.totalPages} onPageChange={salePager.setPage} />
        </>
      )}

      {/* MODAL: NEW DISPATCH */}
      <Modal
        isOpen={showDispatchModal}
        title="Send to Store"
        subtitle="Filled from last time. Check and send."
        size="lg"
        onClose={() => setShowDispatchModal(false)}
        onSubmit={handleDispatch}
        footer={
          <>
            <button type="button" onClick={() => setShowDispatchModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary" disabled={isSubmittingDispatch || dOver}>
              <Send size={16} /> {isSubmittingDispatch ? 'Saving...' : `Send${dQty > 0 && !dOver ? ` ${fmtNum(dQty)} pkts` : ''}`}
            </button>
          </>
        }
      >
        <div className="form-grid">
          <div className="form-group">
            <label className="form-label">Challan Number<span className="req">*</span></label>
            <input
              type="text"
              className="form-control"
              value={challanNumber}
              onChange={e => setChallanNumber(e.target.value.toUpperCase())}
              placeholder="e.g. CH-1"
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Stock from<span className="req">*</span></label>
            <CustomDropdown
              options={readyStockOptions}
              value={readyStockId}
              onChange={(opt) => chooseBatch(opt.value)}
              placeholder={readyStock.length === 0 ? 'No ready stock available' : 'Select ready stock'}
              disabled={readyStock.length === 0}
            />
          </div>
        </div>

        <div className="form-grid">
          <div className="form-group">
            <label className="form-label">Theli to Send<span className="req">*</span></label>
            <div className="input-affix dp-big" style={dOver ? { borderColor: 'var(--color-danger)' } : undefined}>
              <input type="number" min="1" value={packetsToDispatch} onChange={e => setPacketsToDispatch(e.target.value)} placeholder="0" required />
              <span className="affix">theli</span>
            </div>
            {selectedStockObj && (
              <p className={`form-hint ${dOver ? 'text-danger' : ''}`}>
                {dOver
                  ? `Only ${fmtNum(dAvail)} theli available`
                  : dTaken === dAvail
                    ? `All ${fmtNum(dAvail)} theli · ${calculatedWeightKg} KG`
                    : `${fmtNum(dAvail - dTaken)} theli stay · ${calculatedWeightKg} KG`}
              </p>
            )}
          </div>
          <div className="form-group">
            <label className="form-label">Store<span className="req">*</span></label>
            <CustomDropdown
              options={storeOptions}
              value={destinationStore}
              onChange={(opt) => handleStoreSelect({ target: { value: opt.value } })}
              onAddNew={(text) => { setDestinationStore(text); setDestinationAddress(''); }}
              placeholder="Select or type store"
            />
            {(() => {
              if (destinationStore === 'Super Admin') {
                return <p className="form-hint">Super Admin (Main Head Office / Godown)</p>;
              }
              const st = stores.find(s => s.name === destinationStore);
              return st?.mobileNumber ? <p className="form-hint">Store mobile: +91 {st.mobileNumber}</p> : null;
            })()}
          </div>
        </div>

        {selectedStockObj && (
          <button
            type="button"
            className="dp-link"
            onClick={() => {
              // Closing it gives the damaged packets back to "send all"
              if (showLoss && dQty + dLost === dAvail) setPacketsToDispatch(String(dAvail));
              setShowLoss(v => !v);
            }}
          >
            {showLoss ? 'No theli damaged' : 'Some theli damaged / missing?'}
          </button>
        )}
        {selectedStockObj && showLoss && (
          <div className="pr-short" style={{ marginTop: 10 }}>
            <div className="form-group" style={{ marginBottom: 10 }}>
              <label className="form-label">Damaged / missing theli</label>
              <div className="input-affix" style={{ maxWidth: 200 }}>
                <input type="number" min="0" step="1" value={lostPackets} onChange={e => handleLostChange(e.target.value)} placeholder="0" autoFocus />
                <span className="affix">theli</span>
              </div>
            </div>
            {dLost > 0 && (
              <>
                <p className="pr-short-title"><strong>{fmtNum(dLost)} theli</strong> not sent. Why?</p>
                <div className="pr-chips">
                  {dispatchReasons.map(r => (
                    <button key={r} type="button" className={`pr-chip ${lostReason === r ? 'on' : ''}`} onClick={() => setLostReason(r)}>{r}</button>
                  ))}
                </div>
                {lostReason === 'Other' && (
                  <input type="text" className="form-control" value={lostNote} onChange={e => setLostNote(e.target.value)} placeholder="Type the reason" />
                )}
                <PhotoPicker value={lostPhoto} onChange={setLostPhoto} />
              </>
            )}
          </div>
        )}

        <div className="dp-transport" style={{ marginTop: 16 }}>
          <div className="dp-transport-head" style={{ marginBottom: showTransport ? 14 : 0 }}>
            <span>
              <span className="fw-600" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Truck size={16} /> Tempo Driver &amp; Freight (KG Based)
              </span>
              <span className="cell-sub">
                {driverName || tempoNumberPlate
                  ? `${[driverName, tempoNumberPlate].filter(Boolean).join(' · ')}${calculatedFreight > 0 ? ` · ₹${calculatedFreight.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} freight` : ''}`
                  : 'Optional — select driver/tempo and set rate per KG'}
              </span>
            </span>
            <button type="button" className="btn-secondary btn-sm" onClick={() => setShowTransport(v => !v)}>
              {showTransport ? 'Hide' : (driverName || tempoNumberPlate ? 'Change' : 'Add Details')}
            </button>
          </div>
          {showTransport && (
            <>
              {/* 1. Driver & Vehicle Details */}
              <div className="form-grid-3" style={{ marginTop: 12, marginBottom: 12 }}>
                <div className="form-group">
                  <label className="form-label">Tempo Driver</label>
                  <CustomDropdown
                    options={driverDropdownOptions}
                    value={driverName}
                    onChange={handleDriverSelect}
                    onAddNew={handleAddDriver}
                    placeholder="Select or type driver"
                    placement="auto"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Driver Mobile</label>
                  <div className="input-affix">
                    <span className="affix">+91</span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={driverMobileNumber}
                      onChange={e => setDriverMobileNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      maxLength={10}
                      placeholder="10 digit number"
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Tempo Number Plate</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. GJ 05 AB 1234"
                    value={tempoNumberPlate}
                    onChange={e => setTempoNumberPlate(e.target.value.toUpperCase())}
                  />
                </div>
              </div>

              {/* 2. Rate Per KG with Rupees / Paise Unit Selector */}
              <div className="form-group" style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label className="form-label" style={{ margin: 0 }}>Driver Freight Rate per KG</label>
                  <div className="rate-unit-toggle" style={{ display: 'inline-flex', background: '#e2e8f0', borderRadius: 6, padding: 2 }}>
                    <button
                      type="button"
                      className={`rate-unit-btn ${driverRateUnit === 'rupee' ? 'active' : ''}`}
                      onClick={() => setDriverRateUnit('rupee')}
                      style={{
                        border: 'none',
                        background: driverRateUnit === 'rupee' ? '#fff' : 'transparent',
                        color: driverRateUnit === 'rupee' ? '#dc2626' : '#64748b',
                        fontWeight: 600,
                        fontSize: 11,
                        padding: '2px 8px',
                        borderRadius: 4,
                        cursor: 'pointer'
                      }}
                    >
                      ₹ (Rupees)
                    </button>
                    <button
                      type="button"
                      className={`rate-unit-btn ${driverRateUnit === 'paise' ? 'active' : ''}`}
                      onClick={() => setDriverRateUnit('paise')}
                      style={{
                        border: 'none',
                        background: driverRateUnit === 'paise' ? '#fff' : 'transparent',
                        color: driverRateUnit === 'paise' ? '#dc2626' : '#64748b',
                        fontWeight: 600,
                        fontSize: 11,
                        padding: '2px 8px',
                        borderRadius: 4,
                        cursor: 'pointer'
                      }}
                    >
                      p (Paise)
                    </button>
                  </div>
                </div>
                <div className="input-affix">
                  <span className="affix">{driverRateUnit === 'rupee' ? '₹' : 'paise'}</span>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    className="form-control"
                    value={driverRatePerKg}
                    onChange={(e) => setDriverRatePerKg(e.target.value)}
                    placeholder={driverRateUnit === 'rupee' ? 'e.g. 1.00' : 'e.g. 50'}
                  />
                  <span className="affix">/ KG</span>
                </div>
              </div>

              {/* 3. Live Freight Calculation Bar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#ffffff', padding: '10px 14px', borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 13, flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                <div>
                  <span style={{ color: '#64748b' }}>Calculated Total Freight: </span>
                  <strong>{numWeightKg} KG</strong> × <strong>{driverRatePerKg || 0} {driverRateUnit === 'paise' ? 'paise' : '₹'}</strong> = <strong className="text-success" style={{ fontSize: 14 }}>₹{calculatedFreight.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                </div>
                <div style={{ fontSize: 11, color: '#64748b' }}>
                  Driver advances are managed in <strong>Drivers &amp; Transport</strong>
                </div>
              </div>

              {/* 4. From Address and To Address */}
              <div className="form-grid">
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">From Address</label>
                  <textarea className="form-control" rows={2} value={fromAddress} onChange={e => setFromAddress(e.target.value)} placeholder="Packaging unit address" />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">To Address</label>
                  <textarea className="form-control" rows={2} value={destinationAddress} onChange={e => setDestinationAddress(e.target.value)} placeholder="Store address" />
                </div>
              </div>
            </>
          )}
        </div>
      </Modal>

      {/* MODAL: EDIT */}
      <Modal
        isOpen={showEditModal && !!editDispatch}
        title="Edit Dispatch"
        subtitle={editDispatch ? `${editDispatch.dispatchId} · ${editDispatch.destinationStore}` : ''}
        size="md"
        onClose={() => setShowEditModal(false)}
        onSubmit={handleEditSubmit}
        footer={
          <>
            <button type="button" onClick={() => setShowEditModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary"><Check size={16} /> Save Changes</button>
          </>
        }
      >
        {editDispatch && (
          <>
            <div className="dp-banner">
              <span className="dp-banner-icon"><Truck size={18} /></span>
              <div className="dp-banner-info">
                <span className="fw-600">{editDispatch.productType} {editDispatch.packetSizeGrams}g</span>
                <span className="cell-sub">Batch {editDispatch.stockBatchId || editDispatch.productionBatchId || 'N/A'} · sent {fmtDate(editDispatch.dispatchedAt)}</span>
              </div>
              <span className={`badge ${isReceived(editDispatch) ? 'badge-success' : 'badge-warning'}`}>
                {isReceived(editDispatch) ? 'Received' : 'Sent to Store'}
              </span>
            </div>
            <LossSummary split={editDispatch.dispatchLoss} unit="pkts" title="Damaged / missing while loading" />
            <LossSummary split={editDispatch.receiveLoss} unit="pkts" title={`At store receive · ${fmtNum(editDispatch.receivedPackets)} pkts received`} />
            <div className="form-group" style={{ marginTop: 12 }}>
              <label className="form-label">Challan Number<span className="req">*</span></label>
              <input
                type="text"
                className="form-control"
                value={editChallanNumber}
                onChange={e => setEditChallanNumber(e.target.value.toUpperCase())}
                placeholder="e.g. CH-1"
                required
              />
            </div>
            <div className="form-grid" style={{ marginTop: 12 }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Theli<span className="req">*</span></label>
                <div className="input-affix">
                  <input type="number" min="0" value={editPackets} onChange={e => handleEditPackets(e.target.value)} required />
                  <span className="affix">theli</span>
                </div>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">
                  Weight<span className="req">*</span>
                  <span className="unit-toggle">
                    {['KG', 'GM'].map(u => (
                      <button key={u} type="button" className={editWeightUnit === u ? 'active' : ''} onClick={() => handleWeightUnitToggle(u)}>{u}</button>
                    ))}
                  </span>
                </label>
                <div className="input-affix">
                  <input type="number" step="any" min="0" value={editWeight} onChange={e => setEditWeight(e.target.value)} required />
                  <span className="affix">{editWeightUnit}</span>
                </div>
                <p className="form-hint">
                  {editWeight !== '' && editWeightUnit === 'GM' ? `= ${fmtNum(Number(editWeight) / 1000)} KG · ` : ''}
                  {editSizeG > 0 ? `Auto-filled from theli × ${editSizeG}g` : ''}
                </p>
              </div>
            </div>
          </>
        )}
      </Modal>

      {/* MODAL: DIRECT SALE */}
      <AddSaleModal
        isOpen={showSaleModal}
        onClose={() => setShowSaleModal(false)}
        initialSellFrom="Packaging Godown"
        onSave={async (payload) => {
          await axios.post(`${import.meta.env.VITE_API_URL}/sales`, payload);
          setShowSaleModal(false);
          fetchDirectSales();
          fetchReadyStock();
        }}
      />

      {/* MODAL: VIEW SALE */}
      <ViewSaleModal
        isOpen={!!viewSale}
        onClose={() => setViewSale(null)}
        sale={viewSale}
      />
    </main>
  );
};

export default DispatchTab;
