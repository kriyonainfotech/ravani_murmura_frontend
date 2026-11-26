import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Receipt, Store, Warehouse, Check } from 'lucide-react';
import axios from 'axios';
import Modal from '../common/Modal';
import CustomDropdown from '../common/CustomDropdown';
import { useAccountBalances, accountOptions } from '../../pages/finance/AccountBalances';
import { useCostingUnit, COSTING_UNITS } from '../../context/CostingUnitContext';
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

  const { costingUnit, convertCost, formatCost, getUnitLabel, getUnitName } = useCostingUnit();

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

  // Format label for each stock product in dropdown
  const getStockOptionLabel = (stk) => {
    const prodName = stk.productType || stk.productName;
    const size = stk.packetSizeGrams;
    const avail = stk.availablePackets;
    const storeStr = stk.storeName ? ` [${stk.storeName}]` : '';

    const kgStr = stk.availableWeightKg ? ` (${stk.availableWeightKg} KG)` : '';
    if (sellFrom === 'Packaging Godown') {
      return `${prodName} ${size}g · ${avail} theli${kgStr}`;
    }

    return `${prodName} ${size}g${storeStr} · ${avail} theli${kgStr}`;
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
    const maxAvailTheli = Number(stock.availablePackets) || 0;
    const maxAvailKg = stock.availableWeightKg != null ? Number(stock.availableWeightKg) : (maxAvailTheli * size) / 1000;
    const maxAvailGram = maxAvailKg * 1000;

    // Look up default rate in master settings
    const matchedSetting = productSettingsList.find(
      ps => ps.productName === name && Number(ps.packetSizeGrams) === size
    );
    const defaultRate = matchedSetting && matchedSetting.defaultSellingRate > 0 
      ? matchedSetting.defaultSellingRate 
      : '';

    const packetsPerKg = 1000 / (size || 100);
    // Start with everything available in this stock; the user lowers it if selling less
    const initialQty = maxAvailTheli > 0 ? maxAvailTheli : '';
    const challanNo = (typeof stock.dispatchId === 'object' && stock.dispatchId?.dispatchId) 
      ? stock.dispatchId.dispatchId 
      : (stock.productionBatchId || '');

    const batchUnit = stock.costingUnit || costingById[String(stock.readyStockId || stock._id)]?.costing?.costingUnit || 'theli';

    setItems(prevItems => {
      const newItems = [...prevItems];
      const existingRate = newItems[index]?.sellingRate;
      let calculatedDefaultRate = defaultRate;
      if (defaultRate && batchUnit === 'kg') {
        calculatedDefaultRate = Math.round(defaultRate * packetsPerKg * 100) / 100;
      } else if (defaultRate && batchUnit === 'gram') {
        calculatedDefaultRate = Math.round((defaultRate / (size || 100)) * 1000) / 1000;
      }

      newItems[index] = {
        ...newItems[index],
        inventorySourceId: stock._id,
        batchSelection: 'MANUAL',
        productName: name,
        packetSizeGrams: size,
        maxAvailableTheli: maxAvailTheli,
        maxAvailableKg: Number(maxAvailKg.toFixed(3)),
        maxAvailableGram: Number(maxAvailGram.toFixed(1)),
        costPerPacket: stock.costPerPacket || 0,
        costPerKg: stock.costPerKg || (size > 0 ? (stock.costPerPacket * (1000 / size)) : 0),
        costPerGram: stock.costPerGram || ((stock.costPerKg || (stock.costPerPacket * (1000 / size))) / 1000),
        readyStockId: String(stock.readyStockId || stock._id),
        quantityTheli: initialQty,
        quantityKg: initialQty ? Number((initialQty / packetsPerKg).toFixed(2)) : '',
        quantityGram: initialQty ? Number(((initialQty / packetsPerKg) * 1000).toFixed(0)) : '',
        rateType: batchUnit,
        inputMode: batchUnit === 'kg' ? 'kg' : (batchUnit === 'gram' ? 'gram' : 'theli'),
        sellingRate: existingRate || calculatedDefaultRate,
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
        quantityGram: '',
        inputMode: 'theli',
        rateType: 'theli',
        sellingRate: '',
        costPerPacket: 0,
        costPerKg: 0,
        costPerGram: 0,
        maxAvailableTheli: 0,
        maxAvailableKg: 0,
        maxAvailableGram: 0,
        challanId: '',
        productionBatchId: '',
        stockBatchId: '',
        storeName: ''
      }
    ]);
  };

  // Convert quantity between theli, kg, and gram
  const handleQuantityChange = (index, value, mode) => {
    const newItems = [...items];
    const size = newItems[index].packetSizeGrams || 100;
    const packetsPerKg = 1000 / size;

    if (mode === 'theli') {
      const theli = value === '' ? '' : Number(value);
      newItems[index].quantityTheli = theli;
      newItems[index].quantityKg = theli === '' ? '' : Number((theli / packetsPerKg).toFixed(3));
      newItems[index].quantityGram = theli === '' ? '' : Number((theli * size).toFixed(1));
      newItems[index].inputMode = 'theli';
    } else if (mode === 'kg') {
      const kg = value === '' ? '' : Number(value);
      newItems[index].quantityKg = kg;
      newItems[index].quantityTheli = kg === '' ? '' : Number((kg * packetsPerKg).toFixed(2));
      newItems[index].quantityGram = kg === '' ? '' : Number((kg * 1000).toFixed(1));
      newItems[index].inputMode = 'kg';
    } else if (mode === 'gram') {
      const gm = value === '' ? '' : Number(value);
      newItems[index].quantityGram = gm;
      newItems[index].quantityKg = gm === '' ? '' : Number((gm / 1000).toFixed(3));
      newItems[index].quantityTheli = gm === '' ? '' : Number((gm / size).toFixed(2));
      newItems[index].inputMode = 'gram';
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
    const prevType = newItems[index].rateType || newItems[index].inputMode || 'theli';
    const rate = Number(newItems[index].sellingRate);
    const grams = Number(newItems[index].packetSizeGrams) || 200;
    const ppk = 1000 / grams;

    if (rate > 0 && prevType !== type) {
      let ratePerTheli = rate;
      if (prevType === 'kg') ratePerTheli = rate / ppk;
      else if (prevType === 'gram') ratePerTheli = rate * grams;

      let converted = ratePerTheli;
      if (type === 'kg') converted = ratePerTheli * ppk;
      else if (type === 'gram') converted = ratePerTheli / grams;

      newItems[index].sellingRate = Math.round(converted * 10000) / 10000;
    }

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
        quantityGram: '',
        inputMode: 'theli',
        rateType: 'theli',
        sellingRate: '',
        costPerPacket: 0,
        costPerKg: 0,
        costPerGram: 0,
        maxAvailableTheli: 0,
        maxAvailableKg: 0,
        maxAvailableGram: 0,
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

  // Profit of one item, per unit and in total
  const profitOf = (item) => {
    const pktGrams = Number(item.packetSizeGrams) || 0;
    const curType = item.rateType || item.inputMode || 'theli';
    const costPkt = Number(item.costPerPacket) || 0;
    const costKg = Number(item.costPerKg) || (pktGrams > 0 ? (costPkt * 1000) / pktGrams : costPkt);
    const costGram = Number(item.costPerGram) || (costKg / 1000);

    const unitCost = curType === 'kg' ? costKg : curType === 'gram' ? costGram : costPkt;
    const unitRate = Number(item.sellingRate) || 0;
    const perUnit = unitRate - unitCost;

    const amount = calculateItemAmount(item);
    const cost = calculateItemCost(item);
    const total = amount - cost;
    const margin = amount > 0 ? (total / amount) * 100 : 0;

    return { cost: unitCost, rate: unitRate, perUnit, total, margin };
  };

  // Calculations: exact amounts according to selected selling unit and rate unit
  const calculateItemAmount = (item) => {
    const rate = Number(item.sellingRate) || 0;
    const pktGrams = Number(item.packetSizeGrams) || 0;
    const mode = item.inputMode || 'theli';
    const rateType = item.rateType || mode;

    let qtyInRateUnit = 0;
    if (rateType === 'kg') {
      if (mode === 'kg') qtyInRateUnit = Number(item.quantityKg) || 0;
      else if (mode === 'gram') qtyInRateUnit = (Number(item.quantityGram) || 0) / 1000;
      else qtyInRateUnit = ((Number(item.quantityTheli) || 0) * pktGrams) / 1000;
    } else if (rateType === 'gram') {
      if (mode === 'gram') qtyInRateUnit = Number(item.quantityGram) || 0;
      else if (mode === 'kg') qtyInRateUnit = (Number(item.quantityKg) || 0) * 1000;
      else qtyInRateUnit = (Number(item.quantityTheli) || 0) * pktGrams;
    } else {
      if (mode === 'theli') qtyInRateUnit = Number(item.quantityTheli) || 0;
      else if (mode === 'kg') qtyInRateUnit = pktGrams > 0 ? ((Number(item.quantityKg) || 0) * 1000) / pktGrams : 0;
      else qtyInRateUnit = pktGrams > 0 ? (Number(item.quantityGram) || 0) / pktGrams : 0;
    }
    return Math.round(qtyInRateUnit * rate * 100) / 100;
  };

  const calculateItemCost = (item) => {
    const mode = item.inputMode || 'theli';
    const pktGrams = Number(item.packetSizeGrams) || 0;
    const costPerPacket = Number(item.costPerPacket) || 0;
    const costPerKg = Number(item.costPerKg) || (pktGrams > 0 ? (costPerPacket * 1000) / pktGrams : costPerPacket);
    const costPerGram = Number(item.costPerGram) || (costPerKg / 1000);

    if (mode === 'kg') {
      return (Number(item.quantityKg) || 0) * costPerKg;
    }
    if (mode === 'gram') {
      return (Number(item.quantityGram) || 0) * costPerGram;
    }
    return (Number(item.quantityTheli) || 0) * costPerPacket;
  };

  const subTotal = items.reduce((sum, item) => sum + calculateItemAmount(item), 0);
  const totalTheli = items.reduce((sum, item) => {
    const mode = item.inputMode || 'theli';
    const size = Number(item.packetSizeGrams) || 0;
    if (mode === 'theli') return sum + (Number(item.quantityTheli) || 0);
    if (mode === 'kg') return sum + (size > 0 ? ((Number(item.quantityKg) || 0) * 1000) / size : 0);
    return sum + (size > 0 ? (Number(item.quantityGram) || 0) / size : 0);
  }, 0);
  const totalWeightKg = items.reduce((sum, item) => {
    const mode = item.inputMode || 'theli';
    const size = Number(item.packetSizeGrams) || 0;
    if (mode === 'kg') return sum + (Number(item.quantityKg) || 0);
    if (mode === 'gram') return sum + ((Number(item.quantityGram) || 0) / 1000);
    return sum + (((Number(item.quantityTheli) || 0) * size) / 1000);
  }, 0);
  const discountVal = Number(discount) || 0;
  const grandTotal = Math.max(0, subTotal - discountVal);

  const totalCost = items.reduce((sum, item) => sum + calculateItemCost(item), 0);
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
      const mode = itm.inputMode || 'theli';
      if (mode === 'kg') {
        if (!itm.quantityKg || Number(itm.quantityKg) <= 0) {
          alert(`Please enter a valid KG quantity for Item #${i + 1}`);
          return;
        }
        if (itm.maxAvailableKg > 0 && Number(itm.quantityKg) > itm.maxAvailableKg + 0.001) {
          alert(`Item #${i + 1}: Requested ${itm.quantityKg} KG exceeds available stock of ${itm.maxAvailableKg} KG.`);
          return;
        }
      } else if (mode === 'gram') {
        if (!itm.quantityGram || Number(itm.quantityGram) <= 0) {
          alert(`Please enter a valid Gram quantity for Item #${i + 1}`);
          return;
        }
        if (itm.maxAvailableGram > 0 && Number(itm.quantityGram) > itm.maxAvailableGram + 0.1) {
          alert(`Item #${i + 1}: Requested ${itm.quantityGram} g exceeds available stock of ${itm.maxAvailableGram} g.`);
          return;
        }
      } else {
        if (!itm.quantityTheli || Number(itm.quantityTheli) <= 0) {
          alert(`Please enter a valid Theli quantity for Item #${i + 1}`);
          return;
        }
        if (itm.maxAvailableTheli > 0 && Number(itm.quantityTheli) > itm.maxAvailableTheli) {
          alert(`Item #${i + 1}: Requested ${itm.quantityTheli} theli exceeds available stock of ${itm.maxAvailableTheli} theli.`);
          return;
        }
      }

      if (!itm.sellingRate || Number(itm.sellingRate) <= 0) {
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
      .filter(({ p }) => p.cost > 0 && p.perUnit < -0.005);
    if (lossItems.length > 0) {
      const lines = lossItems.map(({ i, p }) => `Item #${i + 1}: rate ₹${money(p.rate)} is below cost ₹${money(p.cost)} (loss ₹${money(-p.total)})`).join('\n');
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
        items: items.map(item => {
          const mode = item.inputMode || 'theli';
          const size = Number(item.packetSizeGrams) || 0;
          let qtyTheli = Number(item.quantityTheli) || 0;
          let weightKg = 0;
          let soldQty = 0;

          if (mode === 'kg') {
            weightKg = Number(item.quantityKg) || 0;
            soldQty = weightKg;
            qtyTheli = size > 0 ? (weightKg * 1000) / size : qtyTheli;
          } else if (mode === 'gram') {
            soldQty = Number(item.quantityGram) || 0;
            weightKg = soldQty / 1000;
            qtyTheli = size > 0 ? soldQty / size : qtyTheli;
          } else {
            soldQty = qtyTheli;
            weightKg = size > 0 ? (qtyTheli * size) / 1000 : 0;
          }

          return {
            productName: item.productName,
            packetSizeGrams: size,
            quantityTheli: qtyTheli,
            weightKg,
            soldUnit: mode,
            soldQuantity: soldQty,
            rateType: item.rateType || mode,
            sellingRate: Number(item.sellingRate),
            batchSelection: 'MANUAL',
            inventorySourceId: item.inventorySourceId || undefined,
            productionBatchId: item.productionBatchId || undefined,
            stockBatchId: item.stockBatchId || undefined,
            challanId: item.challanId || undefined,
            storeName: item.storeName || undefined
          };
        })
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
      subtitle={fromGodown ? 'Sell packed stock directly from the packaging godown' : 'Sell ready stock from store'}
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
                <p className="pf-step-hint">Where the stock comes from and who is buying</p>
              </div>
            </div>
            <div className="pf-step-body">
              <div className="sl-source">
                {[
                  { key: 'Shop', label: 'Store Ready Stock', hint: 'Stock received at a store', Icon: Store },
                  { key: 'Packaging Godown', label: 'Packaging Godown', hint: 'Stock straight from packing', Icon: Warehouse },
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
                <p className="pf-step-hint">Pick the stock, enter quantity and rate · default rate comes from Settings</p>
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
                    const over = item.inputMode === 'kg'
                      ? (item.maxAvailableKg > 0 && Number(item.quantityKg) > item.maxAvailableKg)
                      : item.inputMode === 'gram'
                      ? (item.maxAvailableGram > 0 && Number(item.quantityGram) > item.maxAvailableGram)
                      : (item.maxAvailableTheli > 0 && Number(item.quantityTheli) > item.maxAvailableTheli);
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
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                              <label className="form-label" style={{ margin: 0 }}>
                                Quantity<span className="req">*</span>
                              </label>
                              <div style={{ display: 'inline-flex', gap: '2px', background: '#f1f5f9', borderRadius: '4px', padding: '2px', border: '1px solid #e2e8f0' }}>
                                <button
                                  type="button"
                                  onClick={() => handleQuantityChange(index, item.quantityTheli, 'theli')}
                                  style={{
                                    border: 'none',
                                    background: (item.inputMode || 'theli') === 'theli' ? '#fff' : 'transparent',
                                    color: (item.inputMode || 'theli') === 'theli' ? '#d32f2f' : '#64748b',
                                    fontWeight: 700,
                                    fontSize: '10px',
                                    padding: '2px 6px',
                                    borderRadius: '3px',
                                    cursor: 'pointer'
                                  }}
                                >Theli</button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleQuantityChange(index, item.quantityKg, 'kg');
                                    if ((item.rateType || 'theli') === 'theli') handleRateTypeChange(index, 'kg');
                                  }}
                                  style={{
                                    border: 'none',
                                    background: item.inputMode === 'kg' ? '#fff' : 'transparent',
                                    color: item.inputMode === 'kg' ? '#d32f2f' : '#64748b',
                                    fontWeight: 700,
                                    fontSize: '10px',
                                    padding: '2px 6px',
                                    borderRadius: '3px',
                                    cursor: 'pointer'
                                  }}
                                >KG</button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleQuantityChange(index, item.quantityGram, 'gram');
                                    if ((item.rateType || 'theli') === 'theli') handleRateTypeChange(index, 'gram');
                                  }}
                                  style={{
                                    border: 'none',
                                    background: item.inputMode === 'gram' ? '#fff' : 'transparent',
                                    color: item.inputMode === 'gram' ? '#d32f2f' : '#64748b',
                                    fontWeight: 700,
                                    fontSize: '10px',
                                    padding: '2px 6px',
                                    borderRadius: '3px',
                                    cursor: 'pointer'
                                  }}
                                >Gram</button>
                              </div>
                            </div>
                            <div className="input-affix" style={over ? { borderColor: 'var(--color-danger)' } : undefined}>
                              <input
                                type="number"
                                step="any"
                                min="0.001"
                                placeholder="0"
                                value={item.inputMode === 'kg' ? item.quantityKg : item.inputMode === 'gram' ? item.quantityGram : item.quantityTheli}
                                onChange={e => handleQuantityChange(index, e.target.value, item.inputMode || 'theli')}
                                required
                              />
                              <span className="affix">{item.inputMode === 'kg' ? 'KG' : item.inputMode === 'gram' ? 'Gram' : 'theli'}</span>
                            </div>
                            <p className={`form-hint ${over ? 'text-danger' : ''}`}>
                              {over
                                ? `Only ${item.inputMode === 'kg' ? `${item.maxAvailableKg} KG` : item.inputMode === 'gram' ? `${item.maxAvailableGram} g` : `${item.maxAvailableTheli} theli`} in stock`
                                : item.inputMode === 'kg'
                                ? `${item.quantityTheli || 0} theli (${item.packetSizeGrams}g)`
                                : item.inputMode === 'gram'
                                ? `${item.quantityKg || 0} KG (${item.quantityTheli || 0} theli)`
                                : `${item.quantityKg || 0} KG`}
                            </p>
                          </div>
                          <div className="form-group">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                              <label className="form-label" style={{ margin: 0 }}>Rate<span className="req">*</span></label>
                              <div style={{ display: 'inline-flex', gap: '2px', background: '#f1f5f9', borderRadius: '4px', padding: '2px', border: '1px solid #e2e8f0' }}>
                                <button
                                  type="button"
                                  onClick={() => handleRateTypeChange(index, 'theli')}
                                  style={{
                                    border: 'none',
                                    background: (item.rateType || 'theli') === 'theli' ? '#fff' : 'transparent',
                                    color: (item.rateType || 'theli') === 'theli' ? '#d32f2f' : '#64748b',
                                    fontWeight: 700,
                                    fontSize: '10px',
                                    padding: '2px 6px',
                                    borderRadius: '3px',
                                    cursor: 'pointer',
                                    boxShadow: (item.rateType || 'theli') === 'theli' ? '0 1px 2px rgba(0,0,0,0.1)' : 'none'
                                  }}
                                >/ Theli</button>
                                <button
                                  type="button"
                                  onClick={() => handleRateTypeChange(index, 'kg')}
                                  style={{
                                    border: 'none',
                                    background: item.rateType === 'kg' ? '#fff' : 'transparent',
                                    color: item.rateType === 'kg' ? '#d32f2f' : '#64748b',
                                    fontWeight: 700,
                                    fontSize: '10px',
                                    padding: '2px 6px',
                                    borderRadius: '3px',
                                    cursor: 'pointer',
                                    boxShadow: item.rateType === 'kg' ? '0 1px 2px rgba(0,0,0,0.1)' : 'none'
                                  }}
                                >/ KG</button>
                                <button
                                  type="button"
                                  onClick={() => handleRateTypeChange(index, 'gram')}
                                  style={{
                                    border: 'none',
                                    background: item.rateType === 'gram' ? '#fff' : 'transparent',
                                    color: item.rateType === 'gram' ? '#d32f2f' : '#64748b',
                                    fontWeight: 700,
                                    fontSize: '10px',
                                    padding: '2px 6px',
                                    borderRadius: '3px',
                                    cursor: 'pointer',
                                    boxShadow: item.rateType === 'gram' ? '0 1px 2px rgba(0,0,0,0.1)' : 'none'
                                  }}
                                >/ Gram</button>
                              </div>
                            </div>
                            <div className="input-affix">
                              <span className="affix">₹</span>
                              <input
                                type="number"
                                step="any"
                                min="0"
                                placeholder="0.00"
                                value={item.sellingRate}
                                onChange={e => handleRateChange(index, e.target.value)}
                                required
                              />
                              <span className="affix">
                                {item.rateType === 'kg' ? '/ KG' : item.rateType === 'gram' ? '/ g' : '/ theli'}
                              </span>
                            </div>
                            {(() => {
                              const grams = Number(item.packetSizeGrams) || 200;
                              const curType = item.rateType || 'theli';
                              const costVal = convertCost(item.costPerPacket, grams, curType);
                              return item.costPerPacket ? (
                                <p className="form-hint">
                                  cost ₹{formatCost(costVal, curType)} {getUnitLabel(curType)}
                                </p>
                              ) : <p className="form-hint">&nbsp;</p>;
                            })()}
                          </div>
                        </div>

                        {item.inventorySourceId && (() => {
                          const p = profitOf(item);
                          const c = costingById[item.readyStockId]?.costing;
                          const packTransport = c ? (Number(c.packagingCost) || 0) + (Number(c.transportCost) || 0) : 0;
                          const grams = Number(item.packetSizeGrams) || 200;
                          const curType = item.rateType || 'theli';
                          const curUnitLabel = getUnitLabel(curType);

                          const cRaw = convertCost(c?.rawCost, grams, curType);
                          const cPack = convertCost(packTransport, grams, curType);
                          const cOther = convertCost(c?.otherCost, grams, curType);
                          const cWastage = convertCost(c?.wastageCost, grams, curType);
                          const cTotal = convertCost(p.cost, grams, curType);
                          const rateDisplay = Number(item.sellingRate) || 0;
                          const profitPerUnit = curType === 'kg'
                            ? (grams > 0 ? (p.perTheli * 1000) / grams : p.perTheli)
                            : curType === 'gram'
                            ? (grams > 0 ? p.perTheli / grams : p.perTheli)
                            : p.perTheli;

                          return (
                            <>
                              {c && p.cost > 0 && (
                                <p className="sl-cost-line">
                                  Cost {curUnitLabel}: raw ₹{formatCost(cRaw, curType)} + pack & transport ₹{formatCost(cPack, curType)}
                                  {Number(c.otherCost) > 0 && ` + other ₹${formatCost(cOther, curType)}`}
                                  {Number(c.wastageCost) > 0 && ` + wastage ₹${formatCost(cWastage, curType)}`}
                                  {' '}= <strong>₹{formatCost(cTotal, curType)}</strong>
                                </p>
                              )}
                              {p.cost <= 0 ? (
                                <div className="alert alert-warning sl-msg">
                                  Costing is not set for this batch, so profit cannot be worked out. Check the purchase costing and use Recalculate Costs in Settings.
                                </div>
                              ) : p.rate <= 0 ? (
                                <div className="alert alert-info sl-msg">
                                  Enter a rate above ₹{formatCost(cTotal, curType)} {curUnitLabel} to make a profit.
                                </div>
                              ) : p.perTheli < -0.005 ? (
                                <div className="alert alert-error sl-msg">
                                  <strong>Loss:</strong> rate ₹{formatCost(rateDisplay, curType)} is ₹{formatCost(Math.abs(profitPerUnit), curType)} below the cost of ₹{formatCost(cTotal, curType)} {curUnitLabel}
                                  {Number(item.quantityTheli) > 0 && ` · total loss ₹${money(-p.total)}`}. Minimum rate without loss: ₹{formatCost(cTotal, curType)}.
                                </div>
                              ) : Math.abs(p.perTheli) <= 0.005 ? (
                                <div className="alert alert-warning sl-msg">
                                  No profit: the rate equals the cost of ₹{formatCost(cTotal, curType)} {curUnitLabel}.
                                </div>
                              ) : (
                                <div className="alert alert-success sl-msg">
                                  <strong>Profit:</strong> ₹{formatCost(profitPerUnit, curType)} {curUnitLabel} ({p.margin.toFixed(1)}%)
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
          <div className="pf-summary-row"><span>Total Theli</span><span>{totalTheli}</span></div>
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
