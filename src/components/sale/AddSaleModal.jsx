import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Receipt, Store, Warehouse, Check } from 'lucide-react';
import axios from 'axios';
import Modal from '../common/Modal';
import CustomDropdown from '../common/CustomDropdown';
import { useAccountBalances, accountOptions } from '../../pages/finance/AccountBalances';
import '../purchase/PurchasePaymentFields.css';
import './SaleModals.css';

const AddSaleModal = ({ isOpen, onClose, onSave, initialSellFrom = 'Shop', initialStock = null }) => {
  const [sellFrom, setSellFrom] = useState(initialSellFrom); // 'Shop' or 'Packaging Godown'
  const [customerName, setCustomerName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customers, setCustomers] = useState([]);
  // Payment, same as a Finance collection: which account the money went to
  const [payMode, setPayMode] = useState('Cash');
  const [payAccount, setPayAccount] = useState('Cash');
  const [payRef, setPayRef] = useState('');
  // 'full' = whole bill paid now, 'part' = some or nothing now, the rest stays pending
  const [payType, setPayType] = useState('full');
  const [paidNow, setPaidNow] = useState('');
  const { accounts } = useAccountBalances(isOpen);
  const [discount, setDiscount] = useState(0);
  const [notes, setNotes] = useState('');

  // Available inventory list
  const [availableStock, setAvailableStock] = useState([]);
  const [loadingStock, setLoadingStock] = useState(false);
  const [productSettingsList, setProductSettingsList] = useState([]);
  const [costingById, setCostingById] = useState({});

  // Items
  const [items, setItems] = useState([
    {
      productName: '',
      packetSizeGrams: 0,
      inventorySourceId: initialStock?._id || '',
      batchSelection: 'MANUAL',
      quantityTheli: 1,
      quantityKg: '',
      inputMode: 'theli', // 'theli' or 'kg'
      rateType: 'theli',  // 'theli' or 'kg'
      sellingRate: '',
      costPerPacket: 0,
      maxAvailableTheli: 0,
      challanId: '',
      productionBatchId: '',
      stockBatchId: '',
      storeName: ''
    }
  ]);

  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset form whenever modal opens
  useEffect(() => {
    if (isOpen) {
      if (initialSellFrom) {
        setSellFrom(initialSellFrom);
      }
      setCustomerName('');
      setCustomerMobile('');
      setCustomerAddress('');
      setPayMode('Cash');
      setPayAccount('Cash');
      setPayRef('');
      setPayType('full');
      setPaidNow('');
      setDiscount(0);
      setNotes('');
      setItems([
        {
          productName: '',
          packetSizeGrams: 0,
          inventorySourceId: initialStock?._id || '',
          batchSelection: 'MANUAL',
          quantityTheli: 1,
          quantityKg: '',
          inputMode: 'theli',
          rateType: 'theli',
          sellingRate: '',
          costPerPacket: 0,
          maxAvailableTheli: 0,
          challanId: '',
          productionBatchId: '',
          stockBatchId: '',
          storeName: ''
        }
      ]);
      fetchProductSettings();
      fetchCosting();
      fetchCustomers();
    }
  }, [isOpen, initialSellFrom, initialStock]);

  // Settings can arrive after the stock was auto-selected — fill any empty rate from them
  useEffect(() => {
    if (!productSettingsList.length) return;
    setItems(prev => prev.map(it => {
      if (it.sellingRate || !it.productName) return it;
      const ps = productSettingsList.find(p => p.productName === it.productName && Number(p.packetSizeGrams) === Number(it.packetSizeGrams));
      return ps && ps.defaultSellingRate > 0 ? { ...it, sellingRate: ps.defaultSellingRate } : it;
    }));
  }, [productSettingsList, availableStock]);

  // Fetch available stock whenever sellFrom changes
  useEffect(() => {
    if (isOpen) {
      fetchStock();
    }
  }, [isOpen, sellFrom]);

  const fetchCustomers = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/sales/customers`);
      setCustomers(res.data || []);
    } catch (err) {
      console.error('Error fetching customers:', err);
    }
  };

  // Picking a known party brings its own mobile / address
  const handleCustomerSelect = (opt) => {
    setCustomerName(opt.value);
    const known = customers.find(c => c.name === opt.value);
    setCustomerMobile(known?.mobile || '');
    setCustomerAddress(known?.address || '');
  };

  const handleAddCustomer = (name) => {
    setCustomerName(name);
    setCustomerMobile('');
    setCustomerAddress('');
  };

  const fetchProductSettings = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/settings/products`);
      setProductSettingsList(res.data || []);
    } catch (err) {
      console.error('Error fetching settings products:', err);
    }
  };

  // Cost breakdown per packed batch (keyed by ready-stock id)
  const fetchCosting = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/stocks/costing`);
      setCostingById(Object.fromEntries((res.data || []).map(r => [String(r._id), r])));
    } catch (err) {
      console.error('Error fetching costing:', err);
    }
  };

  const fetchStock = async () => {
    setLoadingStock(true);
    try {
      const u = JSON.parse(localStorage.getItem('user') || '{}');
      const sName = u.role === 'store' ? (u.name || '') : '';
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/sales/available-stock?sellFrom=${sellFrom}&storeName=${encodeURIComponent(sName)}`);
      const stockData = res.data || [];
      setAvailableStock(stockData);

      // Auto-select initialStock if provided, otherwise select first available arrival
      if (initialStock && initialStock._id) {
        handleStockSelect(0, initialStock._id, stockData);
      } else if (stockData.length > 0) {
        handleStockSelect(0, stockData[0]._id, stockData);
      }
    } catch (err) {
      console.error('Error fetching stock:', err);
    } finally {
      setLoadingStock(false);
    }
  };

  if (!isOpen) return null;

  // Format label for each stock arrival in dropdown
  const getStockOptionLabel = (stk) => {
    const prodName = stk.productType || stk.productName;
    const size = stk.packetSizeGrams;
    const avail = stk.availablePackets;
    const challanNo = (typeof stk.dispatchId === 'object' && stk.dispatchId?.dispatchId) 
      ? stk.dispatchId.dispatchId 
      : (stk.productionBatchId || '');
    const storeStr = stk.storeName ? ` [${stk.storeName}]` : '';
    const dateStr = stk.receivedDate ? ` • ${new Date(stk.receivedDate).toLocaleDateString()}` : '';

    if (sellFrom === 'Packaging Godown') {
      return `${prodName} ${size}g · ${stk.stockBatchId || stk.productionBatchId || 'Batch'} · ${avail} pkts`;
    }

    return `${prodName} ${size}g · ${challanNo}${storeStr} · ${avail} pkts${dateStr}`;
  };

  const handleStockSelect = (index, stockId, customStock = null) => {
    if (!stockId) {
      setItems(prevItems => {
        const newItems = [...prevItems];
        newItems[index] = {
          ...newItems[index],
          inventorySourceId: '',
          batchSelection: 'MANUAL',
          productName: '',
          packetSizeGrams: 0,
          maxAvailableTheli: 0,
          costPerPacket: 0,
          quantityTheli: '',
          quantityKg: '',
          sellingRate: '',
          challanId: '',
          productionBatchId: '',
          stockBatchId: '',
          storeName: ''
        };
        return newItems;
      });
      return;
    }

    const stockToUse = customStock || availableStock;
    const stock = stockToUse.find(s => String(s._id) === String(stockId));
    if (!stock) return;

    const name = stock.productType || stock.productName;
    const size = Number(stock.packetSizeGrams) || 100;
    const maxAvail = Number(stock.availablePackets) || 0;

    // Look up default rate in master settings
    const matchedSetting = productSettingsList.find(
      ps => ps.productName === name && Number(ps.packetSizeGrams) === size
    );
    const defaultRate = matchedSetting && matchedSetting.defaultSellingRate > 0 
      ? matchedSetting.defaultSellingRate 
      : '';

    const packetsPerKg = 1000 / (size || 100);
    // Start with everything available in this stock; the user lowers it if selling less
    const initialQty = maxAvail > 0 ? maxAvail : '';
    const challanNo = (typeof stock.dispatchId === 'object' && stock.dispatchId?.dispatchId) 
      ? stock.dispatchId.dispatchId 
      : (stock.productionBatchId || '');

    setItems(prevItems => {
      const newItems = [...prevItems];
      const existingRate = newItems[index]?.sellingRate;
      newItems[index] = {
        ...newItems[index],
        inventorySourceId: stock._id,
        batchSelection: 'MANUAL',
        productName: name,
        packetSizeGrams: size,
        maxAvailableTheli: maxAvail,
        costPerPacket: stock.costPerPacket || 0,
        readyStockId: String(stock.readyStockId || stock._id),
        quantityTheli: initialQty,
        quantityKg: initialQty ? Number((initialQty / packetsPerKg).toFixed(2)) : '',
        sellingRate: existingRate || defaultRate,
        challanId: challanNo,
        productionBatchId: stock.productionBatchId || '',
        stockBatchId: stock.stockBatchId || '',
        storeName: stock.storeName || ''
      };
      return newItems;
    });
  };

  const handleSellFromChange = (newLocation) => {
    setSellFrom(newLocation);
    setItems([
      {
        productName: '',
        packetSizeGrams: 0,
        inventorySourceId: '',
        batchSelection: 'MANUAL',
        quantityTheli: 1,
        quantityKg: '',
        inputMode: 'theli',
        rateType: 'theli',
        sellingRate: '',
        costPerPacket: 0,
        maxAvailableTheli: 0,
        challanId: '',
        productionBatchId: '',
        stockBatchId: '',
        storeName: ''
      }
    ]);
  };

  // Convert quantity between theli and kg
  const handleQuantityChange = (index, value, mode) => {
    const newItems = [...items];
    const size = newItems[index].packetSizeGrams || 100;
    const packetsPerKg = 1000 / size;

    if (mode === 'theli') {
      const theli = value === '' ? '' : Number(value);
      newItems[index].quantityTheli = theli;
      newItems[index].quantityKg = theli === '' ? '' : Number((theli / packetsPerKg).toFixed(2));
      newItems[index].inputMode = 'theli';
    } else {
      const kg = value === '' ? '' : Number(value);
      newItems[index].quantityKg = kg;
      newItems[index].quantityTheli = kg === '' ? '' : Math.round(kg * packetsPerKg);
      newItems[index].inputMode = 'kg';
    }
    setItems(newItems);
  };

  const handleRateChange = (index, value) => {
    const newItems = [...items];
    newItems[index].sellingRate = value === '' ? '' : Number(value);
    setItems(newItems);
  };

  const handleRateTypeChange = (index, type) => {
    const newItems = [...items];
    newItems[index].rateType = type;
    setItems(newItems);
  };

  const addItemRow = () => {
    setItems([
      ...items,
      {
        productName: '',
        packetSizeGrams: 0,
        inventorySourceId: '',
        batchSelection: 'MANUAL',
        quantityTheli: 1,
        quantityKg: '',
        inputMode: 'theli',
        rateType: 'theli',
        sellingRate: '',
        costPerPacket: 0,
        maxAvailableTheli: 0,
        challanId: '',
        productionBatchId: '',
        stockBatchId: '',
        storeName: ''
      }
    ]);
  };

  const removeItemRow = (index) => {
    if (items.length === 1) return;
    setItems(items.filter((_, i) => i !== index));
  };

  const money = (n) => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // Profit of one item, per theli and in total (rate per KG is converted to per theli)
  const profitOf = (item) => {
    const cost = Number(item.costPerPacket) || 0;
    const rate = Number(item.sellingRate) || 0;
    const ratePerTheli = item.rateType === 'kg' ? (rate * (Number(item.packetSizeGrams) || 0)) / 1000 : rate;
    const perTheli = ratePerTheli - cost;
    const qty = Number(item.quantityTheli) || 0;
    return { cost, rate, ratePerTheli, perTheli, total: perTheli * qty, margin: ratePerTheli > 0 ? (perTheli / ratePerTheli) * 100 : 0 };
  };

  // Calculations
  // Same maths as the server (saleController): KG = packets × packet size, never the typed / rounded KG,
  // so the amount and profit shown here are exactly what gets saved
  const calculateItemAmount = (item) => {
    const numTheli = Number(item.quantityTheli) || 0;
    const rate = Number(item.sellingRate) || 0;

    if (item.rateType === 'theli') {
      return numTheli * rate;
    }
    return ((numTheli * (Number(item.packetSizeGrams) || 0)) / 1000) * rate;
  };

  const subTotal = items.reduce((sum, item) => sum + calculateItemAmount(item), 0);
  const totalTheli = items.reduce((sum, item) => sum + (Number(item.quantityTheli) || 0), 0);
  const totalWeightKg = items.reduce((sum, item) => sum + ((Number(item.quantityTheli) || 0) * (Number(item.packetSizeGrams) || 0)) / 1000, 0);
  const discountVal = Number(discount) || 0;
  const grandTotal = Math.max(0, subTotal - discountVal);

  const totalCost = items.reduce((sum, item) => {
    return sum + ((Number(item.quantityTheli) || 0) * (item.costPerPacket || 0));
  }, 0);
  const estimatedProfit = grandTotal - totalCost;
  const marginPct = grandTotal > 0 ? (estimatedProfit / grandTotal) * 100 : 0;
  // Money received now; the rest of the bill stays pending (udhar) and is collected later in Payment & Finance
  const billAmount = Math.round(grandTotal * 100) / 100;
  const receivedNow = payType === 'full' ? billAmount : Math.min(Math.round((Number(paidNow) || 0) * 100) / 100, billAmount);
  const pendingNow = Math.max(0, Math.round((billAmount - receivedNow) * 100) / 100);
  const payLabel = pendingNow > 0
    ? `Paid ₹${money(receivedNow)} · Pending ₹${money(pendingNow)}`
    : `Paid · into ${payAccount}`;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    for (let i = 0; i < items.length; i++) {
      const itm = items[i];
      if (!itm.inventorySourceId || !itm.productName) {
        alert(`Please select a stock / challan item for Item #${i + 1}`);
        return;
      }
      if (!itm.quantityTheli || itm.quantityTheli <= 0) {
        alert(`Please enter a valid quantity for Item #${i + 1}`);
        return;
      }
      if (itm.quantityTheli > itm.maxAvailableTheli) {
        alert(`Item #${i + 1}: Requested ${itm.quantityTheli} packets exceeds available stock of ${itm.maxAvailableTheli} packets.`);
        return;
      }
      if (!itm.sellingRate || itm.sellingRate <= 0) {
        alert(`Please enter a valid selling rate for Item #${i + 1}`);
        return;
      }
    }

    if (payType === 'part') {
      if (Number(paidNow) < 0) return alert('Paid amount cannot be negative');
      if (Number(paidNow) > billAmount + 0.005) return alert(`Paid amount cannot be more than the bill ₹${money(billAmount)}`);
      // A pending bill must say who owes it, or it can never be collected
      if (pendingNow > 0 && !customerName.trim()) return alert('Enter the customer name for a pending bill');
    }

    // Selling below cost needs a confirmation
    const lossItems = items
      .map((itm, i) => ({ i, p: profitOf(itm) }))
      .filter(({ p }) => p.cost > 0 && p.perTheli < -0.005);
    if (lossItems.length > 0) {
      const lines = lossItems.map(({ i, p }) => `Item #${i + 1}: rate ₹${money(p.ratePerTheli)} is below cost ₹${money(p.cost)} (loss ₹${money(-p.total)})`).join('\n');
      if (!window.confirm(`These items are being sold at a LOSS:\n\n${lines}\n\nSave the sale anyway?`)) return;
    } else if (grandTotal > 0 && estimatedProfit < 0) {
      if (!window.confirm(`After the ₹${money(discountVal)} discount this sale makes a LOSS of ₹${money(-estimatedProfit)}.\n\nSave the sale anyway?`)) return;
    }

    setIsSubmitting(true);
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const createdBy = user.name || user.email || 'Admin';

    try {
      const payload = {
        sellFrom,
        customerName: customerName.trim() || 'Walk-in Customer',
        customerMobile,
        customerAddress,
        // Recorded as a collection in Payment & Finance (account balance goes up by this amount)
        payment: { amount: receivedNow, account: payAccount, mode: payMode, reference: payRef.trim() },
        discount: discountVal,
        notes,
        createdBy,
        items: items.map(item => ({
          productName: item.productName,
          packetSizeGrams: item.packetSizeGrams,
          quantityTheli: Number(item.quantityTheli),
          weightKg: Number(item.quantityKg),
          rateType: item.rateType,
          sellingRate: Number(item.sellingRate),
          batchSelection: 'MANUAL',
          inventorySourceId: item.inventorySourceId || undefined,
          productionBatchId: item.productionBatchId || undefined,
          stockBatchId: item.stockBatchId || undefined,
          challanId: item.challanId || undefined,
          storeName: item.storeName || undefined
        }))
      };

      await onSave(payload);
      onClose();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Error creating sale');
    } finally {
      setIsSubmitting(false);
    }
  };

  // The account decides everything; the payment mode just follows it (cash in hand or into a bank)
  const chooseAccount = (name) => {
    setPayAccount(name);
    setPayMode(name === 'Cash' ? 'Cash' : 'Bank Transfer');
  };

  const stockOptions = availableStock.map((stk) => ({
    label: getStockOptionLabel(stk),
    value: String(stk._id)
  }));

  const filledItems = items.filter(it => it.inventorySourceId && Number(it.quantityTheli) > 0 && Number(it.sellingRate) > 0);
  const itemsDone = filledItems.length === items.length && items.every(it => Number(it.quantityTheli) <= it.maxAvailableTheli);
  const fromGodown = sellFrom === 'Packaging Godown';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title="New Sale"
      subtitle={fromGodown ? 'Sell packed stock directly from the packaging godown' : 'Sell packets from store ready stock'}
      onSubmit={handleSubmit}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="btn-primary"
            disabled={isSubmitting || availableStock.length === 0}
          >
            <Receipt size={16} /> {isSubmitting ? 'Saving Sale...' : `Save & Generate Bill${grandTotal > 0 ? (pendingNow > 0 ? ` · Paid ₹${money(receivedNow)} · Pending ₹${money(pendingNow)}` : ` · ₹${money(grandTotal)}`) : ''}`}
          </button>
        </>
      }
    >
      <div className="pf-layout">
        <div className="pf-steps">
          {/* STEP 1: where from + customer */}
          <section className="pf-step">
            <div className="pf-step-head">
              <span className="pf-step-num">1</span>
              <div>
                <h3 className="pf-step-title">Stock & Customer</h3>
                <p className="pf-step-hint">Where the packets come from and who is buying</p>
              </div>
            </div>
            <div className="pf-step-body">
              <div className="sl-source">
                {[
                  { key: 'Shop', label: 'Store Ready Stock', hint: 'Packets received at a store', Icon: Store },
                  { key: 'Packaging Godown', label: 'Packaging Godown', hint: 'Packets straight from packing', Icon: Warehouse },
                ].map(({ key, label, hint, Icon }) => (
                  <button
                    key={key}
                    type="button"
                    className={`sl-source-btn ${sellFrom === key ? 'active' : ''}`}
                    onClick={() => sellFrom !== key && handleSellFromChange(key)}
                  >
                    <span className="sl-source-icon"><Icon size={18} /></span>
                    <span>
                      <span className="sl-source-label">{label}</span>
                      <span className="cell-sub">{hint}</span>
                    </span>
                    {sellFrom === key && <Check size={16} className="sl-source-check" />}
                  </button>
                ))}
              </div>

              <div className="form-grid" style={{ marginTop: 16 }}>
                <div className="form-group">
                  <label className="form-label">Customer / Party Name</label>
                  <CustomDropdown
                    options={customers.map(c => ({ label: c.name, value: c.name }))}
                    value={customerName}
                    onChange={handleCustomerSelect}
                    onAddNew={handleAddCustomer}
                    placeholder="Walk-in Customer · select or type"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Mobile Number</label>
                  <div className="input-affix">
                    <span className="affix">+91</span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      placeholder="Optional"
                      value={customerMobile}
                      maxLength="10"
                      onChange={e => setCustomerMobile(e.target.value.replace(/\D/g, ''))}
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* STEP 2: items */}
          <section className="pf-step">
            <div className="pf-step-head">
              <span className={`pf-step-num ${itemsDone ? 'done' : ''}`}>{itemsDone ? <Check size={15} /> : 2}</span>
              <div>
                <h3 className="pf-step-title">Items</h3>
                <p className="pf-step-hint">Pick the stock, enter packets and rate · default rate comes from Settings</p>
              </div>
            </div>
            <div className="pf-step-body">
              {loadingStock ? (
                <p className="text-muted" style={{ margin: 0 }}>Loading available stock...</p>
              ) : availableStock.length === 0 ? (
                <div className="alert alert-warning" style={{ margin: 0 }}>
                  No ready stock available in {fromGodown ? 'the packaging godown' : 'store stock'}.
                  {fromGodown ? ' Complete a machine run first.' : ' Dispatch stock to a store first.'}
                </div>
              ) : (
                <>
                  {items.map((item, index) => {
                    const itemAmount = calculateItemAmount(item);
                    const over = item.maxAvailableTheli > 0 && Number(item.quantityTheli) > item.maxAvailableTheli;
                    return (
                      <div key={index} className={`sl-item ${over ? 'over' : ''}`}>
                        <div className="sl-item-head">
                          <span className="sl-item-no">Item {index + 1}</span>
                          {item.productName && <span className="fw-600">{item.productName} <span className="text-muted">{item.packetSizeGrams}g</span></span>}
                          <span className="sl-item-amount">₹{money(itemAmount)}</span>
                          {items.length > 1 && (
                            <button type="button" className="icon-btn delete" title="Remove item" onClick={() => removeItemRow(index)}>
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>

                        <div className="form-group">
                          <label className="form-label">{fromGodown ? 'Packed Batch' : 'Store Stock / Challan'}<span className="req">*</span></label>
                          <CustomDropdown
                            options={stockOptions}
                            value={item.inventorySourceId ? String(item.inventorySourceId) : ''}
                            onChange={opt => handleStockSelect(index, opt.value)}
                            placeholder="Select stock"
                          />
                        </div>

                        <div className="sl-item-grid">
                          <div className="form-group">
                            <label className="form-label">
                              Packets<span className="req">*</span>
                              {item.maxAvailableTheli > 0 && <span className={`sl-avl ${over ? 'over' : ''}`}>{item.maxAvailableTheli} available</span>}
                            </label>
                            <div className="input-affix" style={over ? { borderColor: 'var(--color-danger)' } : undefined}>
                              <input
                                type="number"
                                min="1"
                                max={item.maxAvailableTheli || undefined}
                                placeholder="0"
                                value={item.quantityTheli}
                                onChange={e => handleQuantityChange(index, e.target.value, 'theli')}
                                required
                              />
                              <span className="affix">pkts</span>
                            </div>
                            <p className={`form-hint ${over ? 'text-danger' : ''}`}>
                              {over ? `Only ${item.maxAvailableTheli} packets in this stock` : item.quantityKg ? `${item.quantityKg} KG` : ' '}
                            </p>
                          </div>
                          <div className="form-group">
                            <label className="form-label">Rate<span className="req">*</span></label>
                            <div className="input-affix">
                              <span className="affix">₹</span>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                placeholder="0.00"
                                value={item.sellingRate}
                                onChange={e => handleRateChange(index, e.target.value)}
                                required
                              />
                              <span className="affix">/ pkt</span>
                            </div>
                            <p className="form-hint">{item.costPerPacket ? `cost ₹${money(item.costPerPacket)} / pkt` : ' '}</p>
                          </div>
                        </div>

                        {item.inventorySourceId && (() => {
                          const p = profitOf(item);
                          const c = costingById[item.readyStockId]?.costing;
                          const packTransport = c ? (Number(c.packagingCost) || 0) + (Number(c.transportCost) || 0) : 0;
                          return (
                            <>
                              {c && p.cost > 0 && (
                                <p className="sl-cost-line">
                                  Cost / theli: raw ₹{money(c.rawCost)} + pack & transport ₹{money(packTransport)}
                                  {Number(c.otherCost) > 0 && ` + other ₹${money(c.otherCost)}`}
                                  {Number(c.wastageCost) > 0 && ` + wastage ₹${money(c.wastageCost)}`}
                                  {' '}= <strong>₹{money(p.cost)}</strong>
                                </p>
                              )}
                              {p.cost <= 0 ? (
                                <div className="alert alert-warning sl-msg">
                                  Costing is not set for this batch, so profit cannot be worked out. Check the purchase costing and use Recalculate Costs in Settings.
                                </div>
                              ) : p.rate <= 0 ? (
                                <div className="alert alert-info sl-msg">
                                  Enter a rate above ₹{money(p.cost)} / theli to make a profit.
                                </div>
                              ) : p.perTheli < -0.005 ? (
                                <div className="alert alert-error sl-msg">
                                  <strong>Loss:</strong> rate ₹{money(p.ratePerTheli)} is ₹{money(-p.perTheli)} below the cost of ₹{money(p.cost)} per theli
                                  {Number(item.quantityTheli) > 0 && ` · total loss ₹${money(-p.total)}`}. Minimum rate without loss: ₹{money(p.cost)}.
                                </div>
                              ) : Math.abs(p.perTheli) <= 0.005 ? (
                                <div className="alert alert-warning sl-msg">
                                  No profit: the rate equals the cost of ₹{money(p.cost)} per theli.
                                </div>
                              ) : (
                                <div className="alert alert-success sl-msg">
                                  <strong>Profit:</strong> ₹{money(p.perTheli)} per theli ({p.margin.toFixed(1)}%)
                                  {Number(item.quantityTheli) > 0 && ` · ₹${money(p.total)} on ${item.quantityTheli} theli`}
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    );
                  })}
                  <button type="button" className="sl-add" onClick={addItemRow}>
                    <Plus size={16} /> Add another item
                  </button>
                </>
              )}
            </div>
          </section>

          {/* STEP 3: payment */}
          <section className="pf-step">
            <div className="pf-step-head">
              <span className="pf-step-num">3</span>
              <div>
                <h3 className="pf-step-title">Payment</h3>
                <p className="pf-step-hint">Money received goes into the chosen account in Payment &amp; Finance</p>
              </div>
            </div>
            <div className="pf-step-body">
              <div className="sl-paytype">
                {[
                  { key: 'full', label: 'Full Paid' },
                  { key: 'part', label: 'Part Paid / Pending' },
                ].map(({ key, label }) => (
                  <button key={key} type="button" className={`sl-paytype-btn ${payType === key ? 'active' : ''}`} onClick={() => setPayType(key)}>
                    {payType === key && <Check size={15} />} {label}
                  </button>
                ))}
              </div>

              {payType === 'part' && (
                <div className="form-grid" style={{ marginBottom: 16 }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Paid Now</label>
                    <div className="input-affix">
                      <span className="affix">₹</span>
                      <input type="number" min="0" step="0.01" placeholder="0 if nothing paid" value={paidNow} onChange={e => setPaidNow(e.target.value)} />
                    </div>
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Pending</label>
                    <p className="sl-pending-value">₹{money(pendingNow)}</p>
                    <p className="form-hint">Collect it later in Payment &amp; Finance → Collection</p>
                  </div>
                </div>
              )}

              {/* Same three accounts as Payment & Finance — the money paid now is added to the one picked */}
              {receivedNow > 0 && (
              <div className="form-grid">
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Received In<span className="req">*</span></label>
                  <CustomDropdown
                    placement="auto"
                    options={accountOptions(accounts)}
                    value={payAccount}
                    onChange={opt => opt.value && chooseAccount(opt.value)}
                    placeholder="Select account"
                  />
                  <p className="form-hint">₹{money(receivedNow)} will be added to {payAccount}</p>
                </div>
                {payAccount !== 'Cash' && (
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Reference</label>
                    <input type="text" className="form-control" placeholder="UPI / cheque / transaction no. (optional)" value={payRef} onChange={e => setPayRef(e.target.value)} />
                  </div>
                )}
              </div>
              )}

              <div className="form-grid" style={{ marginTop: 16 }}>
                <div className="form-group">
                  <label className="form-label">Discount</label>
                  <div className="input-affix">
                    <span className="affix">₹</span>
                    <input type="number" min="0" value={discount} onChange={e => setDiscount(e.target.value)} />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Notes</label>
                  <input type="text" className="form-control" placeholder="Optional reference" value={notes} onChange={e => setNotes(e.target.value)} />
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Live bill */}
        <aside className="pf-summary">
          <p className="pf-summary-title">Bill Summary</p>
          <div className="pf-summary-row"><span>Customer</span><span>{customerName.trim() || 'Walk-in Customer'}</span></div>
          <div className="pf-summary-row"><span>From</span><span>{fromGodown ? 'Packaging Godown' : 'Store Stock'}</span></div>
          <div className="pf-summary-row"><span>Items</span><span>{filledItems.length} of {items.length}</span></div>
          <div className="pf-summary-row"><span>Packets</span><span>{totalTheli}</span></div>
          <div className="pf-summary-row"><span>Weight</span><span>{totalWeightKg.toFixed(2)} KG</span></div>
          <div className="pf-summary-row"><span>Subtotal</span><span>₹{money(subTotal)}</span></div>
          {discountVal > 0 && <div className="pf-summary-row"><span>Discount</span><span className="text-danger">− ₹{money(discountVal)}</span></div>}

          <div className="pf-total">
            <p className="pf-total-label">Grand Total</p>
            <p className="pf-total-value">₹{money(grandTotal)}</p>
            <p className="pf-total-calc">{payLabel}</p>
          </div>
          {pendingNow > 0 && (
            <>
              <div className="pf-summary-row" style={{ marginTop: 12 }}><span>Paid now</span><span className="text-success">₹{money(receivedNow)}</span></div>
              <div className="pf-summary-row"><span>Pending</span><span className="text-danger fw-600">₹{money(pendingNow)}</span></div>
            </>
          )}

          <div className="pf-summary-row" style={{ marginTop: 12 }}><span>Total cost</span><span>₹{money(totalCost)}</span></div>
          <div className={`sl-profit ${subTotal <= 0 ? 'none' : estimatedProfit >= 0 ? 'pos' : 'neg'}`}>
            <span>{subTotal > 0 && estimatedProfit < 0 ? 'Estimated loss' : 'Estimated profit'}</span>
            <strong>
              {subTotal > 0 ? `₹${money(Math.abs(estimatedProfit))}` : '—'}
              {subTotal > 0 && ` (${marginPct.toFixed(1)}%)`}
            </strong>
          </div>
          {subTotal > 0 && discountVal > 0 && estimatedProfit < 0 && subTotal - totalCost >= 0 && (
            <p className="form-hint text-danger" style={{ marginTop: 6 }}>The discount of ₹{money(discountVal)} turns this sale into a loss.</p>
          )}
        </aside>
      </div>
    </Modal>
  );
};

export default AddSaleModal;
