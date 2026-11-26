import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Eye, Edit, Trash2, Download, Plus, ShoppingBag, TrendingUp, Package, CheckCircle, Truck, FileText, Store } from 'lucide-react';
import Pagination from '../../components/common/Pagination';
import PageHeader from '../../components/common/PageHeader';
import Modal from '../../components/common/Modal';
import CustomDatePicker from '../../components/common/CustomDatePicker';
import CustomDropdown from '../../components/common/CustomDropdown';
import AddSaleModal from '../../components/sale/AddSaleModal';
import ViewSaleModal from '../../components/sale/ViewSaleModal';
import { generateSaleBill, generateChallanPDF } from '../../utils/pdfGenerator';
import './SaleList.css';
import usePagination from '../../hooks/usePagination';
import LossSplit from '../../components/common/LossSplit';
import { useLossConfig, emptySplit, splitError, splitPayload } from '../../utils/lossSplit';
import { isSuperAdmin } from '../../utils/sessionGuard';

const SaleList = () => {
  // Tabs: 'stock' (Store Ready Stock & Dispatches) or 'sales' (Sale Bills & History)
  const [activeTab, setActiveTab] = useState('stock');

  // Logged-in user
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const userRole = user.role || 'super_admin';
  const storeName = userRole === 'store' ? (user.name || '') : 'All';

  // Store Inventory State (Dispatches & Shop Stock)
  const [storeInventory, setStoreInventory] = useState({ dispatches: [], shopStocks: [] });
  const [loadingInventory, setLoadingInventory] = useState(false);

  // Sales List State
  const [sales, setSales] = useState([]);
  const [stats, setStats] = useState({
    totalSalesCount: 0,
    totalRevenue: 0,
    totalProfit: 0,
    totalTheliSold: 0,
    totalWeightSoldKg: 0
  });
  const [loadingSales, setLoadingSales] = useState(false);

  // Sales Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [sellFromFilter, setSellFromFilter] = useState('All');
  const [dateFilterMode, setDateFilterMode] = useState('All Dates');
  const [singleDate, setSingleDate] = useState(new Date());
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  // Pagination for Sales
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedStockToSell, setSelectedStockToSell] = useState(null);
  const [viewSale, setViewSale] = useState(null);
  const [editStoreStock, setEditStoreStock] = useState(null);

  // Store receive (stage 5): packets that actually arrived + wastage / difference split
  const [receiveDispatch, setReceiveDispatch] = useState(null);
  const [receivedPackets, setReceivedPackets] = useState('');
  const [receiveLoss, setReceiveLoss] = useState(emptySplit());
  const [savingReceive, setSavingReceive] = useState(false);
  const lossConfig = useLossConfig();
  const [editPackets, setEditPackets] = useState('');
  const [editWeight, setEditWeight] = useState('');
  const [editStoreName, setEditStoreName] = useState('');

  const handleOpenSellModal = (stock = null) => {
    setSelectedStockToSell(stock);
    setIsAddModalOpen(true);
  };

  const handleCloseSellModal = () => {
    setIsAddModalOpen(false);
    setSelectedStockToSell(null);
  };

  const handleOpenEditStock = (stk) => {
    setEditStoreStock(stk);
    setEditPackets(stk.availablePackets || 0);
    setEditWeight(stk.availableWeightKg || 0);
    setEditStoreName(stk.storeName || '');
  };

  const handleEditStockSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.put(`${import.meta.env.VITE_API_URL}/sales/store-stock/${editStoreStock._id}`, {
        availablePackets: Number(editPackets),
        availableWeightKg: Number(editWeight),
        storeName: editStoreName
      });
      setEditStoreStock(null);
      fetchStoreInventory();
    } catch (err) {
      alert(err.response?.data?.message || 'Error updating store stock');
    }
  };

  const handleDeleteStoreStock = async (stockId) => {
    if (!window.confirm('Are you sure you want to delete this store stock?')) return;
    try {
      await axios.delete(`${import.meta.env.VITE_API_URL}/sales/store-stock/${stockId}`);
      fetchStoreInventory();
    } catch (err) {
      alert(err.response?.data?.message || 'Error deleting store stock');
    }
  };

  const filterModeOptions = [
    { label: 'All Dates', value: 'All Dates' },
    { label: 'By Month', value: 'By Month' },
    { label: 'Single Date', value: 'Single Date' },
    { label: 'Date Range', value: 'Date Range' }
  ];

  const monthOptions = [
    { label: 'January', value: 1 }, { label: 'February', value: 2 },
    { label: 'March', value: 3 }, { label: 'April', value: 4 },
    { label: 'May', value: 5 }, { label: 'June', value: 6 },
    { label: 'July', value: 7 }, { label: 'August', value: 8 },
    { label: 'September', value: 9 }, { label: 'October', value: 10 },
    { label: 'November', value: 11 }, { label: 'December', value: 12 }
  ];

  const yearOptions = Array.from({ length: 6 }, (_, i) => {
    const year = new Date().getFullYear() - 3 + i;
    return { label: year.toString(), value: year };
  });

  const sellFromOptions = [
    { label: 'All Locations', value: 'All' },
    { label: 'Shop', value: 'Shop' },
    { label: 'Packaging Godown', value: 'Packaging Godown' }
  ];

  // Fetch Store Inward Dispatches & Ready Stock
  const fetchStoreInventory = async () => {
    setLoadingInventory(true);
    try {
      const sQuery = storeName !== 'All' ? storeName : '';
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/sales/store-inventory?storeName=${encodeURIComponent(sQuery)}`);
      setStoreInventory(res.data || { dispatches: [], shopStocks: [] });
    } catch (err) {
      console.error('Error fetching store inventory:', err);
    } finally {
      setLoadingInventory(false);
    }
  };

  // Fetch Sales & Billing Records
  const fetchSales = async () => {
    setLoadingSales(true);
    try {
      let url = `${import.meta.env.VITE_API_URL}/sales?`;
      const params = new URLSearchParams();

      if (searchTerm) params.append('search', searchTerm);
      if (sellFromFilter && sellFromFilter !== 'All') params.append('sellFrom', sellFromFilter);

      if (dateFilterMode === 'Single Date' && singleDate) {
        const dStr = singleDate.toISOString().split('T')[0];
        params.append('startDate', dStr);
        params.append('endDate', dStr);
      } else if (dateFilterMode === 'Date Range' && startDate && endDate) {
        params.append('startDate', startDate.toISOString().split('T')[0]);
        params.append('endDate', endDate.toISOString().split('T')[0]);
      } else if (dateFilterMode === 'By Month') {
        params.append('month', selectedMonth);
        params.append('year', selectedYear);
      }

      const res = await axios.get(`${url}${params.toString()}`);
      setSales(res.data || []);

      const statsRes = await axios.get(`${import.meta.env.VITE_API_URL}/sales/stats`);
      setStats(statsRes.data);
    } catch (err) {
      console.error('Error fetching sales:', err);
    } finally {
      setLoadingSales(false);
    }
  };

  useEffect(() => {
    fetchStoreInventory();
    fetchSales();
  }, [searchTerm, sellFromFilter, dateFilterMode, singleDate, startDate, endDate, selectedMonth, selectedYear]);

  const handleSaveSale = async (payload) => {
    await axios.post(`${import.meta.env.VITE_API_URL}/sales`, payload);
    fetchSales();
    fetchStoreInventory();
  };

  const handleDeleteSale = async (id) => {
    if (!window.confirm('Are you sure you want to delete this sale? This will automatically restore the sold stock.')) return;
    try {
      await axios.delete(`${import.meta.env.VITE_API_URL}/sales/${id}`);
      fetchSales();
      fetchStoreInventory();
    } catch (err) {
      alert(err.response?.data?.message || 'Error deleting sale');
    }
  };

  const openReceive = (dispatch) => {
    if (!dispatch) return;
    setReceiveDispatch(dispatch);
    setReceivedPackets(String(dispatch.packetsToDispatch || 0));
    setReceiveLoss(emptySplit());
  };

  const handleConfirmReceived = async (e) => {
    e.preventDefault();
    if (!receiveDispatch || savingReceive) return;
    const sent = Number(receiveDispatch.packetsToDispatch) || 0;
    const got = Number(receivedPackets);
    if (receivedPackets === '' || !Number.isInteger(got) || got < 0 || got > sent) {
      alert(`Received theli must be a whole number between 0 and ${sent}`);
      return;
    }
    const err = splitError({ expected: sent, actual: got, value: receiveLoss, mode: 'gap', unit: 'theli', integer: true });
    if (err) {
      alert(err);
      return;
    }
    setSavingReceive(true);
    try {
      await axios.put(`${import.meta.env.VITE_API_URL}/sales/confirm-dispatch/${receiveDispatch._id}`, {
        receivedPackets: got,
        receiveLoss: splitPayload({ value: receiveLoss }),
        receivedBy: user.name || user.email || ''
      });
      setReceiveDispatch(null);
      fetchStoreInventory();
    } catch (error) {
      alert(error.response?.data?.message || 'Error confirming dispatch receipt');
    }
    setSavingReceive(false);
  };

  // Calculations for Store Stock
  const totalStorePackets = (storeInventory.shopStocks || []).reduce((sum, s) => sum + (s.availablePackets || 0), 0);
  const totalStoreWeightKg = (storeInventory.shopStocks || []).reduce((sum, s) => sum + (s.availableWeightKg || 0), 0);

  // Pagination slice for sales
  const totalPages = Math.ceil(sales.length / itemsPerPage);
  const displayedSales = sales.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const storeColCount = userRole === 'super_admin' ? 7 : 6;

  // ---- display helpers ----
  const fmtNum = (n) => {
    const v = Number(n) || 0;
    return Number.isInteger(v) ? v.toLocaleString('en-IN') : v.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  };
  const money = (n) => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-');

  const shopStocks = storeInventory.shopStocks || [];
  const inventoryDispatches = storeInventory.dispatches || [];
  const dispatchOf = (stock) => inventoryDispatches.find(d => String(d._id) === String(stock.dispatchId));
  const isStockReceived = (stock) => {
    const d = dispatchOf(stock);
    return d ? (d.isReceivedAtShop || d.status === 'RECEIVED') : true;
  };
  const awaitingCount = shopStocks.filter(s => !isStockReceived(s)).length;
  const pendingSales = sales.filter(s => s.paymentStatus !== 'Paid');
  // Only what is still unpaid on each bill (older bills have no amountPaid)
  const pendingOf = (s) => s.paymentStatus === 'Paid' ? 0 : Math.max(0, (Number(s.finalAmount) || 0) - (Number(s.amountPaid) || 0));
  const pendingAmount = pendingSales.reduce((a, s) => a + pendingOf(s), 0);

  const editSizeG = Number(editStoreStock?.packetSizeGrams) || 0;

  // Pagination (10 rows per page; back to page 1 when filters change)
  const stockPager = usePagination(shopStocks, 10, activeTab);

  return (
    <main className="page sale-page">
      <PageHeader
        title={userRole === 'store' ? `${storeName} Store` : 'Sales & Billing'}
        subtitle="Stock received at stores, sale bills and payment history"
      >
        <button onClick={() => handleOpenSellModal(null)} className="btn-primary">
          <Plus size={16} /> New Sale
        </button>
      </PageHeader>

      <div className="kpi-grid">
        <div className="kpi-card" style={{ '--kpi-color': 'var(--color-success)' }}>
          <span className="kpi-icon"><Package size={18} /></span>
          <p className="kpi-label">In Store</p>
          <p className="kpi-value">{fmtNum(totalStorePackets)} <span>theli</span></p>
          <p className="kpi-meta">{totalStoreWeightKg.toFixed(2)} KG ready to sell</p>
        </div>
        <div className="kpi-card" style={{ '--kpi-color': 'var(--color-warning)' }}>
          <span className="kpi-icon"><Truck size={18} /></span>
          <p className="kpi-label">To Confirm</p>
          <p className="kpi-value">{awaitingCount}</p>
          <p className="kpi-meta">dispatches not yet received</p>
        </div>
        <div className="kpi-card" style={{ '--kpi-color': 'var(--color-primary)' }}>
          <span className="kpi-icon"><TrendingUp size={18} /></span>
          <p className="kpi-label">Total Revenue</p>
          <p className="kpi-value">₹{fmtNum(Math.round(stats.totalRevenue || 0))}</p>
          <p className="kpi-meta">{fmtNum(stats.totalSalesCount)} bills · {fmtNum(stats.totalTheliSold)} theli sold</p>
        </div>
        <div className="kpi-card" style={{ '--kpi-color': '#2a78d6' }}>
          <span className="kpi-icon"><CheckCircle size={18} /></span>
          <p className="kpi-label">Net Profit</p>
          <p className="kpi-value">₹{fmtNum(Math.round(stats.totalProfit || 0))}</p>
          <p className="kpi-meta">
            {pendingSales.length > 0 ? `₹${fmtNum(Math.round(pendingAmount))} payment pending` : 'no pending payments'}
          </p>
        </div>
      </div>

      <div className="tabs sale-tabs">
        <button className={`tab ${activeTab === 'stock' ? 'active' : ''}`} onClick={() => setActiveTab('stock')} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <Truck size={16} /> Store Stock <span className="tab-count">{shopStocks.length}</span>
        </button>
        <button className={`tab ${activeTab === 'sales' ? 'active' : ''}`} onClick={() => setActiveTab('sales')} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <FileText size={16} /> Sale Bills <span className="tab-count">{sales.length}</span>
        </button>
      </div>

      {/* TAB 1: STORE READY STOCK */}
      {activeTab === 'stock' && (
        <>
        <div className="table-card">
          <table className="data-table sb-table">
            <thead>
              <tr>
                <th>Challan</th>
                <th>Product</th>
                <th>Available</th>
                {userRole === 'super_admin' && <th>Store</th>}
                <th className={userRole === 'super_admin' ? 'col-merged' : ''}>Transport</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loadingInventory ? (
                <tr><td colSpan={storeColCount} className="cell-empty">Loading store stock...</td></tr>
              ) : shopStocks.length === 0 ? (
                <tr>
                  <td colSpan={storeColCount} className="cell-empty">
                    No stock in store yet. When the packaging unit dispatches stock, it appears here.
                  </td>
                </tr>
              ) : (
                stockPager.pageItems.map(stock => {
                  const matchedDispatch = dispatchOf(stock);
                  const isReceived = isStockReceived(stock);
                  const received = Number(matchedDispatch?.receivedPackets ?? matchedDispatch?.packetsToDispatch) || Number(stock.totalPackets) || Number(stock.availablePackets) || 0;
                  const avail = Number(stock.availablePackets) || 0;
                  const pct = received > 0 ? Math.min(100, Math.round((avail / received) * 100)) : 0;

                  return (
                    <tr key={stock._id} className={isReceived ? '' : 'sb-row-pending'}>
                      <td data-label="Challan" className="cell-primary">
                        {matchedDispatch?.dispatchId || stock.productionBatchId}
                        <span className="cell-sub" style={{ fontWeight: 400 }}>{fmtDate(stock.receivedDate)}</span>
                      </td>
                      <td data-label="Product" className="cell-full">
                        <span><span className="fw-600">{stock.productType}</span> <span className="text-muted">({stock.packetSizeGrams}g)</span></span>
                        <span className="cell-sub">Batch: {stock.stockBatchId || stock.productionBatchId}</span>
                      </td>
                      <td data-label="Available" className="cell-full">
                        <div className="sb-stock">
                          <div className="sb-stock-top">
                            <span><strong>{fmtNum(avail)}</strong> theli</span>
                            <span className="text-muted">of {fmtNum(received)}</span>
                          </div>
                          <span className="sb-meter"><span className={pct <= 20 ? 'low' : 'ok'} style={{ width: `${pct}%` }} /></span>
                          <span className="cell-sub">{fmtNum(stock.availableWeightKg)} KG · {fmtNum(Math.max(0, received - avail))} sold</span>
                        </div>
                      </td>
                      {userRole === 'super_admin' && (
                        <td data-label="Store">
                          <span className="sb-store"><Store size={14} />{stock.storeName}</span>
                          {matchedDispatch?.driverName && (
                            <span className="cell-sub desktop-only">{matchedDispatch.driverName}{matchedDispatch.tempoNumberPlate ? ` · ${matchedDispatch.tempoNumberPlate}` : ''}</span>
                          )}
                        </td>
                      )}
                      <td data-label="Transport" className={userRole === 'super_admin' ? 'col-merged' : ''}>
                        {matchedDispatch?.driverName || '-'}
                        {matchedDispatch?.tempoNumberPlate ? <span className="cell-sub">{matchedDispatch.tempoNumberPlate}</span> : null}
                      </td>
                      <td data-label="Status" className="cell-status">
                        {isReceived ? (
                          <span className="badge badge-success">Received</span>
                        ) : (
                          <button className="btn-success btn-sm" onClick={() => openReceive(matchedDispatch)} title="Mark this dispatch as received at the store">
                            <CheckCircle size={14} /> Confirm
                          </button>
                        )}
                      </td>
                      <td data-label="Actions" className="cell-actions">
                        <div className="action-group">
                          <button className="btn-primary btn-sm" onClick={() => handleOpenSellModal(stock)} disabled={avail <= 0} title={avail <= 0 ? 'Nothing left to sell' : 'Sell from this stock'}>
                            <ShoppingBag size={14} /> Sell
                          </button>
                          {matchedDispatch && (
                            <button className="icon-btn download" onClick={() => generateChallanPDF(matchedDispatch)} title="Download Challan PDF">
                              <Download size={16} />
                            </button>
                          )}
                          {isSuperAdmin() && (
                          <button className="icon-btn edit" onClick={() => handleOpenEditStock(stock)} title="Edit Store Stock">
                            <Edit size={16} />
                          </button>
                          )}
                          {isSuperAdmin() && (
                          <button className="icon-btn delete" onClick={() => handleDeleteStoreStock(stock._id)} title="Delete Store Stock">
                            <Trash2 size={16} />
                          </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={stockPager.page} totalPages={stockPager.totalPages} onPageChange={stockPager.setPage} />
        </>
      )}

      {/* TAB 2: SALE BILLS */}
      {activeTab === 'sales' && (
        <div>
          <div className="filter-bar">
            <input
              type="text"
              className="search-input filter-grow"
              placeholder="Search bill no, customer, product..."
              value={searchTerm}
              onChange={e => { setSearchTerm(e.target.value); setCurrentPage(1); }}
            />

            <div className="filter-item">
              <CustomDropdown
                options={sellFromOptions}
                value={sellFromFilter}
                onChange={opt => { setSellFromFilter(opt.value || 'All'); setCurrentPage(1); }}
                placeholder="Sold From"
              />
            </div>

            <div className="filter-item">
              <CustomDropdown
                options={filterModeOptions}
                value={dateFilterMode}
                onChange={opt => { setDateFilterMode(opt.value || 'All Dates'); setCurrentPage(1); }}
                placeholder="Filter by Date"
              />
            </div>

            {dateFilterMode === 'Single Date' && (
              <div className="filter-item">
                <CustomDatePicker value={singleDate} onChange={d => setSingleDate(d)} placeholder="Select Date" />
              </div>
            )}

            {dateFilterMode === 'Date Range' && (
              <div className="sale-filter-range">
                <div style={{ width: '160px' }}>
                  <CustomDatePicker value={startDate} onChange={d => setStartDate(d)} placeholder="Start Date" />
                </div>
                <span className="text-muted">to</span>
                <div style={{ width: '160px' }}>
                  <CustomDatePicker value={endDate} onChange={d => setEndDate(d)} placeholder="End Date" alignRight />
                </div>
              </div>
            )}

            {dateFilterMode === 'By Month' && (
              <div className="sale-filter-range">
                <div style={{ width: '150px' }}>
                  <CustomDropdown options={monthOptions} value={selectedMonth} onChange={opt => opt.value && setSelectedMonth(opt.value)} placeholder="Month" />
                </div>
                <div style={{ width: '110px' }}>
                  <CustomDropdown options={yearOptions} value={selectedYear} onChange={opt => opt.value && setSelectedYear(opt.value)} placeholder="Year" />
                </div>
              </div>
            )}
          </div>

          <div className="table-card">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Bill</th>
                  <th>Customer</th>
                  <th>Items</th>
                  <th>Sold From</th>
                  <th className="text-right">Amount</th>
                  <th>Payment</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loadingSales ? (
                  <tr><td colSpan="7" className="cell-empty">Loading sales...</td></tr>
                ) : displayedSales.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="cell-empty">
                      {sales.length === 0 && !searchTerm && dateFilterMode === 'All Dates' && sellFromFilter === 'All'
                        ? 'No sale bills yet. Click "New Sale" to create the first bill.'
                        : 'No sales match your filters.'}
                    </td>
                  </tr>
                ) : (
                  displayedSales.map(sale => (
                    <tr key={sale._id}>
                      <td data-label="Bill" className="cell-primary">
                        {sale.saleId}
                        <span className="cell-sub" style={{ fontWeight: 400 }}>{fmtDate(sale.saleDate)}</span>
                      </td>
                      <td data-label="Customer">
                        <span className="fw-600">{sale.customerName || 'Walk-in Customer'}</span>
                        {sale.customerMobile && <span className="cell-sub">+91 {sale.customerMobile}</span>}
                      </td>
                      <td data-label="Items" className="cell-full">
                        <span><span className="fw-600">{fmtNum(sale.totalTheli)} theli</span> <span className="text-muted">· {fmtNum(sale.totalWeightKg)} KG</span></span>
                        <span className="cell-sub">
                          {sale.items?.map(i => {
                            const u = i.soldUnit || i.rateType || 'theli';
                            const qStr = u === 'kg'
                              ? `${i.soldQuantity || i.weightKg} KG`
                              : u === 'gram'
                              ? `${i.soldQuantity || ((i.weightKg || 0) * 1000)} g`
                              : `${i.quantityTheli} theli`;
                            return `${i.productName} (${qStr})`;
                          }).join(', ')}
                        </span>
                      </td>
                      <td data-label="Sold From">
                        <span className={`badge ${sale.sellFrom === 'Packaging Godown' ? 'badge-info' : 'badge-primary'}`}>
                          {sale.sellFrom === 'Packaging Godown' ? 'Godown' : 'Store'}
                        </span>
                      </td>
                      <td data-label="Amount" className="text-right cell-right">
                        <span className="fw-600">₹{money(sale.finalAmount)}</span>
                        <span className={`cell-sub ${sale.totalProfit >= 0 ? 'text-success' : 'text-danger'}`}>profit ₹{money(sale.totalProfit)}</span>
                      </td>
                      <td data-label="Payment" className="cell-status">
                        <span className={`badge ${sale.paymentStatus === 'Paid' ? 'badge-success' : 'badge-warning'}`}>
                          {sale.paymentMode} · {sale.paymentStatus}
                        </span>
                        {pendingOf(sale) > 0.005 && <span className="cell-sub text-danger">pending ₹{money(pendingOf(sale))}</span>}
                      </td>
                      <td data-label="Actions" className="cell-actions">
                        <div className="action-group">
                          <button className="icon-btn download" onClick={() => generateSaleBill(sale)} title="Download PDF Sale Bill">
                            <Download size={16} />
                          </button>
                          <button className="icon-btn view" onClick={() => setViewSale(sale)} title="View Sale Details">
                            <Eye size={16} />
                          </button>
                          {isSuperAdmin() && (
                          <button className="icon-btn delete" onClick={() => handleDeleteSale(sale._id)} title="Delete Sale & Restore Stock">
                            <Trash2 size={16} />
                          </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={page => setCurrentPage(page)}
            />
          )}
        </div>
      )}

      {/* Modals */}
      <AddSaleModal
        isOpen={isAddModalOpen}
        onClose={handleCloseSellModal}
        onSave={handleSaveSale}
        initialStock={selectedStockToSell}
      />

      <ViewSaleModal
        isOpen={Boolean(viewSale)}
        onClose={() => setViewSale(null)}
        sale={viewSale}
      />

      {/* Edit Store Stock Modal */}
      <Modal
        isOpen={Boolean(editStoreStock)}
        onClose={() => setEditStoreStock(null)}
        size="md"
        title="Edit Store Stock"
        subtitle={editStoreStock ? `${editStoreStock.productType} ${editStoreStock.packetSizeGrams}g · ${editStoreStock.stockBatchId || editStoreStock.productionBatchId}` : ''}
        onSubmit={handleEditStockSubmit}
        footer={
          <>
            <button type="button" onClick={() => setEditStoreStock(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary"><CheckCircle size={16} /> Save Changes</button>
          </>
        }
      >
        {editStoreStock && (
          <>
            <div className="form-group">
              <label className="form-label">Store Name<span className="req">*</span></label>
              <div className="input-affix">
                <span className="affix"><Store size={14} /></span>
                <input type="text" value={editStoreName} onChange={e => setEditStoreName(e.target.value)} required />
              </div>
            </div>
            <div className="form-grid">
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Available Theli<span className="req">*</span></label>
                <div className="input-affix">
                  <input
                    type="number"
                    min="0"
                    value={editPackets}
                    onChange={e => {
                      const pkts = e.target.value;
                      setEditPackets(pkts);
                      if (editSizeG) {
                        setEditWeight(((Number(pkts) * editSizeG) / 1000).toFixed(2));
                      }
                    }}
                    required
                  />
                  <span className="affix">theli</span>
                </div>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Available Weight<span className="req">*</span></label>
                <div className="input-affix">
                  <input type="number" step="0.01" min="0" value={editWeight} onChange={e => setEditWeight(e.target.value)} required />
                  <span className="affix">KG</span>
                </div>
                {editSizeG > 0 && <p className="form-hint">Auto-filled from theli × {editSizeG}g</p>}
              </div>
            </div>
          </>
        )}
      </Modal>

      {/* Receive dispatch at store */}
      <Modal
        isOpen={!!receiveDispatch}
        title="Receive Dispatch"
        subtitle="Stage 5 · Store Receive — count the theli that arrived"
        size="lg"
        onClose={() => setReceiveDispatch(null)}
        onSubmit={handleConfirmReceived}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setReceiveDispatch(null)}>Cancel</button>
            <button type="submit" className="btn-success" disabled={savingReceive}>
              <CheckCircle size={16} /> {savingReceive ? 'Saving...' : 'Confirm Receipt'}
            </button>
          </>
        }
      >
        {receiveDispatch && (
          <>
            <div className="detail-grid cols-3" style={{ marginBottom: 16 }}>
              <div>
                <p className="detail-label">Challan</p>
                <p className="detail-value">{receiveDispatch.dispatchId}</p>
              </div>
              <div>
                <p className="detail-label">Product</p>
                <p className="detail-value">{receiveDispatch.productType} ({receiveDispatch.packetSizeGrams}g)</p>
              </div>
              <div>
                <p className="detail-label">Theli Sent</p>
                <p className="detail-value">{fmtNum(receiveDispatch.packetsToDispatch)} theli</p>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Good Theli Received<span className="req">*</span></label>
              <div className="input-affix">
                <input
                  type="number" min="0" step="1" max={receiveDispatch.packetsToDispatch}
                  value={receivedPackets} onChange={e => setReceivedPackets(e.target.value)} required autoFocus
                />
                <span className="affix">theli</span>
              </div>
            </div>
            {receivedPackets !== '' && (
              <LossSplit
                config={lossConfig}
                stage="STORE_RECEIVE"
                mode="gap"
                title="Sent vs Received"
                expected={Number(receiveDispatch.packetsToDispatch) || 0}
                actual={Number(receivedPackets) || 0}
                unit="theli"
                integer
                value={receiveLoss}
                onChange={setReceiveLoss}
                hideWhenNoGap={false}
              />
            )}
          </>
        )}
      </Modal>
    </main>
  );
};

export default SaleList;
