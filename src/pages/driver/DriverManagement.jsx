import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import PageHeader from '../../components/common/PageHeader';
import Modal from '../../components/common/Modal';
import CustomDatePicker from '../../components/common/CustomDatePicker';
import Pagination from '../../components/common/Pagination';
import {
  Truck, Plus, Search, Eye, Edit, Trash2, Wallet,
  Calendar, Phone, MapPin, IndianRupee, Scale,
  CheckCircle2, Clock, AlertTriangle, ArrowUpRight, History,
  Filter, ArrowRight, ChevronDown, ChevronUp, Layers, List, Receipt,
  ChevronLeft, ChevronRight, CheckCircle, HandCoins
} from 'lucide-react';
import './DriverManagement.css';
import '../team/TeamManagement.css';

const TABS = [
  {
    key: 'directory',
    title: '1. Driver & Tempo Directory',
    subtitle: 'Profiles, tempos, default rates & overall balance',
    icon: Truck
  },
  {
    key: 'feras',
    title: '2. Fera & Advance Hisab',
    subtitle: 'Driver-wise freight, advances & net balance hisab',
    icon: Scale
  },
  {
    key: 'payroll',
    title: '3. Monthly Settlement & Payroll',
    subtitle: 'Month-end freight settlement, advance deductions & balance payment',
    icon: Wallet
  }
];

const VEHICLE_TYPES = ['Tempo', 'Chhota Hathi', 'Pickup', 'Truck', 'Auto / Rickshaw', 'Other'];
const PAYMENT_MODES = ['Cash', 'UPI / GPay', 'Bank Transfer', 'Cheque'];
const ACCOUNT_SOURCES = ['Cash in Hand', 'HDFC Bank', 'ICICI Bank', 'SBI Bank', 'Other'];

const fmtMoney = (n) => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtNum = (n) => (Number(n) || 0).toLocaleString('en-IN');
const fmtDate = (d) => {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch (e) {
    return String(d);
  }
};

const DriverManagement = () => {
  const [activeTab, setActiveTab] = useState('directory'); // 'directory' | 'feras' | 'payroll'
  const itemsPerPage = 10;

  // 1. Directory Tab State
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);

  // 2. Feras & Payroll (Activity) State
  const [activityData, setActivityData] = useState({ trips: [], advances: [], summary: {} });
  const [activityLoading, setActivityLoading] = useState(false);

  // Feras filters & View Mode
  const [feraViewMode, setFeraViewMode] = useState('accordion'); // 'accordion' | 'flat_feras' | 'flat_advances'
  const [collapsedFeraDrivers, setCollapsedFeraDrivers] = useState({});
  const [openFerasMap, setOpenFerasMap] = useState({});
  const [openAdvancesMap, setOpenAdvancesMap] = useState({});
  const [feraSearch, setFeraSearch] = useState('');
  const [feraDriverFilter, setFeraDriverFilter] = useState('All');
  const [feraTypeFilter, setFeraTypeFilter] = useState('All');
  const [feraPage, setFeraPage] = useState(1);

  // Slide 3: Monthly Settlement State
  const currentMonthStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  };
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr());
  const [settlementSearch, setSettlementSearch] = useState('');

  const shiftSelectedMonth = (delta) => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const date = new Date(y, m - 1 + delta, 1);
    const newMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    setSelectedMonth(newMonth);
  };

  const formatMonthLabel = (mStr) => {
    try {
      const [y, m] = mStr.split('-').map(Number);
      return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    } catch (e) {
      return mStr;
    }
  };

  // Add / Edit Driver Modal state
  const [driverModalOpen, setDriverModalOpen] = useState(false);
  const [editingDriver, setEditingDriver] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    vehicleNumber: '',
    vehicleType: 'Tempo',
    defaultRatePerKg: '',
    rateUnit: 'rupee',
    status: 'Active',
    notes: ''
  });
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Advance Modal state
  const [advanceModalOpen, setAdvanceModalOpen] = useState(false);
  const [targetDriver, setTargetDriver] = useState(null);
  const [advanceData, setAdvanceData] = useState({
    amount: '',
    date: new Date(),
    paymentMode: 'Cash',
    paidFrom: 'Cash in Hand',
    reference: '',
    notes: ''
  });
  const [advanceSaving, setAdvanceSaving] = useState(false);

  // Ledger Modal state
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);
  const [selectedDriverLedger, setSelectedDriverLedger] = useState(null);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [ledgerTab, setLedgerTab] = useState('details'); // 'details' | 'trips' | 'advances'

  // Fetch Drivers
  const fetchDrivers = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/drivers`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` }
      });
      setDrivers(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Error fetching drivers:', err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch all driver activity (Feras and Advances date-wise)
  const fetchActivityData = async () => {
    try {
      setActivityLoading(true);
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/drivers/activity/all`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` }
      });
      setActivityData(res.data || { trips: [], advances: [], summary: {} });
    } catch (err) {
      console.error('Error fetching driver activity:', err);
    } finally {
      setActivityLoading(false);
    }
  };

  useEffect(() => {
    fetchDrivers();
    fetchActivityData();
  }, []);

  // Filtered drivers for Slide 1
  const filteredDrivers = useMemo(() => {
    return drivers.filter(d => {
      const matchSearch =
        (d.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (d.phone || '').includes(searchTerm) ||
        (d.vehicleNumber || '').toLowerCase().includes(searchTerm.toLowerCase());
      const matchStatus = statusFilter === 'All' || d.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [drivers, searchTerm, statusFilter]);

  // Overall KPI metrics for Slide 1
  const totalStats = useMemo(() => {
    let weight = 0;
    let freight = 0;
    let advance = 0;
    let due = 0;
    let active = 0;

    drivers.forEach(d => {
      weight += Number(d.totalWeightKg) || 0;
      freight += Number(d.totalFreight) || 0;
      advance += Number(d.totalAdvance) || 0;
      due += Number(d.balanceDue) || 0;
      if (d.status === 'Active') active++;
    });

    return {
      count: drivers.length,
      activeCount: active,
      weight: Math.round(weight * 100) / 100,
      freight: Math.round(freight * 100) / 100,
      advance: Math.round(advance * 100) / 100,
      due: Math.round(due * 100) / 100
    };
  }, [drivers]);

  const totalPages = Math.ceil(filteredDrivers.length / itemsPerPage) || 1;
  const paginatedDrivers = filteredDrivers.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // Filtered trips for Slide 2 (Feras)
  const filteredTrips = useMemo(() => {
    const trips = activityData.trips || [];
    return trips.filter(t => {
      const q = feraSearch.toLowerCase().trim();
      const matchSearch = !q ||
        (t.refId || '').toLowerCase().includes(q) ||
        (t.driverName || '').toLowerCase().includes(q) ||
        (t.tempoNumber || '').toLowerCase().includes(q) ||
        (t.party || '').toLowerCase().includes(q) ||
        (t.item || '').toLowerCase().includes(q);

      const matchDriver = feraDriverFilter === 'All' ||
        String(t.driverId) === String(feraDriverFilter) ||
        (t.driverName && t.driverName.toLowerCase().trim() === feraDriverFilter.toLowerCase().trim());

      const matchType = feraTypeFilter === 'All' || t.tripType === feraTypeFilter;

      return matchSearch && matchDriver && matchType;
    });
  }, [activityData.trips, feraSearch, feraDriverFilter, feraTypeFilter]);

  // Unified Driver Hisab List (Combines Fera Trips & Advances per driver)
  const driverHisabList = useMemo(() => {
    const map = new Map();

    // 1. Initialize from registered drivers
    drivers.forEach(d => {
      const key = String(d._id);
      map.set(key, {
        key,
        driverId: d._id,
        driverName: d.name,
        tempoNumber: d.vehicleNumber || 'Tempo',
        phone: d.phone || '',
        defaultRate: d.defaultRatePerKg || null,
        rateUnit: d.rateUnit || 'rupee',
        driverObj: d,
        trips: [],
        advances: [],
        totalWeightKg: 0,
        totalFreight: 0,
        totalAdvance: 0,
        balanceDue: 0
      });
    });

    // 2. Add all trips (from activityData.trips)
    const allTrips = activityData.trips || [];
    allTrips.forEach(trip => {
      let key = trip.driverId ? String(trip.driverId) : null;
      if (!key && trip.driverName) {
        const found = drivers.find(d => d.name?.toLowerCase().trim() === trip.driverName.toLowerCase().trim());
        key = found ? String(found._id) : trip.driverName;
      }
      if (!key) key = 'Other';

      if (!map.has(key)) {
        map.set(key, {
          key,
          driverId: trip.driverId || null,
          driverName: trip.driverName || 'Tempo Driver',
          tempoNumber: trip.tempoNumber || 'Tempo',
          phone: '',
          defaultRate: null,
          rateUnit: 'rupee',
          driverObj: null,
          trips: [],
          advances: [],
          totalWeightKg: 0,
          totalFreight: 0,
          totalAdvance: 0,
          balanceDue: 0
        });
      }
      const group = map.get(key);
      group.trips.push(trip);
      group.totalWeightKg += Number(trip.weightKg) || 0;
      group.totalFreight += Number(trip.freightAmount) || 0;
    });

    // 3. Add all advances (from activityData.advances)
    const allAdvances = activityData.advances || [];
    allAdvances.forEach(adv => {
      let key = adv.driverId ? String(adv.driverId) : null;
      if (!key && adv.driverName) {
        const found = drivers.find(d => d.name?.toLowerCase().trim() === adv.driverName.toLowerCase().trim());
        key = found ? String(found._id) : adv.driverName;
      }
      if (!key) key = 'Other';

      if (!map.has(key)) {
        map.set(key, {
          key,
          driverId: adv.driverId || null,
          driverName: adv.driverName || 'Tempo Driver',
          tempoNumber: adv.tempoNumber || 'Tempo',
          phone: '',
          defaultRate: null,
          rateUnit: 'rupee',
          driverObj: null,
          trips: [],
          advances: [],
          totalWeightKg: 0,
          totalFreight: 0,
          totalAdvance: 0,
          balanceDue: 0
        });
      }
      const group = map.get(key);
      group.advances.push(adv);
      group.totalAdvance += Number(adv.amount) || 0;
    });

    // 4. Calculate final rounded totals per driver
    const list = Array.from(map.values()).map(g => ({
      ...g,
      totalWeightKg: Math.round(g.totalWeightKg * 100) / 100,
      totalFreight: Math.round(g.totalFreight * 100) / 100,
      totalAdvance: Math.round(g.totalAdvance * 100) / 100,
      balanceDue: Math.round((g.totalFreight - g.totalAdvance) * 100) / 100
    }));

    // Filter by search, driver filter, and fera type
    return list.filter(d => {
      // Driver filter
      const matchDriver = feraDriverFilter === 'All' ||
        String(d.key) === String(feraDriverFilter) ||
        String(d.driverId) === String(feraDriverFilter) ||
        (d.driverName && d.driverName.toLowerCase().trim() === feraDriverFilter.toLowerCase().trim());

      if (!matchDriver) return false;

      // Search filter
      const q = feraSearch.toLowerCase().trim();
      if (q) {
        const matchName = (d.driverName || '').toLowerCase().includes(q);
        const matchPhone = (d.phone || '').includes(q);
        const matchTempo = (d.tempoNumber || '').toLowerCase().includes(q);
        const matchTrip = d.trips.some(t =>
          (t.refId || '').toLowerCase().includes(q) ||
          (t.party || '').toLowerCase().includes(q) ||
          (t.item || '').toLowerCase().includes(q)
        );
        const matchAdv = d.advances.some(a =>
          (a.notes || '').toLowerCase().includes(q) ||
          (a.reference || '').toLowerCase().includes(q)
        );
        if (!matchName && !matchPhone && !matchTempo && !matchTrip && !matchAdv) {
          return false;
        }
      }

      // If fera type filter is applied, only show driver if they have matching trips
      if (feraTypeFilter !== 'All') {
        const hasMatchingTrip = d.trips.some(t => t.tripType === feraTypeFilter);
        if (!hasMatchingTrip) return false;
      }

      return true;
    });
  }, [drivers, activityData.trips, activityData.advances, feraDriverFilter, feraSearch, feraTypeFilter]);

  // Overall Hisab Summary metrics (Fera total, Advance total, Net Due total)
  const hisabSummary = useMemo(() => {
    let freight = 0;
    let advance = 0;
    let weight = 0;
    let tripsCount = 0;
    let advancesCount = 0;

    driverHisabList.forEach(d => {
      const tripsToCount = feraTypeFilter === 'All' ? d.trips : d.trips.filter(t => t.tripType === feraTypeFilter);
      freight += tripsToCount.reduce((s, t) => s + (Number(t.freightAmount) || 0), 0);
      weight += tripsToCount.reduce((s, t) => s + (Number(t.weightKg) || 0), 0);
      tripsCount += tripsToCount.length;
      advance += d.totalAdvance;
      advancesCount += d.advances.length;
    });

    return {
      tripsCount,
      advancesCount,
      weight: Math.round(weight * 100) / 100,
      freight: Math.round(freight * 100) / 100,
      advance: Math.round(advance * 100) / 100,
      due: Math.round((freight - advance) * 100) / 100
    };
  }, [driverHisabList, feraTypeFilter]);

  // Toggle Accordion for Driver Hisab
  const toggleFeraDriver = (key) => {
    setCollapsedFeraDrivers(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleAllFeraDrivers = () => {
    const areAnyCollapsed = Object.values(collapsedFeraDrivers).some(v => v === true);
    if (areAnyCollapsed) {
      setCollapsedFeraDrivers({}); // expand all
    } else {
      const allCollapsed = {};
      driverHisabList.forEach(g => {
        allCollapsed[g.key] = true;
      });
      setCollapsedFeraDrivers(allCollapsed);
    }
  };

  // Helper to check if a date is within the selected month (YYYY-MM)
  const isDateInMonth = (dateVal, monthStr) => {
    if (!dateVal || !monthStr) return false;
    try {
      const d = new Date(dateVal);
      if (isNaN(d.getTime())) return false;
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      return `${y}-${m}` === monthStr;
    } catch (e) {
      return false;
    }
  };

  // Monthly Driver Settlement & Payroll computation (Slide 3)
  const monthlySettlement = useMemo(() => {
    const map = new Map();

    // 1. Add all registered drivers
    drivers.forEach(d => {
      const key = String(d._id);
      map.set(key, {
        key,
        driverId: d._id,
        driverName: d.name,
        tempoNumber: d.vehicleNumber || 'Tempo',
        phone: d.phone || '',
        defaultRate: d.defaultRatePerKg || 0,
        rateUnit: d.rateUnit || 'rupee',
        driverStatus: d.status || 'Active',
        driverObj: d,
        trips: [],
        advances: []
      });
    });

    // 2. Attach trips for selected month
    (activityData.trips || []).forEach(t => {
      if (!isDateInMonth(t.date, selectedMonth)) return;
      const key = t.driverId ? String(t.driverId) : (t.driverName ? t.driverName.toLowerCase().trim() : 'other');
      if (!map.has(key)) {
        map.set(key, {
          key,
          driverId: t.driverId || null,
          driverName: t.driverName || 'Tempo Driver',
          tempoNumber: t.tempoNumber || 'Tempo',
          phone: '',
          defaultRate: t.ratePerKg || 0,
          rateUnit: t.rateUnit || 'rupee',
          driverStatus: 'Active',
          driverObj: null,
          trips: [],
          advances: []
        });
      }
      map.get(key).trips.push(t);
    });

    // 3. Attach advances for selected month
    (activityData.advances || []).forEach(a => {
      if (!isDateInMonth(a.date, selectedMonth)) return;
      const key = a.driverId ? String(a.driverId) : (a.driverName ? a.driverName.toLowerCase().trim() : 'other');
      if (!map.has(key)) {
        map.set(key, {
          key,
          driverId: a.driverId || null,
          driverName: a.driverName || 'Tempo Driver',
          tempoNumber: a.tempoNumber || 'Tempo',
          phone: '',
          defaultRate: 0,
          rateUnit: 'rupee',
          driverStatus: 'Active',
          driverObj: null,
          trips: [],
          advances: []
        });
      }
      map.get(key).advances.push(a);
    });

    // Helper to check if an advance payment is a month-end settlement
    const isSettlement = (a) => {
      const text = `${a.reference || ''} ${a.notes || ''}`.toLowerCase();
      return text.includes('settle') || text.includes('payroll') || text.includes('salary');
    };

    // 4. Calculate figures per driver
    const rows = Array.from(map.values()).map(d => {
      const tripsCount = d.trips.length;
      const totalWeightKg = d.trips.reduce((s, t) => s + (Number(t.weightKg) || 0), 0);
      const grossFreight = d.trips.reduce((s, t) => s + (Number(t.freightAmount) || 0), 0);

      // Operational advances taken during the month
      const operationalAdvances = d.advances.filter(a => !isSettlement(a));
      // Settlement payments given at month-end
      const settlementPayments = d.advances.filter(a => isSettlement(a));

      const advanceDeducted = operationalAdvances.reduce((s, a) => s + (Number(a.amount) || 0), 0);
      const netPayable = Math.max(0, grossFreight - advanceDeducted);
      const paidAmount = settlementPayments.reduce((s, a) => s + (Number(a.amount) || 0), 0);
      const remainingBalance = Math.round(Math.max(0, netPayable - paidAmount) * 100) / 100;

      let status = 'Due';
      if (grossFreight === 0 && advanceDeducted === 0) {
        status = 'No Feras';
      } else if (remainingBalance <= 0) {
        status = 'Paid';
      } else if (paidAmount > 0) {
        status = 'Partial';
      } else {
        status = 'Due';
      }

      return {
        ...d,
        tripsCount,
        totalWeightKg: Math.round(totalWeightKg * 100) / 100,
        grossFreight: Math.round(grossFreight * 100) / 100,
        advanceDeducted: Math.round(advanceDeducted * 100) / 100,
        netPayable: Math.round(netPayable * 100) / 100,
        paidAmount: Math.round(paidAmount * 100) / 100,
        remainingBalance,
        status
      };
    });

    // 5. Filter by search query
    const q = settlementSearch.toLowerCase().trim();
    const filteredRows = rows.filter(r => {
      if (!q) return true;
      return (
        (r.driverName || '').toLowerCase().includes(q) ||
        (r.tempoNumber || '').toLowerCase().includes(q) ||
        (r.phone || '').includes(q)
      );
    });

    // 6. Overall Monthly Summary for KPI Cards
    let totalGross = 0;
    let totalAdvanceDeducted = 0;
    let totalNetPayable = 0;
    let totalPaid = 0;
    let totalRemaining = 0;
    let ferasCount = 0;
    let totalWeightKg = 0;

    filteredRows.forEach(r => {
      totalGross += r.grossFreight;
      totalAdvanceDeducted += r.advanceDeducted;
      totalNetPayable += r.netPayable;
      totalPaid += r.paidAmount;
      totalRemaining += r.remainingBalance;
      ferasCount += r.tripsCount;
      totalWeightKg += r.totalWeightKg;
    });

    return {
      rows: filteredRows,
      summary: {
        totalGross: Math.round(totalGross * 100) / 100,
        totalAdvanceDeducted: Math.round(totalAdvanceDeducted * 100) / 100,
        totalNetPayable: Math.round(totalNetPayable * 100) / 100,
        totalPaid: Math.round(totalPaid * 100) / 100,
        totalRemaining: Math.round(totalRemaining * 100) / 100,
        ferasCount,
        totalWeightKg: Math.round(totalWeightKg * 100) / 100,
        driversCount: filteredRows.length
      }
    };
  }, [drivers, activityData.trips, activityData.advances, selectedMonth, settlementSearch]);

  // Open Month-End Settlement Payment Modal
  const handleOpenSettlePayment = (row) => {
    const d = row.driverObj || drivers.find(drv => String(drv._id) === String(row.driverId)) || {
      _id: row.driverId,
      name: row.driverName,
      vehicleNumber: row.tempoNumber
    };
    setTargetDriver(d);
    setAdvanceData({
      amount: row.remainingBalance > 0 ? String(row.remainingBalance) : '',
      date: new Date(),
      paymentMode: 'Cash',
      paidFrom: 'Cash in Hand',
      reference: `Settlement ${formatMonthLabel(selectedMonth)}`,
      notes: `Monthly Freight Settlement for ${formatMonthLabel(selectedMonth)} (${row.tripsCount} feras)`
    });
    setAdvanceModalOpen(true);
  };

  // Open Add Driver Modal
  const handleOpenAdd = () => {
    setEditingDriver(null);
    setFormData({
      name: '',
      phone: '',
      vehicleNumber: '',
      vehicleType: 'Tempo',
      defaultRatePerKg: '',
      rateUnit: 'rupee',
      status: 'Active',
      notes: ''
    });
    setFormError('');
    setDriverModalOpen(true);
  };

  // Open Edit Driver Modal
  const handleOpenEdit = (driver) => {
    setEditingDriver(driver);
    setFormData({
      name: driver.name || '',
      phone: driver.phone || '',
      vehicleNumber: driver.vehicleNumber || '',
      vehicleType: driver.vehicleType || 'Tempo',
      defaultRatePerKg: driver.defaultRatePerKg ?? '',
      rateUnit: driver.rateUnit || 'rupee',
      status: driver.status || 'Active',
      notes: driver.notes || ''
    });
    setFormError('');
    setDriverModalOpen(true);
  };

  // Save Add/Edit Driver
  const handleSaveDriver = async (e) => {
    if (e) e.preventDefault();
    if (!formData.name.trim()) {
      setFormError('Driver Name is required');
      return;
    }

    if (formData.phone && !/^\d{10}$/.test(formData.phone)) {
      setFormError('Driver mobile number must be exactly 10 digits');
      return;
    }

    setFormSaving(true);
    setFormError('');

    try {
      const payload = {
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        vehicleNumber: formData.vehicleNumber.trim().toUpperCase(),
        vehicleType: formData.vehicleType,
        defaultRatePerKg: Number(formData.defaultRatePerKg) || 0,
        rateUnit: formData.rateUnit === 'paise' ? 'paise' : 'rupee',
        status: formData.status,
        notes: formData.notes
      };

      if (editingDriver) {
        await axios.put(`${import.meta.env.VITE_API_URL}/drivers/${editingDriver._id}`, payload, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` }
        });
      } else {
        await axios.post(`${import.meta.env.VITE_API_URL}/drivers`, payload, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` }
        });
      }

      setDriverModalOpen(false);
      await fetchDrivers();
      await fetchActivityData();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Error saving driver details');
    } finally {
      setFormSaving(false);
    }
  };

  // Delete Driver
  const handleDeleteDriver = async (driver) => {
    if (!window.confirm(`Are you sure you want to delete driver "${driver.name}"?`)) return;
    try {
      await axios.delete(`${import.meta.env.VITE_API_URL}/drivers/${driver._id}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` }
      });
      await fetchDrivers();
      await fetchActivityData();
    } catch (err) {
      alert(err.response?.data?.message || 'Error deleting driver');
    }
  };

  // Open Advance Modal (can be opened with driver or without driver)
  const handleOpenAdvance = (driver = null) => {
    setTargetDriver(driver || (drivers.length > 0 ? drivers[0] : null));
    setAdvanceData({
      amount: '',
      date: new Date(),
      paymentMode: 'Cash',
      paidFrom: 'Cash in Hand',
      reference: '',
      notes: ''
    });
    setAdvanceModalOpen(true);
  };

  // Save Advance
  const handleSaveAdvance = async (e) => {
    if (e) e.preventDefault();
    if (!targetDriver || !targetDriver._id) {
      alert('Please select a driver to give advance to');
      return;
    }
    const amt = Number(advanceData.amount);
    if (!amt || amt <= 0) {
      alert('Please enter a valid advance amount');
      return;
    }

    setAdvanceSaving(true);
    try {
      await axios.post(`${import.meta.env.VITE_API_URL}/drivers/${targetDriver._id}/advance`, {
        amount: amt,
        date: advanceData.date,
        paymentMode: advanceData.paymentMode,
        paidFrom: advanceData.paidFrom,
        reference: advanceData.reference,
        notes: advanceData.notes
      }, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` }
      });

      setAdvanceModalOpen(false);
      await fetchDrivers();
      await fetchActivityData();

      // If ledger is open for this driver, refresh it
      if (selectedDriverLedger && selectedDriverLedger.driver._id === targetDriver._id) {
        handleOpenLedger(targetDriver, ledgerTab);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Error saving advance');
    } finally {
      setAdvanceSaving(false);
    }
  };

  // Open Driver Ledger Modal
  const handleOpenLedger = async (driver, tab = 'details') => {
    setLedgerLoading(true);
    setLedgerModalOpen(true);
    setLedgerTab(tab);
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/drivers/${driver._id}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` }
      });
      setSelectedDriverLedger(res.data);
    } catch (err) {
      console.error('Error fetching driver ledger:', err);
      alert('Could not fetch ledger details');
    } finally {
      setLedgerLoading(false);
    }
  };

  // Delete an advance from driver ledger or from Slide 3
  const handleDeleteAdvance = async (driverId, advanceId) => {
    if (!window.confirm('Are you sure you want to delete this advance payment?')) return;
    try {
      await axios.delete(`${import.meta.env.VITE_API_URL}/drivers/${driverId}/advance/${advanceId}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` }
      });
      await fetchDrivers();
      await fetchActivityData();
      if (selectedDriverLedger) {
        handleOpenLedger({ _id: driverId }, ledgerTab);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Error removing advance');
    }
  };

  // Delete a Fera entry from a driver (unlinks driver and freight from the trip)
  const handleDeleteTrip = async (trip, driverObjOrId) => {
    const tripName = trip.refId ? `"${trip.refId}"` : 'this fera';
    const freightText = trip.freightAmount ? `(₹${fmtMoney(trip.freightAmount)})` : '';
    if (!window.confirm(`Are you sure you want to delete fera entry ${tripName} ${freightText}? This will remove the freight and trip from this driver.`)) {
      return;
    }
    try {
      await axios.delete(`${import.meta.env.VITE_API_URL}/drivers/activity/trip/${trip._id}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` }
      });
      await fetchDrivers();
      await fetchActivityData();
      if (selectedDriverLedger) {
        const dId = driverObjOrId?._id || driverObjOrId || selectedDriverLedger.driver?._id;
        handleOpenLedger({ _id: dId }, ledgerTab);
      }
    } catch (err) {
      console.error('Error deleting fera trip:', err);
      alert(err.response?.data?.message || 'Error removing fera entry');
    }
  };

  return (
    <main className="page driver-page">
      <PageHeader
        title="Drivers & Transport Management"
        subtitle="Manage drivers, set per-KG freight rates in ₹ or Paise, track purchases & dispatches, advances, and settle balances"
      >
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-outline"
            onClick={() => handleOpenAdvance(null)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}
          >
            <Wallet size={16} /> + Give Advance
          </button>
          <button type="button" className="btn-primary" onClick={handleOpenAdd} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Plus size={16} /> Add Driver
          </button>
        </div>
      </PageHeader>

      {/* 3 Slide Tabs Navigation Bar */}
      <div className="driver-slide-nav">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              className={`driver-slide-tab ${isActive ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.key)}
            >
              <div className="driver-tab-icon-box">
                <Icon size={20} />
              </div>
              <div className="driver-tab-titles">
                <span className="driver-tab-title">{tab.title}</span>
                <span className="driver-tab-sub">{tab.subtitle}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* =========================================================================
          SLIDE 1: DRIVER & TEMPO DIRECTORY
          ========================================================================= */}
      {activeTab === 'directory' && (
        <section aria-label="Driver Directory">
          {/* Clean KPI Cards without icon boxes */}
          <div className="driver-stats-grid">
            <div className="driver-stat-card" style={{ '--stat-accent': '#2563eb' }}>
              <div className="driver-stat-info">
                <span className="driver-stat-label">Total Drivers</span>
                <span className="driver-stat-value">{totalStats.count}</span>
                <span className="driver-stat-sub">{totalStats.activeCount} Active Drivers</span>
              </div>
            </div>

            <div className="driver-stat-card" style={{ '--stat-accent': '#9333ea' }}>
              <div className="driver-stat-info">
                <span className="driver-stat-label">Total Transported</span>
                <span className="driver-stat-value">{fmtNum(totalStats.weight)} <small style={{ fontSize: 13, fontWeight: 500 }}>KG</small></span>
                <span className="driver-stat-sub">Across all fera trips</span>
              </div>
            </div>

            <div className="driver-stat-card" style={{ '--stat-accent': '#16a34a' }}>
              <div className="driver-stat-info">
                <span className="driver-stat-label">Total Freight Earned</span>
                <span className="driver-stat-value text-success">₹{fmtMoney(totalStats.freight)}</span>
                <span className="driver-stat-sub">Payable for deliveries</span>
              </div>
            </div>

            <div className="driver-stat-card" style={{ '--stat-accent': '#d97706' }}>
              <div className="driver-stat-info">
                <span className="driver-stat-label">Advances Given</span>
                <span className="driver-stat-value text-warning">₹{fmtMoney(totalStats.advance)}</span>
                <span className="driver-stat-sub">Trip &amp; direct money</span>
              </div>
            </div>

            <div className="driver-stat-card" style={{ '--stat-accent': totalStats.due > 0 ? '#dc2626' : '#16a34a' }}>
              <div className="driver-stat-info">
                <span className="driver-stat-label">Net Balance Due</span>
                <span className={`driver-stat-value ${totalStats.due > 0 ? 'text-danger' : 'text-success'}`}>
                  ₹{fmtMoney(totalStats.due)}
                </span>
                <span className="driver-stat-sub">{totalStats.due > 0 ? 'Pending to pay' : 'Fully settled'}</span>
              </div>
            </div>
          </div>

          {/* Filter and Search Bar */}
          <div className="filter-bar" style={{ marginBottom: 16 }}>
            <div className="search-box">
              <Search size={16} />
              <input
                type="text"
                placeholder="Search driver name, phone, or vehicle number..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="filter-group">
              <select
                className="form-control"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{ width: '140px' }}
              >
                <option value="All">All Status</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>

          {/* Drivers Data Table */}
          <div className="table-card">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Driver Info</th>
                  <th>Vehicle / Tempo</th>
                  <th>Default Rate (Per KG)</th>
                  <th className="text-right">Trips</th>
                  <th className="text-right">Total KG</th>
                  <th className="text-right">Freight (₹)</th>
                  <th className="text-right">Advance (₹)</th>
                  <th className="text-right">Balance Due</th>
                  <th>Status</th>
                  <th className="text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="10" className="cell-empty">Loading drivers...</td>
                  </tr>
                ) : paginatedDrivers.length === 0 ? (
                  <tr>
                    <td colSpan="10" className="cell-empty">
                      {drivers.length === 0
                        ? 'No drivers added yet. Click "+ Add Driver" to register your first tempo driver.'
                        : 'No drivers match your search filter.'}
                    </td>
                  </tr>
                ) : (
                  paginatedDrivers.map((driver) => {
                    const due = Number(driver.balanceDue) || 0;
                    return (
                      <tr
                        key={driver._id}
                        onClick={() => handleOpenLedger(driver, 'details')}
                        style={{ cursor: 'pointer' }}
                        title="Click to view full driver details, feras & payroll"
                      >
                        <td data-label="Driver Info" className="cell-primary">
                          <div style={{ fontWeight: 600, color: '#0f172a' }}>{driver.name}</div>
                          {driver.phone && (
                            <div className="cell-sub" style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                              <Phone size={12} /> +91 {driver.phone}
                            </div>
                          )}
                        </td>

                        <td data-label="Vehicle / Tempo">
                          <div style={{ fontWeight: 600 }}>{driver.vehicleNumber || '—'}</div>
                          <div className="cell-sub">{driver.vehicleType || 'Tempo'}</div>
                        </td>

                        <td data-label="Default Rate">
                          {driver.defaultRatePerKg ? (
                            <span className="driver-pill">
                              {driver.rateUnit === 'paise'
                                ? `${driver.defaultRatePerKg} p / KG`
                                : `₹${driver.defaultRatePerKg} / KG`}
                            </span>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>

                        <td data-label="Trips" className="text-right cell-right">
                          <strong>{driver.totalTrips || 0}</strong>
                        </td>

                        <td data-label="Total KG" className="text-right cell-right">
                          <strong>{fmtNum(driver.totalWeightKg)}</strong> <span className="cell-sub">KG</span>
                        </td>

                        <td data-label="Freight" className="text-right cell-right fw-600 text-success">
                          ₹{fmtMoney(driver.totalFreight)}
                        </td>

                        <td data-label="Advance" className="text-right cell-right fw-600 text-warning">
                          ₹{fmtMoney(driver.totalAdvance)}
                        </td>

                        <td data-label="Balance Due" className="text-right cell-right">
                          <strong className={due > 0 ? 'text-danger' : 'text-success'}>
                            ₹{fmtMoney(due)}
                          </strong>
                        </td>

                        <td data-label="Status" className="cell-status">
                          <span className={`badge ${driver.status === 'Active' ? 'badge-success' : 'badge-neutral'}`}>
                            {driver.status}
                          </span>
                        </td>

                        <td data-label="Actions" className="cell-actions text-center" onClick={e => e.stopPropagation()}>
                          <div className="action-group" style={{ justifyContent: 'center' }}>
                            <button
                              type="button"
                              className="icon-btn view"
                              onClick={() => handleOpenLedger(driver, 'details')}
                              title="View Details, Feras & Payroll"
                            >
                              <History size={16} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              style={{ color: '#d97706' }}
                              onClick={() => handleOpenAdvance(driver)}
                              title="Give Advance"
                            >
                              <Wallet size={16} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn edit"
                              onClick={() => handleOpenEdit(driver)}
                              title="Edit"
                            >
                              <Edit size={16} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn delete"
                              onClick={() => handleDeleteDriver(driver)}
                              title="Delete"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
        </section>
      )}

      {/* =========================================================================
          SLIDE 2: DRIVER HISAB (ACCORDION-WISE: FERA SEPARATE & ADVANCE SEPARATE)
          ========================================================================= */}
      {activeTab === 'feras' && (
        <section aria-label="Driver Hisab & Fera Entries">
          {/* Top Clean Summary KPI Bar - No Icon Boxes */}
          <div className="driver-stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
            <div className="driver-stat-card" style={{ '--stat-accent': '#16a34a' }}>
              <div className="driver-stat-info">
                <span className="driver-stat-label">1. Total Fera Freight</span>
                <span className="driver-stat-value text-success">₹{fmtMoney(hisabSummary.freight)}</span>
                <span className="driver-stat-sub">{hisabSummary.tripsCount} Feras · {fmtNum(hisabSummary.weight)} KG goods transported</span>
              </div>
            </div>

            <div className="driver-stat-card" style={{ '--stat-accent': '#d97706' }}>
              <div className="driver-stat-info">
                <span className="driver-stat-label">2. Total Advances Given</span>
                <span className="driver-stat-value text-warning">₹{fmtMoney(hisabSummary.advance)}</span>
                <span className="driver-stat-sub">{hisabSummary.advancesCount} Total advances recorded</span>
              </div>
            </div>

            <div className="driver-stat-card" style={{ '--stat-accent': hisabSummary.due > 0 ? '#dc2626' : '#16a34a' }}>
              <div className="driver-stat-info">
                <span className="driver-stat-label">3. Net Balance Due</span>
                <span className={`driver-stat-value ${hisabSummary.due > 0 ? 'text-danger' : 'text-success'}`}>
                  ₹{fmtMoney(hisabSummary.due)}
                </span>
                <span className="driver-stat-sub">
                  {hisabSummary.due > 0 ? 'Pending payment to drivers' : 'All balances settled'}
                </span>
              </div>
            </div>
          </div>

          {/* Clean Filter and Controls Bar */}
          <div className="filter-bar" style={{ marginBottom: 16, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <div className="search-box" style={{ flex: '1 1 260px' }}>
              <Search size={16} />
              <input
                type="text"
                placeholder="Search driver name, tempo, phone, challan, party..."
                value={feraSearch}
                onChange={(e) => {
                  setFeraSearch(e.target.value);
                  setFeraPage(1);
                }}
              />
            </div>

            <div className="filter-group">
              <select
                className="form-control"
                value={feraDriverFilter}
                onChange={(e) => {
                  setFeraDriverFilter(e.target.value);
                  setFeraPage(1);
                }}
                style={{ minWidth: '170px' }}
              >
                <option value="All">All Drivers ({drivers.length})</option>
                {drivers.map(d => (
                  <option key={d._id} value={d._id}>{d.name} ({d.vehicleNumber || 'Tempo'})</option>
                ))}
              </select>
            </div>

            <div className="filter-group">
              <select
                className="form-control"
                value={feraTypeFilter}
                onChange={(e) => {
                  setFeraTypeFilter(e.target.value);
                  setFeraPage(1);
                }}
                style={{ minWidth: '150px' }}
              >
                <option value="All">All Fera Types</option>
                <option value="Purchase">Purchase (Raw Materials)</option>
                <option value="Store Dispatch">Store Dispatch (Ready Theli)</option>
                <option value="Raw Transfer">Raw Transfer</option>
              </select>
            </div>

            <button
              type="button"
              className="btn-primary"
              onClick={() => handleOpenAdvance(null)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginLeft: 'auto' }}
            >
              <Wallet size={16} /> + Give Advance / Add Payment
            </button>
          </div>

          {/* Header Bar with Count & Expand/Collapse */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a' }}>
              Driver-Wise Hisab Accordion ({driverHisabList.length} Drivers)
            </div>

            {driverHisabList.length > 0 && (
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={toggleAllFeraDrivers}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, padding: '5px 12px' }}
              >
                {Object.values(collapsedFeraDrivers).some(v => v === true) ? 'Expand All Drivers' : 'Collapse All Drivers'}
              </button>
            )}
          </div>

          {/* DRIVER-WISE ACCORDION VIEW (FERA ALAG & ADVANCE ALAG) */}
          <div className="driver-accordion-list">
              {activityLoading ? (
                <div className="table-card" style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>
                  Loading driver hisab, feras &amp; advances...
                </div>
              ) : driverHisabList.length === 0 ? (
                <div className="table-card" style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>
                  No drivers or hisab match your search filter.
                </div>
              ) : (
                driverHisabList.map(driverGroup => {
                  const isCollapsed = !!collapsedFeraDrivers[driverGroup.key];
                  const isFerasOpen = openFerasMap[driverGroup.key] !== false; // open by default
                  const isAdvancesOpen = !!openAdvancesMap[driverGroup.key]; // closed by default

                  const displayTrips = feraTypeFilter === 'All' ? driverGroup.trips : driverGroup.trips.filter(t => t.tripType === feraTypeFilter);
                  const tripsTotalWeight = displayTrips.reduce((sum, t) => sum + (Number(t.weightKg) || 0), 0);
                  const tripsTotalFreight = displayTrips.reduce((sum, t) => sum + (Number(t.freightAmount) || 0), 0);

                  return (
                    <div key={driverGroup.key} className={`driver-accordion-card ${!isCollapsed ? 'expanded' : ''}`}>
                      {/* Driver Accordion Header */}
                      <div
                        className="driver-accordion-header"
                        onClick={() => toggleFeraDriver(driverGroup.key)}
                      >
                        <div className="driver-acc-left">
                          <div className="driver-acc-avatar">
                            {(driverGroup.driverName || 'D').charAt(0).toUpperCase()}
                          </div>
                          <div className="driver-acc-titles">
                            <div className="driver-acc-name">
                              <span>{driverGroup.driverName}</span>
                              {driverGroup.tempoNumber && (
                                <span className="driver-pill" style={{ fontSize: 11 }}>
                                  <Truck size={12} /> {driverGroup.tempoNumber}
                                </span>
                              )}
                            </div>
                            <div className="driver-acc-sub">
                              {driverGroup.phone && <span><Phone size={11} /> +91 {driverGroup.phone}</span>}
                              {driverGroup.defaultRate ? (
                                <span>Default Rate: {driverGroup.rateUnit === 'paise' ? `${driverGroup.defaultRate} p` : `₹${driverGroup.defaultRate}`} / KG</span>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        {/* Summary Badges on Header */}
                        <div className="driver-acc-metrics" onClick={e => e.stopPropagation()}>
                          <span
                            className="driver-acc-pill success"
                            title="Click to view / hide Fera Entries"
                            style={{ cursor: 'pointer' }}
                            onClick={() => {
                              setCollapsedFeraDrivers(prev => ({ ...prev, [driverGroup.key]: false }));
                              setOpenFerasMap(prev => ({ ...prev, [driverGroup.key]: !isFerasOpen }));
                            }}
                          >
                            <Truck size={13} /> ₹{fmtMoney(driverGroup.totalFreight)} Freight ({driverGroup.trips.length})
                          </span>

                          <span
                            className="driver-acc-pill warning"
                            title="Click to view / hide Advance Payments"
                            style={{ cursor: 'pointer' }}
                            onClick={() => {
                              setCollapsedFeraDrivers(prev => ({ ...prev, [driverGroup.key]: false }));
                              setOpenAdvancesMap(prev => ({ ...prev, [driverGroup.key]: !isAdvancesOpen }));
                            }}
                          >
                            <Wallet size={13} /> ₹{fmtMoney(driverGroup.totalAdvance)} Adv. ({driverGroup.advances.length})
                          </span>

                          <span
                            className={`driver-acc-pill ${driverGroup.balanceDue > 0 ? 'danger' : 'success'}`}
                            style={{ fontWeight: 700 }}
                            title="Net Balance Due"
                          >
                            Bal: ₹{fmtMoney(driverGroup.balanceDue)}
                          </span>

                          {driverGroup.driverObj && (
                            <button
                              type="button"
                              className="btn-outline btn-sm"
                              onClick={() => handleOpenAdvance(driverGroup.driverObj)}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px', fontSize: 11, fontWeight: 600, color: '#d97706', borderColor: '#fde68a' }}
                              title="Give Advance to this driver"
                            >
                              <Plus size={13} /> Give Advance
                            </button>
                          )}

                          <div
                            className="driver-acc-chevron"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFeraDriver(driverGroup.key);
                            }}
                            title={isCollapsed ? 'Expand Hisab' : 'Collapse Hisab'}
                          >
                            <ChevronDown size={18} />
                          </div>
                        </div>
                      </div>

                      {/* Expanded Accordion Body: Separate Accordion for Feras and Advances */}
                      {!isCollapsed && (
                        <div className="hisab-body-wrapper">

                          {/* ==============================================================
                              SUB-ACCORDION 1: FERA ENTRIES (FREIGHT)
                              ============================================================== */}
                          <div className={`driver-sub-accordion ${isFerasOpen ? 'open' : ''}`}>
                            <div
                              className="driver-sub-acc-header"
                              onClick={() => {
                                setOpenFerasMap(prev => ({
                                  ...prev,
                                  [driverGroup.key]: !isFerasOpen
                                }));
                              }}
                              style={{ cursor: 'pointer' }}
                              title={isFerasOpen ? 'Click to collapse Fera Entries' : 'Click to expand Fera Entries'}
                            >
                              <div className="driver-sub-acc-title feras">
                                <Truck size={17} />
                                <span>1. Fera Entries ({displayTrips.length} Feras · {fmtNum(tripsTotalWeight)} KG)</span>
                              </div>
                              <div className="driver-sub-acc-right">
                                <span className="driver-acc-pill success" style={{ fontWeight: 700 }}>
                                  Total Freight: ₹{fmtMoney(tripsTotalFreight)}
                                </span>
                                <div className={`driver-sub-chevron ${isFerasOpen ? 'rotated' : ''}`}>
                                  <ChevronDown size={16} />
                                </div>
                              </div>
                            </div>

                            {isFerasOpen && (
                              <div className="driver-sub-acc-body">
                                <div style={{ overflowX: 'auto' }}>
                                  <table className="data-table" style={{ fontSize: 12, margin: 0 }}>
                                    <thead>
                                      <tr>
                                        <th>Date &amp; Time</th>
                                        <th>Fera Type</th>
                                        <th>Challan / Ref ID</th>
                                        <th>Party / Store / Supplier</th>
                                        <th>Item / Cargo</th>
                                        <th className="text-right">Weight (KG)</th>
                                        <th>Rate / KG</th>
                                        <th className="text-right">Freight (₹)</th>
                                        <th>Status</th>
                                        <th className="text-center">Action</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {displayTrips.length === 0 ? (
                                        <tr>
                                          <td colSpan="10" className="cell-empty" style={{ padding: 20 }}>
                                            No fera trips recorded for this driver.
                                          </td>
                                        </tr>
                                      ) : (
                                        displayTrips.map((trip) => {
                                          const badgeClass =
                                            trip.tripType === 'Purchase' ? 'purchase' :
                                            trip.tripType === 'Store Dispatch' ? 'dispatch' : 'transfer';

                                          return (
                                            <tr key={trip._id}>
                                              <td data-label="Date" className="cell-primary">
                                                <div style={{ fontWeight: 600 }}>{fmtDate(trip.date)}</div>
                                                {trip.date && (
                                                  <div className="cell-sub">
                                                    {new Date(trip.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                                                  </div>
                                                )}
                                              </td>
                                              <td data-label="Fera Type">
                                                <span className={`trip-badge ${badgeClass}`}>{trip.tripType}</span>
                                              </td>
                                              <td data-label="Challan / Ref">
                                                <strong style={{ color: '#0f172a' }}>{trip.refId || '—'}</strong>
                                                {trip.billNumber && <div className="cell-sub">Bill: {trip.billNumber}</div>}
                                              </td>
                                              <td data-label="Party / Store"><span style={{ fontWeight: 500 }}>{trip.party || '—'}</span></td>
                                              <td data-label="Item / Cargo"><span>{trip.item || 'Goods'}</span></td>
                                              <td data-label="Weight" className="text-right cell-right">
                                                <strong>{fmtNum(trip.weightKg)}</strong> <span className="cell-sub">KG</span>
                                              </td>
                                              <td data-label="Rate / KG">
                                                {trip.ratePerKg ? (
                                                  <span className="driver-pill">
                                                    {trip.rateUnit === 'paise' ? `${trip.ratePerKg} p` : `₹${trip.ratePerKg}`} / KG
                                                  </span>
                                                ) : '—'}
                                              </td>
                                              <td data-label="Freight" className="text-right cell-right fw-600 text-success" style={{ fontSize: 13 }}>
                                                ₹{fmtMoney(trip.freightAmount)}
                                              </td>
                                              <td data-label="Status">
                                                <span className={`badge ${trip.status === 'Completed' || trip.status === 'RECEIVED' || trip.status === 'DISPATCHED' ? 'badge-success' : 'badge-neutral'}`}>
                                                  {trip.status || 'Done'}
                                                </span>
                                              </td>
                                              <td data-label="Action" className="cell-actions text-center" onClick={e => e.stopPropagation()}>
                                                <button
                                                  type="button"
                                                  className="icon-btn delete"
                                                  onClick={() => handleDeleteTrip(trip, driverGroup)}
                                                  title={`Delete fera ${trip.refId || ''} from ${driverGroup.driverName}`}
                                                >
                                                  <Trash2 size={15} />
                                                </button>
                                              </td>
                                            </tr>
                                          );
                                        })
                                      )}
                                    </tbody>
                                    {displayTrips.length > 0 && (
                                      <tfoot>
                                        <tr className="hisab-table-footer">
                                          <td colSpan="5">Total Feras: {displayTrips.length} Trips</td>
                                          <td className="text-right">{fmtNum(tripsTotalWeight)} KG</td>
                                          <td></td>
                                          <td className="text-right text-success" style={{ fontSize: 13, fontWeight: 700 }}>
                                            ₹{fmtMoney(tripsTotalFreight)}
                                          </td>
                                          <td></td>
                                          <td></td>
                                        </tr>
                                      </tfoot>
                                    )}
                                  </table>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* ==============================================================
                              SUB-ACCORDION 2: ADVANCE PAYMENTS
                              ============================================================== */}
                          <div className={`driver-sub-accordion ${isAdvancesOpen ? 'open' : ''}`}>
                            <div
                              className="driver-sub-acc-header"
                              onClick={() => {
                                setOpenAdvancesMap(prev => ({
                                  ...prev,
                                  [driverGroup.key]: !isAdvancesOpen
                                }));
                              }}
                              style={{ cursor: 'pointer' }}
                              title={isAdvancesOpen ? 'Click to collapse Advance Payments' : 'Click to expand Advance Payments'}
                            >
                              <div className="driver-sub-acc-title advances">
                                <Wallet size={17} />
                                <span>2. Advance Payments ({driverGroup.advances.length} Payments)</span>
                              </div>
                              <div className="driver-sub-acc-right">
                                <span className="driver-acc-pill warning" style={{ fontWeight: 700 }}>
                                  Total Advance: ₹{fmtMoney(driverGroup.totalAdvance)}
                                </span>
                                <div className={`driver-sub-chevron ${isAdvancesOpen ? 'rotated' : ''}`}>
                                  <ChevronDown size={16} />
                                </div>
                              </div>
                            </div>

                            {isAdvancesOpen && (
                              <div className="driver-sub-acc-body">
                                <div style={{ overflowX: 'auto' }}>
                                  <table className="data-table" style={{ fontSize: 12, margin: 0 }}>
                                    <thead>
                                      <tr>
                                        <th>Date &amp; Time</th>
                                        <th className="text-right">Advance Amount (₹)</th>
                                        <th>Payment Mode</th>
                                        <th>Paid From Account</th>
                                        <th>Source / Type</th>
                                        <th>Notes / Reference</th>
                                        <th>Given By</th>
                                        <th className="text-center">Action</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {driverGroup.advances.length === 0 ? (
                                        <tr>
                                          <td colSpan="8" className="cell-empty" style={{ padding: 20 }}>
                                            No advances given to this driver yet (₹0.00).
                                          </td>
                                        </tr>
                                      ) : (
                                        driverGroup.advances.map((adv) => {
                                          const modeClass =
                                            adv.paymentMode === 'Cash' ? 'cash' :
                                            adv.paymentMode?.includes('UPI') ? 'upi' :
                                            adv.paymentMode?.includes('Bank') ? 'bank' : 'trip';

                                          return (
                                            <tr key={adv._id}>
                                              <td data-label="Date" className="cell-primary">
                                                <div style={{ fontWeight: 600 }}>{fmtDate(adv.date)}</div>
                                                {adv.date && (
                                                  <div className="cell-sub">
                                                    {new Date(adv.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                                                  </div>
                                                )}
                                              </td>
                                              <td data-label="Amount" className="text-right cell-right fw-600 text-warning" style={{ fontSize: 13 }}>
                                                ₹{fmtMoney(adv.amount)}
                                              </td>
                                              <td data-label="Mode">
                                                <span className={`pay-badge ${modeClass}`}>{adv.paymentMode || 'Cash'}</span>
                                              </td>
                                              <td data-label="Paid From"><span>{adv.paidFrom || 'Cash in Hand'}</span></td>
                                              <td data-label="Source">
                                                <span className={`badge ${adv.isTripAdvance ? 'badge-primary' : 'badge-neutral'}`}>
                                                  {adv.isTripAdvance ? 'Trip Advance' : 'Direct Payment'}
                                                </span>
                                              </td>
                                              <td data-label="Notes / Reference" className="text-muted">{adv.notes || adv.reference || '—'}</td>
                                              <td data-label="Given By"><span className="cell-sub">{adv.givenBy || 'Admin'}</span></td>
                                              <td data-label="Action" className="cell-actions text-center" onClick={e => e.stopPropagation()}>
                                                {!adv.isTripAdvance ? (
                                                  <button
                                                    type="button"
                                                    className="icon-btn delete"
                                                    onClick={() => handleDeleteAdvance(driverGroup.driverId, adv._id)}
                                                    title="Delete Advance Entry"
                                                  >
                                                    <Trash2 size={15} />
                                                  </button>
                                                ) : (
                                                  <span className="text-muted" style={{ fontSize: 11 }}>Linked to trip</span>
                                                )}
                                              </td>
                                            </tr>
                                          );
                                        })
                                      )}
                                    </tbody>
                                    {driverGroup.advances.length > 0 && (
                                      <tfoot>
                                        <tr className="hisab-table-footer">
                                          <td>Total Advances: {driverGroup.advances.length}</td>
                                          <td className="text-right text-warning" style={{ fontSize: 13, fontWeight: 700 }}>
                                            ₹{fmtMoney(driverGroup.totalAdvance)}
                                          </td>
                                          <td colSpan="6"></td>
                                        </tr>
                                      </tfoot>
                                    )}
                                  </table>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* ==============================================================
                              FINAL HISAB SUMMARY CARD
                              ============================================================== */}
                          <div className="hisab-receipt-card">
                            <div className="hisab-receipt-left">
                              <div className="hisab-receipt-title">
                                <Receipt size={18} color="#dc2626" />
                                <span>{driverGroup.driverName} — Hisab Summary</span>
                              </div>
                              <div className="hisab-receipt-breakdown">
                                <span className="hisab-receipt-item">
                                  Total Freight: <strong className="text-success">₹{fmtMoney(driverGroup.totalFreight)}</strong> ({driverGroup.trips.length} feras)
                                </span>
                                <span style={{ color: '#94a3b8', fontWeight: 700 }}>−</span>
                                <span className="hisab-receipt-item">
                                  Total Advance: <strong className="text-warning">₹{fmtMoney(driverGroup.totalAdvance)}</strong> ({driverGroup.advances.length} advances)
                                </span>
                              </div>
                            </div>

                            <div className="hisab-receipt-right">
                              <div className={`hisab-final-due-box ${driverGroup.balanceDue <= 0 ? 'settled' : ''}`}>
                                <span className="hisab-final-due-label">
                                  {driverGroup.balanceDue > 0 ? 'Net Balance Due' : 'Balance Settled'}
                                </span>
                                <span className="hisab-final-due-amount">
                                  ₹{fmtMoney(driverGroup.balanceDue)}
                                </span>
                              </div>

                              {driverGroup.driverObj && (
                                <button
                                  type="button"
                                  className="btn-primary"
                                  onClick={() => handleOpenAdvance(driverGroup.driverObj)}
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                                >
                                  <Wallet size={16} /> + Give Advance
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
        </section>
      )}

      {/* =========================================================================
          SLIDE 3: MONTHLY DRIVER SETTLEMENT & PAYROLL
          ========================================================================= */}
      {activeTab === 'payroll' && (
        <section aria-label="Monthly Driver Settlement and Payroll">
          {/* Top Clean KPI Grid */}
          <div className="kpi-grid">
            <div className="kpi-card" style={{ '--kpi-color': 'var(--color-primary)' }}>
              <p className="kpi-label">Gross Freight</p>
              <p className="kpi-value">₹{fmtMoney(monthlySettlement.summary.totalGross)}</p>
              <p className="kpi-meta">{monthlySettlement.summary.ferasCount} Feras · {fmtNum(monthlySettlement.summary.totalWeightKg)} KG</p>
            </div>

            <div className="kpi-card" style={{ '--kpi-color': '#d97706' }}>
              <p className="kpi-label">Advance Deducted</p>
              <p className="kpi-value text-warning">₹{fmtMoney(monthlySettlement.summary.totalAdvanceDeducted)}</p>
              <p className="kpi-meta">Deducted from freight</p>
            </div>

            <div className="kpi-card" style={{ '--kpi-color': '#2563eb' }}>
              <p className="kpi-label">Net Payable</p>
              <p className="kpi-value">₹{fmtMoney(monthlySettlement.summary.totalNetPayable)}</p>
              <p className="kpi-meta">Gross freight − Advances</p>
            </div>

            <div className="kpi-card" style={{ '--kpi-color': 'var(--color-success)' }}>
              <p className="kpi-label">Total Freight Paid</p>
              <p className="kpi-value text-success">₹{fmtMoney(monthlySettlement.summary.totalPaid)}</p>
              <p className="kpi-meta">Settled payouts so far</p>
            </div>

            <div className="kpi-card" style={{ '--kpi-color': monthlySettlement.summary.totalRemaining > 0 ? 'var(--color-danger)' : 'var(--color-success)' }}>
              <p className="kpi-label">Remaining Balance</p>
              <p className={`kpi-value ${monthlySettlement.summary.totalRemaining > 0 ? 'text-danger' : 'text-success'}`}>
                ₹{fmtMoney(monthlySettlement.summary.totalRemaining)}
              </p>
              <p className="kpi-meta">{monthlySettlement.summary.totalRemaining > 0 ? 'Pending freight to settle' : 'All balances settled'}</p>
            </div>
          </div>

          {/* Month Navigation & Action Bar */}
          <div className="card" style={{ padding: '14px 20px', marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
              {/* Month Selector */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button type="button" className="btn-icon" onClick={() => shiftSelectedMonth(-1)} title="Previous Month">
                  <ChevronLeft size={18} />
                </button>
                <input
                  type="month"
                  className="form-control"
                  style={{ width: 160, fontWeight: 600 }}
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                />
                <button type="button" className="btn-icon" onClick={() => shiftSelectedMonth(1)} title="Next Month">
                  <ChevronRight size={18} />
                </button>
                <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--color-text)' }}>
                  {formatMonthLabel(selectedMonth)}
                </span>
              </div>

              {/* Search Driver & Action */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div className="search-box" style={{ width: 260 }}>
                  <Search size={16} />
                  <input
                    type="text"
                    placeholder="Search driver name, vehicle..."
                    value={settlementSearch}
                    onChange={(e) => setSettlementSearch(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => handleOpenAdvance(null)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <Wallet size={16} /> + Give Advance / Add Payment
                </button>
              </div>
            </div>
          </div>

          {/* Monthly Driver Settlement Statement Table */}
          <div className="team-table-card">
            <div className="team-table-card-header">
              <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a' }}>
                Monthly Driver Settlement Statement — {formatMonthLabel(selectedMonth)}
              </div>
              <div style={{ fontSize: 13, color: '#64748b' }}>
                Total <strong style={{ color: '#0f172a' }}>{monthlySettlement.rows.length}</strong> driver records
              </div>
            </div>

            {activityLoading ? (
              <div className="team-table-empty">
                Loading driver settlement records for {formatMonthLabel(selectedMonth)}...
              </div>
            ) : monthlySettlement.rows.length === 0 ? (
              <div className="team-table-empty">
                <Clock size={36} className="team-table-empty-icon" />
                <div style={{ fontSize: 15, fontWeight: 600, color: '#334155' }}>
                  No driver records found for {formatMonthLabel(selectedMonth)}
                </div>
                <div style={{ fontSize: 13, color: '#94a3b8', marginTop: 4 }}>
                  Drivers with trips or advance entries for this month will appear here automatically.
                </div>
              </div>
            ) : (
              <div className="team-table-responsive">
                <table className="team-table">
                  <thead>
                    <tr>
                      <th>Driver &amp; Vehicle</th>
                      <th>Rate / KG</th>
                      <th>Monthly Feras</th>
                      <th>Gross Freight</th>
                      <th>Advance Deducted</th>
                      <th>Net Payable</th>
                      <th>Paid Amount</th>
                      <th>Remaining Balance</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthlySettlement.rows.map((row) => {
                      const initial = row.driverName ? row.driverName.trim().charAt(0).toUpperCase() : 'D';
                      return (
                        <tr key={row.key}>
                          <td className="team-card-header-cell" data-label="Driver & Vehicle">
                            <div className="team-member-cell">
                              <div className="team-avatar">
                                {initial}
                              </div>
                              <div className="team-member-meta">
                                <span className="team-member-name">{row.driverName}</span>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 3 }}>
                                  {row.tempoNumber && (
                                    <div>
                                      <span className="driver-pill" style={{ whiteSpace: 'nowrap', fontSize: 11 }}>
                                        <Truck size={12} /> {row.tempoNumber}
                                      </span>
                                    </div>
                                  )}
                                  {row.phone && (
                                    <span className="team-member-sub" style={{ whiteSpace: 'nowrap', margin: 0, gap: 4 }}>
                                      <Phone size={11} /> +91 {row.phone}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td data-label="Rate / KG">
                            {row.defaultRate ? (
                              <div>
                                <div style={{ fontWeight: 700, color: '#0f172a' }}>
                                  {row.rateUnit === 'paise' ? `${row.defaultRate} p` : `₹${row.defaultRate}`} / KG
                                </div>
                                <span className="team-tag-pill" style={{ marginTop: 3 }}>
                                  Default Rate
                                </span>
                              </div>
                            ) : (
                              <span style={{ color: '#94a3b8' }}>—</span>
                            )}
                          </td>

                          <td data-label="Monthly Feras">
                            {row.tripsCount > 0 ? (
                              <div>
                                <span className="team-metric-pill neutral" style={{ fontWeight: 700 }}>
                                  <span style={{ color: '#dc2626' }}>{row.tripsCount}</span>
                                  <span style={{ color: '#64748b', fontWeight: 500 }}> {row.tripsCount === 1 ? 'trip' : 'trips'}</span>
                                </span>
                                <div style={{ fontSize: 11, color: '#64748b', marginTop: 3, fontWeight: 500 }}>
                                  {fmtNum(row.totalWeightKg)} KG load
                                </div>
                              </div>
                            ) : (
                              <span style={{ color: '#94a3b8' }}>0 trips</span>
                            )}
                          </td>

                          <td data-label="Gross Freight">
                            <strong style={{ fontSize: 14, color: '#0f172a' }}>
                              ₹{fmtMoney(row.grossFreight)}
                            </strong>
                          </td>

                          <td data-label="Advance Deducted">
                            {row.advanceDeducted > 0 ? (
                              <span className="team-metric-pill pending">
                                -₹{fmtMoney(row.advanceDeducted)}
                              </span>
                            ) : (
                              <span style={{ color: '#94a3b8' }}>—</span>
                            )}
                          </td>

                          <td data-label="Net Payable">
                            <strong style={{ fontSize: 15, color: '#0f172a' }}>
                              ₹{fmtMoney(row.netPayable)}
                            </strong>
                          </td>

                          <td data-label="Paid Amount">
                            <span style={{ fontWeight: 700, color: '#047857' }}>
                              ₹{fmtMoney(row.paidAmount)}
                            </span>
                          </td>

                          <td data-label="Remaining Balance">
                            {row.remainingBalance > 0 ? (
                              <span className="team-metric-pill warning" style={{ fontWeight: 700 }}>
                                ₹{fmtMoney(row.remainingBalance)} Due
                              </span>
                            ) : row.status === 'Paid' ? (
                              <span className="team-metric-pill success">
                                ₹0 (Paid)
                              </span>
                            ) : (
                              <span className="team-metric-pill neutral">
                                ₹0
                              </span>
                            )}
                          </td>

                          <td className="team-card-status-cell" data-label="Status">
                            {row.status === 'Paid' ? (
                              <span className="badge badge-success">Paid</span>
                            ) : row.status === 'Partial' ? (
                              <span className="badge badge-warning">Partial</span>
                            ) : row.status === 'No Feras' ? (
                              <span className="badge badge-neutral">No Feras</span>
                            ) : (
                              <span className="badge badge-danger" style={{ background: '#fef2f2', color: '#dc2626' }}>
                                Unpaid
                              </span>
                            )}
                          </td>

                          <td className="team-card-actions-cell" data-label="Actions" style={{ textAlign: 'right' }}>
                            <div className="action-btn-group" style={{ justifyContent: 'flex-end', gap: 6 }}>
                              {row.remainingBalance > 0 && (
                                <button
                                  type="button"
                                  className="team-table-btn primary"
                                  onClick={() => handleOpenSettlePayment(row)}
                                  title={`Pay Remaining Settlement Balance of ₹${fmtMoney(row.remainingBalance)} to ${row.driverName}`}
                                >
                                  <HandCoins size={14} /> Pay Balance
                                </button>
                              )}
                              <button
                                type="button"
                                className="action-btn edit"
                                title={`View details & feras of ${row.driverName}`}
                                onClick={() => handleOpenLedger(row.driverObj || { _id: row.driverId, name: row.driverName }, 'trips')}
                              >
                                <Eye size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {/* =========================================================================
          MODAL 1: ADD / EDIT DRIVER
          ========================================================================= */}
      {driverModalOpen && (
        <Modal
          isOpen={driverModalOpen}
          title={editingDriver ? `Edit Driver: ${editingDriver.name}` : 'Add New Driver / Tempo'}
          subtitle="Drivers added here can be selected across Purchases, Packaging Transfers, and Store Dispatches."
          onClose={() => setDriverModalOpen(false)}
          onSubmit={handleSaveDriver}
          size="md"
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={() => setDriverModalOpen(false)}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={formSaving}>
                <CheckCircle2 size={16} /> {formSaving ? 'Saving...' : editingDriver ? 'Update Driver' : 'Save Driver'}
              </button>
            </>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {formError && (
              <div className="alert-banner alert-danger" style={{ padding: '8px 12px', fontSize: 13 }}>
                {formError}
              </div>
            )}

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Driver Name<span className="req">*</span></label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Ramesh Bhai"
                  required
                  autoFocus
                />
              </div>

              <div className="form-group">
                <label className="form-label">Mobile Number</label>
                <div className="input-affix">
                  <span className="affix">+91</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    className="form-control"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value.replace(/\D/g, '') })}
                    placeholder="10 digit number"
                  />
                </div>
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Tempo / Vehicle Number Plate</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.vehicleNumber}
                  onChange={(e) => setFormData({ ...formData, vehicleNumber: e.target.value.toUpperCase() })}
                  placeholder="e.g. GJ 05 AB 1234"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Vehicle Type</label>
                <select
                  className="form-control"
                  value={formData.vehicleType}
                  onChange={(e) => setFormData({ ...formData, vehicleType: e.target.value })}
                >
                  {VEHICLE_TYPES.map(vt => <option key={vt} value={vt}>{vt}</option>)}
                </select>
              </div>
            </div>

            {/* Default Transport Rate per KG with Rupees / Paise Selector */}
            <div className="form-group" style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: 10, border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <label className="form-label" style={{ margin: 0, fontWeight: 600 }}>
                  Default Freight Rate (Per KG)
                </label>
                <div className="rate-unit-toggle">
                  <button
                    type="button"
                    className={`rate-unit-btn ${formData.rateUnit === 'rupee' ? 'active' : ''}`}
                    onClick={() => setFormData({ ...formData, rateUnit: 'rupee' })}
                  >
                    ₹ (Rupees / KG)
                  </button>
                  <button
                    type="button"
                    className={`rate-unit-btn ${formData.rateUnit === 'paise' ? 'active' : ''}`}
                    onClick={() => setFormData({ ...formData, rateUnit: 'paise' })}
                  >
                    p (Paise / KG)
                  </button>
                </div>
              </div>

              <div className="input-affix">
                <span className="affix">{formData.rateUnit === 'rupee' ? '₹' : 'paise'}</span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  className="form-control"
                  value={formData.defaultRatePerKg}
                  onChange={(e) => setFormData({ ...formData, defaultRatePerKg: e.target.value })}
                  placeholder={formData.rateUnit === 'rupee' ? 'e.g. 0.50' : 'e.g. 50'}
                />
                <span className="affix">/ KG</span>
              </div>

              <p className="form-hint" style={{ margin: '6px 0 0', fontSize: 11, color: '#64748b' }}>
                {formData.rateUnit === 'rupee'
                  ? 'Example: ₹0.50 / KG → 1,000 KG load = ₹500.00'
                  : 'Example: 50 paise / KG → 1,000 KG load = ₹500.00 (calculated as weight × paise ÷ 100)'}
              </p>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Status</label>
                <select
                  className="form-control"
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Notes / Address</label>
                <input
                  type="text"
                  className="form-control"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Optional notes or location"
                />
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* =========================================================================
          MODAL 2: GIVE ADVANCE / RECORD SETTLEMENT PAYMENT
          ========================================================================= */}
      {advanceModalOpen && (
        <Modal
          isOpen={advanceModalOpen}
          title={
            advanceData.reference?.toLowerCase().includes('settle')
              ? `Pay Settlement Balance to ${targetDriver?.name || 'Driver'}`
              : targetDriver
              ? `Give Advance to ${targetDriver.name}`
              : 'Record Driver Advance / Payment'
          }
          subtitle={targetDriver ? `Vehicle: ${targetDriver.vehicleNumber || 'Tempo'} · Current Balance Due: ₹${fmtMoney(targetDriver.balanceDue)}` : 'Select driver and enter amount'}
          onClose={() => setAdvanceModalOpen(false)}
          onSubmit={handleSaveAdvance}
          size="sm"
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={() => setAdvanceModalOpen(false)}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={advanceSaving}>
                <Wallet size={16} /> {advanceSaving ? 'Recording...' : advanceData.reference?.toLowerCase().includes('settle') ? 'Record Settlement Payment' : 'Record Advance Payment'}
              </button>
            </>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Driver Selector if not preselected or if user wants to change driver */}
            <div className="form-group">
              <label className="form-label">Driver<span className="req">*</span></label>
              <select
                className="form-control"
                value={targetDriver?._id || ''}
                onChange={(e) => {
                  const found = drivers.find(d => d._id === e.target.value);
                  setTargetDriver(found || null);
                }}
                required
              >
                <option value="">-- Choose Driver --</option>
                {drivers.map(d => (
                  <option key={d._id} value={d._id}>
                    {d.name} ({d.vehicleNumber || d.vehicleType || 'Tempo'}) — Due: ₹{fmtMoney(d.balanceDue)}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Amount (₹)<span className="req">*</span></label>
              <div className="input-affix">
                <span className="affix">₹</span>
                <input
                  type="number"
                  step="any"
                  min="1"
                  className="form-control"
                  value={advanceData.amount}
                  onChange={(e) => setAdvanceData({ ...advanceData, amount: e.target.value })}
                  placeholder="e.g. 500"
                  required
                  autoFocus
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Date</label>
              <CustomDatePicker
                selectedDate={advanceData.date}
                onChange={(d) => setAdvanceData({ ...advanceData, date: d })}
              />
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Payment Mode</label>
                <select
                  className="form-control"
                  value={advanceData.paymentMode}
                  onChange={(e) => setAdvanceData({ ...advanceData, paymentMode: e.target.value })}
                >
                  {PAYMENT_MODES.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Paid From Account</label>
                <select
                  className="form-control"
                  value={advanceData.paidFrom}
                  onChange={(e) => setAdvanceData({ ...advanceData, paidFrom: e.target.value })}
                >
                  {ACCOUNT_SOURCES.map(a => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Reference / Slip ID</label>
              <input
                type="text"
                className="form-control"
                value={advanceData.reference}
                onChange={(e) => setAdvanceData({ ...advanceData, reference: e.target.value })}
                placeholder="e.g. Settlement Nov 2026, Fuel Slip #401..."
              />
            </div>

            <div className="form-group">
              <label className="form-label">Purpose / Notes</label>
              <input
                type="text"
                className="form-control"
                value={advanceData.notes}
                onChange={(e) => setAdvanceData({ ...advanceData, notes: e.target.value })}
                placeholder="e.g. Diesel advance, Toll tax, Highway expense, Month settlement..."
              />
            </div>
          </div>
        </Modal>
      )}

      {/* =========================================================================
          MODAL 3: DRIVER LEDGER & INDIVIDUAL 3-SLIDE VIEW
          ========================================================================= */}
      {ledgerModalOpen && (
        <Modal
          isOpen={ledgerModalOpen}
          title={selectedDriverLedger ? `${selectedDriverLedger.driver.name} — Details, Feras & Payroll` : 'Driver Profile & Ledger'}
          subtitle={selectedDriverLedger ? `Tempo: ${selectedDriverLedger.driver.vehicleNumber || '—'} · Phone: +91 ${selectedDriverLedger.driver.phone || '—'} · Balance Due: ₹${fmtMoney(selectedDriverLedger.summary.balanceDue)}` : ''}
          onClose={() => setLedgerModalOpen(false)}
          size="lg"
          footer={
            <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => handleOpenAdvance(selectedDriverLedger?.driver)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <Wallet size={16} /> + Give Advance
              </button>
              <button type="button" className="btn-secondary" onClick={() => setLedgerModalOpen(false)}>
                Close
              </button>
            </div>
          }
        >
          {ledgerLoading || !selectedDriverLedger ? (
            <div style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>
              Loading driver details, feras &amp; payroll...
            </div>
          ) : (
            <div>
              {/* Modal 3 Slides Navigation Tabs */}
              <div style={{ display: 'flex', gap: 6, background: '#f1f5f9', padding: 4, borderRadius: 10, marginBottom: 18, border: '1px solid #e2e8f0' }}>
                <button
                  type="button"
                  className={`ledger-tab-btn ${ledgerTab === 'details' ? 'active' : ''}`}
                  onClick={() => setLedgerTab('details')}
                  style={{
                    flex: 1,
                    padding: '9px 12px',
                    borderRadius: 8,
                    border: 'none',
                    background: ledgerTab === 'details' ? '#ffffff' : 'transparent',
                    color: ledgerTab === 'details' ? '#dc2626' : '#64748b',
                    fontWeight: 700,
                    fontSize: 13,
                    boxShadow: ledgerTab === 'details' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    transition: 'all 0.15s ease'
                  }}
                >
                  <Phone size={14} /> 1. Driver Details
                </button>
                <button
                  type="button"
                  className={`ledger-tab-btn ${ledgerTab === 'trips' ? 'active' : ''}`}
                  onClick={() => setLedgerTab('trips')}
                  style={{
                    flex: 1,
                    padding: '9px 12px',
                    borderRadius: 8,
                    border: 'none',
                    background: ledgerTab === 'trips' ? '#ffffff' : 'transparent',
                    color: ledgerTab === 'trips' ? '#dc2626' : '#64748b',
                    fontWeight: 700,
                    fontSize: 13,
                    boxShadow: ledgerTab === 'trips' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    transition: 'all 0.15s ease'
                  }}
                >
                  <Truck size={14} /> 2. Fera Entries ({selectedDriverLedger.trips.length})
                </button>
                <button
                  type="button"
                  className={`ledger-tab-btn ${ledgerTab === 'advances' ? 'active' : ''}`}
                  onClick={() => setLedgerTab('advances')}
                  style={{
                    flex: 1,
                    padding: '9px 12px',
                    borderRadius: 8,
                    border: 'none',
                    background: ledgerTab === 'advances' ? '#ffffff' : 'transparent',
                    color: ledgerTab === 'advances' ? '#dc2626' : '#64748b',
                    fontWeight: 700,
                    fontSize: 13,
                    boxShadow: ledgerTab === 'advances' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    transition: 'all 0.15s ease'
                  }}
                >
                  <Wallet size={14} /> 3. Payroll &amp; Advances ({(selectedDriverLedger.advances || []).length})
                </button>
              </div>

              {/* SLIDE 1: DRIVER DETAILS */}
              {ledgerTab === 'details' && (
                <div>
                  <div style={{ background: '#f8fafc', borderRadius: 12, border: '1px solid #e2e8f0', padding: '16px 20px', marginBottom: 18 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
                      <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                        <div style={{ width: 54, height: 54, borderRadius: '50%', background: '#fee2e2', color: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 700 }}>
                          {(selectedDriverLedger.driver.name || 'D').charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#0f172a' }}>{selectedDriverLedger.driver.name}</h2>
                            <span className={`badge ${selectedDriverLedger.driver.status === 'Active' ? 'badge-success' : 'badge-neutral'}`}>
                              {selectedDriverLedger.driver.status || 'Active'}
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 4, color: '#64748b', fontSize: 13, flexWrap: 'wrap' }}>
                            {selectedDriverLedger.driver.phone && (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                <Phone size={13} /> +91 {selectedDriverLedger.driver.phone}
                              </span>
                            )}
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <Truck size={13} /> {selectedDriverLedger.driver.vehicleType || 'Tempo'}: <strong>{selectedDriverLedger.driver.vehicleNumber || 'No plate set'}</strong>
                            </span>
                            <span>
                              Registered: {fmtDate(selectedDriverLedger.driver.createdAt)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div style={{ textAlign: 'right', background: '#ffffff', padding: '10px 16px', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                        <span style={{ fontSize: 11, textTransform: 'uppercase', color: '#64748b', fontWeight: 600, display: 'block' }}>Default Freight Rate</span>
                        <span style={{ fontSize: 16, fontWeight: 700, color: '#2563eb' }}>
                          {selectedDriverLedger.driver.defaultRatePerKg
                            ? `${selectedDriverLedger.driver.rateUnit === 'paise' ? `${selectedDriverLedger.driver.defaultRatePerKg} p` : `₹${selectedDriverLedger.driver.defaultRatePerKg}`} / KG`
                            : 'Not configured'}
                        </span>
                      </div>
                    </div>

                    {selectedDriverLedger.driver.notes && (
                      <div style={{ marginTop: 12, padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: 12, color: '#475569' }}>
                        <strong>Driver Notes:</strong> {selectedDriverLedger.driver.notes}
                      </div>
                    )}
                  </div>

                  {/* Financial Stats Grid */}
                  <h4 style={{ margin: '0 0 12px 0', fontSize: 13, textTransform: 'uppercase', color: '#64748b', letterSpacing: 0.5, fontWeight: 700 }}>
                    Driver Summary &amp; Balance Overview
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 12, marginBottom: 20 }}>
                    <div style={{ background: '#f8fafc', padding: 14, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                      <span style={{ fontSize: 11, color: '#64748b', textTransform: 'uppercase', fontWeight: 600, display: 'block' }}>Total Feras</span>
                      <strong style={{ fontSize: 18, color: '#0f172a' }}>{selectedDriverLedger.summary.totalTrips}</strong>
                    </div>
                    <div style={{ background: '#f8fafc', padding: 14, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                      <span style={{ fontSize: 11, color: '#64748b', textTransform: 'uppercase', fontWeight: 600, display: 'block' }}>Total Weight</span>
                      <strong style={{ fontSize: 18, color: '#0f172a' }}>{fmtNum(selectedDriverLedger.summary.totalWeightKg)} KG</strong>
                    </div>
                    <div style={{ background: '#f0fdf4', padding: 14, borderRadius: 10, border: '1px solid #bbf7d0' }}>
                      <span style={{ fontSize: 11, color: '#16a34a', textTransform: 'uppercase', fontWeight: 600, display: 'block' }}>Total Freight</span>
                      <strong style={{ fontSize: 18, color: '#16a34a' }}>₹{fmtMoney(selectedDriverLedger.summary.totalFreight)}</strong>
                    </div>
                    <div style={{ background: '#fffbeb', padding: 14, borderRadius: 10, border: '1px solid #fde68a' }}>
                      <span style={{ fontSize: 11, color: '#d97706', textTransform: 'uppercase', fontWeight: 600, display: 'block' }}>Total Advances</span>
                      <strong style={{ fontSize: 18, color: '#d97706' }}>₹{fmtMoney(selectedDriverLedger.summary.totalAdvance)}</strong>
                    </div>
                    <div style={{ background: selectedDriverLedger.summary.balanceDue > 0 ? '#fef2f2' : '#f0fdf4', padding: 14, borderRadius: 10, border: `1px solid ${selectedDriverLedger.summary.balanceDue > 0 ? '#fecaca' : '#bbf7d0'}` }}>
                      <span style={{ fontSize: 11, color: selectedDriverLedger.summary.balanceDue > 0 ? '#dc2626' : '#16a34a', textTransform: 'uppercase', fontWeight: 600, display: 'block' }}>Balance Due</span>
                      <strong style={{ fontSize: 18, color: selectedDriverLedger.summary.balanceDue > 0 ? '#dc2626' : '#16a34a' }}>₹{fmtMoney(selectedDriverLedger.summary.balanceDue)}</strong>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'flex-end', paddingTop: 14, borderTop: '1px solid #e2e8f0' }}>
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={() => setLedgerTab('trips')}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    >
                      <Truck size={15} /> Slide 2: View Fera Entries ({selectedDriverLedger.trips.length}) →
                    </button>
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={() => setLedgerTab('advances')}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    >
                      <Wallet size={15} /> Slide 3: View Payroll &amp; Advances ({(selectedDriverLedger.advances || []).length}) →
                    </button>
                  </div>
                </div>
              )}

              {/* SLIDE 2: FERA ENTRIES FOR THIS DRIVER */}
              {ledgerTab === 'trips' && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc', padding: '10px 14px', borderRadius: 8, border: '1px solid #e2e8f0', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <span style={{ color: '#64748b', fontSize: 13 }}>All fera trips for <strong>{selectedDriverLedger.driver.name}</strong>: </span>
                      <strong>{selectedDriverLedger.trips.length} feras</strong> · <strong>{fmtNum(selectedDriverLedger.summary.totalWeightKg)} KG</strong>
                    </div>
                    <div>
                      <span style={{ color: '#64748b', fontSize: 13 }}>Total Freight Earned: </span>
                      <strong style={{ fontSize: 15, color: '#16a34a' }}>₹{fmtMoney(selectedDriverLedger.summary.totalFreight)}</strong>
                    </div>
                  </div>

                  <div className="table-card" style={{ maxHeight: '400px', overflowY: 'auto' }}>
                    <table className="data-table" style={{ fontSize: 12 }}>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Fera / Ref ID</th>
                          <th>Fera Type</th>
                          <th>Party / Destination</th>
                          <th>Item</th>
                          <th className="text-right">Weight (KG)</th>
                          <th>Rate / KG</th>
                          <th className="text-right">Freight (₹)</th>
                          <th>Status</th>
                          <th className="text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedDriverLedger.trips.length === 0 ? (
                          <tr>
                            <td colSpan="10" className="cell-empty">
                              No fera entries recorded yet for this driver.
                            </td>
                          </tr>
                        ) : (
                          selectedDriverLedger.trips.map((t, idx) => (
                            <tr key={idx}>
                              <td data-label="Date" className="cell-primary">{fmtDate(t.date)}</td>
                              <td data-label="Fera / Ref">
                                <span style={{ fontWeight: 600 }}>{t.refId}</span>
                                {t.billNumber && <span className="cell-sub">Bill: {t.billNumber}</span>}
                              </td>
                              <td data-label="Type">
                                <span className={`badge ${t.tripType === 'Purchase' ? 'badge-primary' : 'badge-warning'}`}>
                                  {t.tripType}
                                </span>
                              </td>
                              <td data-label="Party / Destination">
                                <span style={{ fontWeight: 500 }}>{t.party}</span>
                              </td>
                              <td data-label="Item">{t.item}</td>
                              <td data-label="Weight" className="text-right cell-right">
                                <strong>{fmtNum(t.weightKg)} KG</strong>
                              </td>
                              <td data-label="Rate / KG">
                                {t.ratePerKg ? (
                                  <span className="driver-pill">
                                    {t.rateUnit === 'paise' ? `${t.ratePerKg} p` : `₹${t.ratePerKg}`} / KG
                                  </span>
                                ) : '—'}
                              </td>
                              <td data-label="Freight" className="text-right cell-right fw-600 text-success" style={{ fontSize: 13 }}>
                                ₹{fmtMoney(t.freightAmount)}
                              </td>
                              <td data-label="Status">
                                <span className={`badge ${t.status === 'RECEIVED' || t.status === 'Completed' || t.status === 'Active' ? 'badge-success' : 'badge-neutral'}`}>
                                  {t.status || 'Done'}
                                </span>
                              </td>
                              <td data-label="Action" className="cell-actions text-center" onClick={e => e.stopPropagation()}>
                                <button
                                  type="button"
                                  className="icon-btn delete"
                                  onClick={() => handleDeleteTrip(t, selectedDriverLedger.driver)}
                                  title={`Delete fera ${t.refId || ''} from ${selectedDriverLedger.driver.name}`}
                                >
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, paddingTop: 10, borderTop: '1px solid #e2e8f0' }}>
                    <button type="button" className="btn-outline" onClick={() => setLedgerTab('details')}>
                      ← 1. Driver Details
                    </button>
                    <button type="button" className="btn-outline" onClick={() => setLedgerTab('advances')}>
                      3. Payroll &amp; Advances →
                    </button>
                  </div>
                </div>
              )}

              {/* SLIDE 3: PAYROLL & ADVANCES FOR THIS DRIVER */}
              {ledgerTab === 'advances' && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fffbeb', padding: '10px 14px', borderRadius: 8, border: '1px solid #fde68a', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <span style={{ color: '#78350f', fontSize: 13 }}>All money / advances given to <strong>{selectedDriverLedger.driver.name}</strong>: </span>
                      <strong style={{ fontSize: 15, color: '#b45309' }}>₹{fmtMoney(selectedDriverLedger.summary.totalAdvance)} total paid</strong>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span style={{ fontSize: 13, color: '#78350f' }}>Remaining Balance: <strong style={{ color: selectedDriverLedger.summary.balanceDue > 0 ? '#dc2626' : '#16a34a' }}>₹{fmtMoney(selectedDriverLedger.summary.balanceDue)}</strong></span>
                      <button
                        type="button"
                        className="btn-primary btn-sm"
                        onClick={() => handleOpenAdvance(selectedDriverLedger?.driver)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      >
                        <Wallet size={14} /> + Give Advance / Add Payment
                      </button>
                    </div>
                  </div>

                  <div className="table-card" style={{ maxHeight: '400px', overflowY: 'auto' }}>
                    <table className="data-table" style={{ fontSize: 12 }}>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th className="text-right">Amount (₹)</th>
                          <th>Payment Mode</th>
                          <th>Paid From Account</th>
                          <th>Type / Source</th>
                          <th>Notes / Purpose</th>
                          <th>Given By</th>
                          <th className="text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(selectedDriverLedger.advances || []).length === 0 ? (
                          <tr>
                            <td colSpan="8" className="cell-empty">
                              No advance or payment entries recorded yet for this driver. Click "+ Give Advance / Add Payment" to record money given to this driver.
                            </td>
                          </tr>
                        ) : (
                          selectedDriverLedger.advances.map((adv) => (
                            <tr key={adv._id}>
                              <td data-label="Date" className="cell-primary">
                                <strong>{fmtDate(adv.date)}</strong>
                                {adv.date && <span className="cell-sub">{new Date(adv.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>}
                              </td>
                              <td data-label="Amount" className="text-right cell-right fw-600 text-warning" style={{ fontSize: 14 }}>
                                ₹{fmtMoney(adv.amount)}
                              </td>
                              <td data-label="Mode">
                                <span className="driver-pill">{adv.paymentMode || 'Cash'}</span>
                              </td>
                              <td data-label="Paid From">{adv.paidFrom || 'Cash in Hand'}</td>
                              <td data-label="Source">
                                <span className={`badge ${adv.isTripAdvance ? 'badge-primary' : 'badge-neutral'}`}>
                                  {adv.isTripAdvance ? 'Trip Advance' : 'Direct Payment'}
                                </span>
                              </td>
                              <td data-label="Notes" className="text-muted">{adv.notes || adv.reference || '—'}</td>
                              <td data-label="Given By">{adv.givenBy || 'Admin'}</td>
                              <td data-label="Action" className="cell-actions text-center">
                                {!adv.isTripAdvance ? (
                                  <button
                                    type="button"
                                    className="icon-btn delete"
                                    onClick={() => handleDeleteAdvance(selectedDriverLedger.driver._id, adv._id)}
                                    title="Remove Advance"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                ) : (
                                  <span className="text-muted" style={{ fontSize: 11 }}>Linked to trip</span>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, paddingTop: 10, borderTop: '1px solid #e2e8f0' }}>
                    <button type="button" className="btn-outline" onClick={() => setLedgerTab('trips')}>
                      ← 2. Fera Entries
                    </button>
                    <button type="button" className="btn-outline" onClick={() => setLedgerTab('details')}>
                      1. Driver Details
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </Modal>
      )}
    </main>
  );
};

export default DriverManagement;
