import React, { useState, useEffect, useMemo } from 'react';
import CustomDatePicker from '../common/CustomDatePicker';
import CustomDropdown from '../common/CustomDropdown';
import Modal from '../common/Modal';
import { Check, ChevronDown, ChevronUp, Plus, Scale, Truck, IndianRupee } from 'lucide-react';
import axios from 'axios';

const COMMON_SIZES = [
  { label: '100g', grams: 100 },
  { label: '200g', grams: 200 },
  { label: '250g', grams: 250 },
  { label: '400g', grams: 400 },
  { label: '500g', grams: 500 },
  { label: '1000g (1 KG)', grams: 1000 }
];

const initialSupplierOptions = [
  { label: 'ABC Suppliers', value: 'ABC Suppliers' },
  { label: 'XYZ Traders', value: 'XYZ Traders' },
  { label: 'Global Foods', value: 'Global Foods' },
];

const AddPurchaseModal = ({ isOpen, onClose, onSave, purchasesData = [] }) => {
  const [supplierOptions, setSupplierOptions] = useState(initialSupplierOptions);
  const [productsList, setProductsList] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);

  // Quick Add Product state
  const [showQuickAddProduct, setShowQuickAddProduct] = useState(false);
  const [quickProdName, setQuickProdName] = useState('');
  const [quickProdGrams, setQuickProdGrams] = useState(200);
  const [quickProdRate, setQuickProdRate] = useState('');
  const [quickProdLoading, setQuickProdLoading] = useState(false);
  const [quickProdError, setQuickProdError] = useState('');

  // Primary Purchase Details (strictly in KG)
  const [billNumber, setBillNumber] = useState('');
  const [supplier, setSupplier] = useState('');
  const [partyMobileNumber, setPartyMobileNumber] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(null);
  const [item, setItem] = useState('');
  const [quantity, setQuantity] = useState('');
  const [rate, setRate] = useState('');
  const [costingUnit, setCostingUnit] = useState('kg');
  
  // Extra costs & delivery (optional)
  const [packagingCost, setPackagingCost] = useState('');
  const [transportCost, setTransportCost] = useState('');
  const [otherCost, setOtherCost] = useState('');
  const [driverOptions, setDriverOptions] = useState([]);
  const [registeredDrivers, setRegisteredDrivers] = useState([]);
  const [selectedDriverId, setSelectedDriverId] = useState(null);
  const [driverName, setDriverName] = useState('');
  const [driverMobileNumber, setDriverMobileNumber] = useState('');
  const [tempoNumber, setTempoNumber] = useState('');
  const [driverRatePerKg, setDriverRatePerKg] = useState('');
  const [driverRateUnit, setDriverRateUnit] = useState('rupee'); // default rupee
  const [driverAdvance, setDriverAdvance] = useState('');
  const [fromAddress, setFromAddress] = useState('');
  const [toAddress, setToAddress] = useState('');
  
  const [createdBy, setCreatedBy] = useState('Super Admin');
  const [showMore, setShowMore] = useState(false);

  // Fetch created products from backend
  const fetchProducts = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/settings/products`);
      if (Array.isArray(res.data)) {
        setProductsList(res.data);
      }
    } catch (err) {
      console.error('Error fetching products for purchase:', err);
    }
  };

  // Fetch registered drivers from Driver Management
  const fetchDrivers = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/drivers`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` }
      });
      if (Array.isArray(res.data)) {
        setRegisteredDrivers(res.data);
      }
    } catch (err) {
      console.error('Error fetching drivers for purchase:', err);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchProducts();
      fetchDrivers();
    }
  }, [isOpen]);

  useEffect(() => {
    if (purchasesData && purchasesData.length > 0) {
      const known = new Map(initialSupplierOptions.map(o => [o.value.toLowerCase(), o]));
      purchasesData.forEach(p => {
        if (p.supplier && !known.has(p.supplier.toLowerCase())) {
          known.set(p.supplier.toLowerCase(), { label: p.supplier, value: p.supplier, mobile: p.partyMobileNumber || '' });
        } else if (p.supplier && p.partyMobileNumber && !known.get(p.supplier.toLowerCase()).mobile) {
          known.set(p.supplier.toLowerCase(), { ...known.get(p.supplier.toLowerCase()), mobile: p.partyMobileNumber });
        }
      });
      setSupplierOptions(prev => {
        const merged = new Map(prev.map(o => [o.value.toLowerCase(), o]));
        known.forEach((v, k) => merged.set(k, { ...merged.get(k), ...v }));
        return [...merged.values()];
      });

      const uniqueDrivers = [];
      const driverMap = new Map();
      purchasesData.forEach(p => {
        if (p.driverName && !driverMap.has(p.driverName)) {
          driverMap.set(p.driverName, true);
          uniqueDrivers.push({
            label: p.driverName,
            value: p.driverName,
            mobile: p.driverMobileNumber || '',
            tempo: p.tempoNumber || ''
          });
        }
      });
      setDriverOptions(uniqueDrivers);
    }
  }, [purchasesData]);

  // Combined item options from created products and previous purchases
  const itemOptions = useMemo(() => {
    const list = [];
    const seen = new Set();

    // 1. Products created in Product Master
    productsList.forEach(p => {
      const key = (p.productName || '').trim().toLowerCase();
      if (!key) return;
      seen.add(key);
      const grams = Number(p.packetSizeGrams) || 200;
      const ppk = Number(p.packetsPerKg) || (grams > 0 ? Number((1000 / grams).toFixed(2)) : 5);
      list.push({
        label: `${p.productName} (${grams}g · ${ppk} Theli/KG)`,
        value: p.productName,
        product: p
      });
    });

    // 2. Any prior purchased items not already in products
    if (purchasesData && purchasesData.length > 0) {
      purchasesData.forEach(p => {
        const key = (p.item || '').trim().toLowerCase();
        if (key && !seen.has(key)) {
          seen.add(key);
          list.push({
            label: p.item,
            value: p.item,
            product: null
          });
        }
      });
    }

    // 3. Fallbacks if list is still empty
    if (list.length === 0) {
      ['Raw Murmura', 'Rice', 'Loose Murmura'].forEach(name => {
        list.push({ label: name, value: name, product: null });
      });
    }

    return list;
  }, [productsList, purchasesData]);

  // When selected item changes, find matching product setting
  useEffect(() => {
    if (!item) {
      setSelectedProduct(null);
      return;
    }
    const cleanItem = item.trim().toLowerCase();
    const match = productsList.find(p => (p.productName || '').trim().toLowerCase() === cleanItem);
    setSelectedProduct(match || null);
  }, [item, productsList]);

  const handleDriverSelect = (opt) => {
    const val = opt?.value || opt?.label || '';
    setDriverName(val);
    const d = opt?.driver || registeredDrivers.find(x =>
      x.name.toLowerCase() === val.toLowerCase() ||
      (x._id && x._id === opt?.value)
    );
    if (d) {
      setSelectedDriverId(d._id);
      setDriverName(d.name);
      setDriverMobileNumber(d.phone || '');
      setTempoNumber(d.vehicleNumber || '');
      if (d.defaultRatePerKg != null && d.defaultRatePerKg !== '') {
        setDriverRatePerKg(d.defaultRatePerKg.toString());
      }
      if (d.rateUnit) {
        setDriverRateUnit(d.rateUnit);
      }
    } else {
      setSelectedDriverId(null);
      if (opt?.mobile) setDriverMobileNumber(opt.mobile);
      if (opt?.tempo) setTempoNumber(opt.tempo);
    }
  };

  const handleAddDriver = (newDriver) => {
    const clean = (newDriver || '').trim();
    const d = registeredDrivers.find(x =>
      clean.toLowerCase() === x.name.toLowerCase() ||
      clean.toLowerCase().startsWith(x.name.toLowerCase())
    );
    if (d) {
      handleDriverSelect({ value: d.name, driver: d });
      return;
    }
    setDriverName(clean);
    setSelectedDriverId(null);
  };

  const driverDropdownOptions = useMemo(() => {
    const list = [];
    const seen = new Set();

    registeredDrivers.forEach(d => {
      const k = (d.name || '').trim().toLowerCase();
      if (!k) return;
      seen.add(k);
      const rLabel = d.defaultRatePerKg ? ` · ${d.rateUnit === 'paise' ? `${d.defaultRatePerKg}p` : `₹${d.defaultRatePerKg}`}/KG` : '';
      list.push({
        label: `${d.name} (${d.vehicleNumber || d.vehicleType || 'Tempo'}${rLabel})`,
        value: d.name,
        driver: d
      });
    });

    driverOptions.forEach(d => {
      const k = (d.value || '').trim().toLowerCase();
      if (k && !seen.has(k)) {
        seen.add(k);
        list.push(d);
      }
    });

    return list;
  }, [registeredDrivers, driverOptions]);

  useEffect(() => {
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if (user && user.name) {
      setCreatedBy(user.name);
    }
  }, []);

  // Reset state when opening
  useEffect(() => {
    if (!isOpen) return;
    setBillNumber('');
    setSupplier('');
    setPartyMobileNumber('');
    setPurchaseDate(null);
    setItem('');
    setQuantity('');
    setRate('');
    setCostingUnit('kg');
    setPackagingCost('');
    setTransportCost('');
    setOtherCost('');
    setSelectedDriverId(null);
    setDriverName('');
    setDriverMobileNumber('');
    setTempoNumber('');
    setDriverRatePerKg('');
    setDriverRateUnit('rupee');
    setDriverAdvance('');
    setFromAddress('');
    setToAddress('');
    setShowMore(false);
    setShowQuickAddProduct(false);
  }, [isOpen]);

  const handleAddSupplier = (newSupplierName) => {
    if (newSupplierName && newSupplierName.trim() !== '') {
      const formattedName = newSupplierName.trim();
      const newOption = { label: formattedName, value: formattedName };
      if (!supplierOptions.find(opt => opt.value.toLowerCase() === formattedName.toLowerCase())) {
        setSupplierOptions([...supplierOptions, newOption]);
      }
      setSupplier(formattedName);
    }
  };

  const handleSupplierSelect = (opt) => {
    setSupplier(opt.value);
    if (opt.mobile) {
      setPartyMobileNumber(opt.mobile);
    }
  };

  const handleItemSelect = (opt) => {
    setItem(opt.value);
    if (opt.product) {
      setSelectedProduct(opt.product);
    }
  };

  const handleAddNewItemPrompt = (newItemName) => {
    setQuickProdName(newItemName || '');
    setQuickProdGrams(200);
    setQuickProdRate('');
    setQuickProdError('');
    setShowQuickAddProduct(true);
  };

  // Quick Add Product save handler
  const handleSaveQuickProduct = async (e) => {
    if (e) e.preventDefault();
    if (!quickProdName.trim()) {
      setQuickProdError('Product name is required');
      return;
    }
    const grams = Number(quickProdGrams) || 1000;
    const ppk = grams > 0 ? Number((1000 / grams).toFixed(2)) : 1;

    setQuickProdLoading(true);
    setQuickProdError('');
    try {
      const res = await axios.post(`${import.meta.env.VITE_API_URL}/settings/products`, {
        productName: quickProdName.trim(),
        packetSizeGrams: grams,
        packetsPerKg: ppk,
        defaultSellingRate: Number(quickProdRate) || 0
      });
      const savedProd = res.data;
      await fetchProducts();
      setItem(savedProd.productName);
      setSelectedProduct(savedProd);
      setShowQuickAddProduct(false);
    } catch (err) {
      setQuickProdError(err.response?.data?.message || 'Error saving product');
    } finally {
      setQuickProdLoading(false);
    }
  };

  // Weight and price calculations strictly in KG
  const packetGrams = selectedProduct ? (Number(selectedProduct.packetSizeGrams) || 200) : 200;
  const ppk = selectedProduct 
    ? (Number(selectedProduct.packetsPerKg) || (packetGrams > 0 ? Number((1000 / packetGrams).toFixed(2)) : 5))
    : (packetGrams > 0 ? Number((1000 / packetGrams).toFixed(2)) : 5);

  const numQty = Number(quantity) || 0;
  const numRate = Number(rate) || 0;
  const totalPrice = Math.round(numQty * numRate * 100) / 100;

  // Driver freight calculation based on KG and rate (₹ or Paise)
  const calculatedFreight = useMemo(() => {
    const wt = numQty;
    const r = Number(driverRatePerKg) || 0;
    if (wt <= 0 || r <= 0) return 0;
    if (driverRateUnit === 'paise') {
      return Math.round((wt * r / 100) * 100) / 100;
    }
    return Math.round((wt * r) * 100) / 100;
  }, [numQty, driverRatePerKg, driverRateUnit]);

  // Sync driver per-KG rate (in Rupees) to transportCost automatically
  useEffect(() => {
    const r = Number(driverRatePerKg) || 0;
    if (r > 0) {
      const perKgCost = driverRateUnit === 'paise' ? (r / 100) : r;
      setTransportCost(perKgCost.toString());
    }
  }, [driverRatePerKg, driverRateUnit]);

  const fmtMoney = (n) => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const handleSave = async (e) => {
    e.preventDefault();
    
    if (!supplier || !item || !quantity || !rate) {
      alert("Please fill in Supplier, Product/Item, Quantity, and Rate!");
      return;
    }

    if (numQty <= 0) {
      alert("Quantity must be greater than 0 KG.");
      return;
    }

    if (numRate <= 0) {
      alert("Rate must be greater than 0.");
      return;
    }

    const mobileRegex = /^\d{10}$/;
    if (partyMobileNumber && !mobileRegex.test(partyMobileNumber)) {
      alert("Party Number (Mobile) must be exactly 10 digits.");
      return;
    }
    if (driverMobileNumber && !mobileRegex.test(driverMobileNumber)) {
      alert("Driver Mobile Number must be exactly 10 digits.");
      return;
    }

    const perKgFreightInRupees = driverRateUnit === 'paise'
      ? (Number(driverRatePerKg) || 0) / 100
      : (Number(driverRatePerKg) || 0);

    const purchaseData = {
      purchaseDate: purchaseDate ? purchaseDate.toISOString() : new Date().toISOString(),
      billNumber: billNumber.trim(),
      supplier: supplier || 'Unknown',
      partyMobileNumber: partyMobileNumber.trim(),
      item: item || 'Unknown',
      quantity: numQty, // Strictly stored in KG
      rate: numRate, // Strictly stored in ₹/KG
      totalPrice: totalPrice,
      costingUnit: costingUnit || 'kg',
      packagingCost: Number(packagingCost) || 0,
      transportCost: transportCost !== '' ? Number(transportCost) : perKgFreightInRupees,
      otherCost: Number(otherCost) || 0,
      createdBy: createdBy,
      status: 'Pending',
      driverId: selectedDriverId || undefined,
      driverName: driverName,
      driverMobileNumber: driverMobileNumber,
      tempoNumber: tempoNumber,
      driverRatePerKg: Number(driverRatePerKg) || 0,
      driverRateUnit: driverRateUnit,
      driverFreightTotal: calculatedFreight,
      driverAdvance: 0,
      fromAddress: fromAddress,
      toAddress: toAddress
    };
    
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/purchases`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token') || ''}`
        },
        body: JSON.stringify(purchaseData),
      });

      if (response.ok) {
        if (onSave) onSave();
        onClose();
      } else {
        const errorData = await response.json();
        alert(`Error: ${errorData.message || 'Failed to save purchase'}`);
      }
    } catch (error) {
      console.error('Error saving purchase:', error);
      alert('Network error while saving purchase');
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        title="Add Purchase"
        subtitle="Record raw material purchase from supplier (Strictly in KG)"
        onClose={onClose}
        size="lg"
        onSubmit={handleSave}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary"><Check size={16} /> Save Purchase</button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Main Purchase Details Card */}
          <div style={{ padding: 18, border: '1px solid var(--color-border)', borderRadius: 10, background: 'var(--color-surface)' }}>
            <div className="form-grid" style={{ marginBottom: 14 }}>
              <div className="form-group">
                <label className="form-label">Purchase Bill Number</label>
                <input
                  type="text"
                  className="form-control"
                  value={billNumber}
                  onChange={(e) => setBillNumber(e.target.value)}
                  placeholder="e.g. BILL-1001 / INV-502"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Purchase Date</label>
                <CustomDatePicker value={purchaseDate} onChange={(date) => setPurchaseDate(date)} placeholder="Today" />
              </div>
            </div>

            <div className="form-grid" style={{ marginBottom: 14 }}>
              <div className="form-group">
                <label className="form-label">Supplier / Party<span className="req">*</span></label>
                <CustomDropdown
                  options={supplierOptions}
                  value={supplier}
                  onChange={handleSupplierSelect}
                  placeholder="Select or type supplier"
                  onAddNew={handleAddSupplier}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Party Number (Mobile)</label>
                <div className="input-affix">
                  <span className="affix">+91</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    autoComplete="off"
                    value={partyMobileNumber}
                    onChange={(e) => setPartyMobileNumber(e.target.value.replace(/\D/g, ''))}
                    placeholder="10 digit number"
                  />
                </div>
              </div>
            </div>

            {/* Product / Item Dropdown */}
            <div className="form-group" style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <label className="form-label" style={{ margin: 0 }}>
                  Product / Raw Material<span className="req">*</span>
                </label>
                <button
                  type="button"
                  className="btn-outline"
                  style={{ height: 26, padding: '0 8px', fontSize: 12, gap: 4 }}
                  onClick={() => handleAddNewItemPrompt('')}
                >
                  <Plus size={13} /> Create New Product
                </button>
              </div>
              <CustomDropdown
                options={itemOptions}
                value={item}
                onChange={handleItemSelect}
                placeholder="Select product or type raw material..."
                onAddNew={handleAddNewItemPrompt}
              />
              {selectedProduct && (
                <div style={{ marginTop: 6, display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', background: '#ecfdf5', borderRadius: 6, border: '1px solid #a7f3d0', fontSize: 12, color: '#047857' }}>
                  <Scale size={13} />
                  <span>Linked Product Master: <strong>{selectedProduct.productName}</strong> (Default: {packetGrams}g &bull; {ppk} Theli / 1 KG)</span>
                </div>
              )}
            </div>

            {/* Quantity, Rate & Total Price */}
            <div className="form-grid-3" style={{ alignItems: 'flex-start' }}>
              <div className="form-group">
                <label className="form-label">Quantity (KG)<span className="req">*</span></label>
                <div className="input-affix">
                  <input 
                    type="number" 
                    value={quantity} 
                    onChange={(e) => setQuantity(e.target.value)} 
                    placeholder="e.g. 500" 
                    min="0" 
                    step="any" 
                  />
                  <span className="affix">KG</span>
                </div>
                <p className="form-hint" style={{ margin: '4px 0 0', fontSize: 11 }}>Raw weight in KG</p>
              </div>

              <div className="form-group">
                <label className="form-label">Rate (₹ / KG)<span className="req">*</span></label>
                <div className="input-affix">
                  <span className="affix">₹</span>
                  <input 
                    type="number" 
                    value={rate} 
                    onChange={(e) => setRate(e.target.value)} 
                    placeholder="e.g. 35.00" 
                    min="0" 
                    step="any" 
                  />
                  <span className="affix">/ KG</span>
                </div>
                <p className="form-hint" style={{ margin: '4px 0 0', fontSize: 11 }}>Price per 1 KG</p>
              </div>

              <div className="form-group">
                <label className="form-label">Total Bill Amount</label>
                <div style={{
                  height: 'var(--control-height)',
                  background: 'var(--color-primary-lighter)',
                  border: '1px solid var(--color-primary-ring)',
                  borderRadius: 'var(--radius-md)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0 14px'
                }}>
                  <span style={{ fontSize: 12, color: 'var(--color-text-secondary)', fontWeight: 600 }}>Total:</span>
                  <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--color-primary)' }}>₹{fmtMoney(totalPrice)}</span>
                </div>
                {numQty > 0 && numRate > 0 && (
                  <p className="form-hint" style={{ margin: '4px 0 0', fontSize: 11, color: 'var(--color-text-muted)' }}>
                    {numQty} KG × ₹{numRate}/KG
                  </p>
                )}
              </div>
            </div>

            <p className="form-hint" style={{ marginTop: 14, marginBottom: 0, fontSize: 12 }}>
              When the goods arrive at the godown, click <strong>Pay &amp; Complete</strong> in the purchases list to record the received weight and make payment.
            </p>
          </div>

          {/* Optional Delivery & Transport Details Accordion */}
          <div style={{ border: '1px solid var(--color-border)', borderRadius: 10, background: 'var(--color-surface)', overflow: 'hidden' }}>
            <button
              type="button"
              onClick={() => setShowMore(v => !v)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 16px',
                background: showMore ? 'var(--color-surface-muted)' : 'transparent',
                border: 'none',
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: 600,
                color: 'var(--color-text)'
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                Additional Details (Transport, Costs &amp; Delivery)
                {(packagingCost || transportCost || otherCost || driverName || tempoNumber) ? (
                  <span className="badge badge-primary" style={{ fontSize: 11 }}>Filled</span>
                ) : (
                  <span style={{ fontSize: 11, fontWeight: 400, color: 'var(--color-text-muted)' }}>(Optional)</span>
                )}
              </span>
              {showMore ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>

            {showMore && (
              <div style={{ padding: 16, borderTop: '1px solid var(--color-border)' }}>
                {/* 1. Driver & Tempo Freight Section */}
                <div style={{ background: '#f8fafc', padding: '14px 16px', borderRadius: 10, border: '1px solid #e2e8f0', marginBottom: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 12, fontWeight: 700, fontSize: 13, color: '#0f172a' }}>
                    <Truck size={16} style={{ color: '#dc2626' }} /> Tempo Driver &amp; Freight (KG Based)
                  </div>

                  <div className="form-grid-3" style={{ marginBottom: 12 }}>
                    <div className="form-group">
                      <label className="form-label">Tempo Driver</label>
                      <CustomDropdown
                        options={driverDropdownOptions}
                        value={driverName}
                        onChange={handleDriverSelect}
                        placeholder="Select or type driver"
                        onAddNew={handleAddDriver}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Driver Mobile</label>
                      <div className="input-affix">
                        <span className="affix">+91</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={10}
                          autoComplete="off"
                          className="form-control"
                          value={driverMobileNumber}
                          onChange={(e) => setDriverMobileNumber(e.target.value.replace(/\D/g, ''))}
                          placeholder="10 digit number"
                        />
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Tempo Number Plate</label>
                      <input
                        type="text"
                        className="form-control"
                        value={tempoNumber}
                        onChange={(e) => setTempoNumber(e.target.value.toUpperCase())}
                        placeholder="e.g. GJ 05 AB 1234"
                      />
                    </div>
                  </div>

                  {/* Rate Per KG with Rupees / Paise Unit Selector */}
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

                  {/* Live Calculation Bar */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#ffffff', padding: '10px 14px', borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 13, flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <span style={{ color: '#64748b' }}>Calculated Total Freight: </span>
                      <strong>{numQty} KG</strong> × <strong>{driverRatePerKg || 0} {driverRateUnit === 'paise' ? 'paise' : '₹'}</strong> = <strong className="text-success" style={{ fontSize: 14 }}>₹{fmtMoney(calculatedFreight)}</strong>
                    </div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>
                      Driver advances are managed in <strong>Drivers &amp; Transport</strong>
                    </div>
                  </div>
                </div>

                {/* 2. Route & Addresses */}
                <div className="form-grid" style={{ marginBottom: 14 }}>
                  <div className="form-group">
                    <label className="form-label">From Address</label>
                    <textarea className="form-control" rows={2} value={fromAddress} onChange={(e) => setFromAddress(e.target.value)} placeholder="Pickup address / mandi" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">To Address</label>
                    <textarea className="form-control" rows={2} value={toAddress} onChange={(e) => setToAddress(e.target.value)} placeholder="Delivery godown address" />
                  </div>
                </div>

                {/* 3. Extra Costs */}
                <div className="form-grid-3">
                  <div className="form-group">
                    <label className="form-label">Transport Cost (₹ / KG)</label>
                    <div className="input-affix">
                      <span className="affix">₹</span>
                      <input
                        type="number"
                        className="form-control"
                        value={transportCost}
                        onChange={(e) => setTransportCost(e.target.value)}
                        placeholder="0"
                        min="0"
                        step="any"
                      />
                      <span className="affix">/ KG</span>
                    </div>
                    <span className="form-hint" style={{ fontSize: 11 }}>Auto-fills from driver freight rate per KG</span>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Packaging Cost (₹ / KG)</label>
                    <div className="input-affix">
                      <span className="affix">₹</span>
                      <input
                        type="number"
                        className="form-control"
                        value={packagingCost}
                        onChange={(e) => setPackagingCost(e.target.value)}
                        placeholder="0"
                        min="0"
                        step="any"
                      />
                      <span className="affix">/ KG</span>
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Other Cost (₹ / KG)</label>
                    <div className="input-affix">
                      <span className="affix">₹</span>
                      <input
                        type="number"
                        className="form-control"
                        value={otherCost}
                        onChange={(e) => setOtherCost(e.target.value)}
                        placeholder="0"
                        min="0"
                        step="any"
                      />
                      <span className="affix">/ KG</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </Modal>

      {/* Quick Add Product Modal */}
      {showQuickAddProduct && (
        <Modal
          isOpen={showQuickAddProduct}
          title="Create New Product"
          subtitle="Add product name and theli size (grams). It will be saved and selected."
          onClose={() => setShowQuickAddProduct(false)}
          size="sm"
          onSubmit={handleSaveQuickProduct}
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={() => setShowQuickAddProduct(false)}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={quickProdLoading}>
                <Check size={15} /> {quickProdLoading ? 'Saving...' : 'Save & Select Product'}
              </button>
            </>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {quickProdError && (
              <div className="alert-banner alert-danger" style={{ padding: '8px 12px', fontSize: 12 }}>
                {quickProdError}
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Product Name<span className="req">*</span></label>
              <input
                type="text"
                className="form-control"
                value={quickProdName}
                onChange={e => setQuickProdName(e.target.value)}
                placeholder="e.g. Murmura, Kolhapuri Mamra..."
                required
                autoFocus
              />
            </div>
            <div className="form-group">
              <label className="form-label">Theli Size<span className="req">*</span></label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                {COMMON_SIZES.map(s => (
                  <button
                    key={s.grams}
                    type="button"
                    className={`chip-btn ${Number(quickProdGrams) === s.grams ? 'active' : ''}`}
                    onClick={() => setQuickProdGrams(s.grams)}
                    style={{ fontSize: 11, padding: '3px 8px' }}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <div className="input-affix">
                <input
                  type="number"
                  className="form-control"
                  value={quickProdGrams}
                  onChange={e => setQuickProdGrams(Number(e.target.value) || 0)}
                  placeholder="200"
                  min="1"
                  required
                />
                <span className="affix">Grams</span>
              </div>
              <p className="form-hint" style={{ margin: '4px 0 0', color: 'var(--color-primary)', fontWeight: 600 }}>
                1 KG = {quickProdGrams > 0 ? (1000 / quickProdGrams).toFixed(2) : '-'} Theli
              </p>
            </div>
            <div className="form-group">
              <label className="form-label">Selling Rate (₹ / Theli - Optional)</label>
              <div className="input-affix">
                <span className="affix">₹</span>
                <input
                  type="number"
                  step="0.01"
                  className="form-control"
                  value={quickProdRate}
                  onChange={e => setQuickProdRate(e.target.value)}
                  placeholder="e.g. 20"
                />
                <span className="affix">/ Theli</span>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
};

export default AddPurchaseModal;
