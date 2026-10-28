import React, { useState, useEffect } from 'react';
import CustomDatePicker from '../common/CustomDatePicker';
import CustomDropdown from '../common/CustomDropdown';
import Modal from '../common/Modal';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';

const KG_PER_MAN = 20;

const initialSupplierOptions = [
  { label: 'ABC Suppliers', value: 'ABC Suppliers' },
  { label: 'XYZ Traders', value: 'XYZ Traders' },
  { label: 'Global Foods', value: 'Global Foods' },
];

const initialItemOptions = [
  { label: 'Raw Murmura', value: 'Raw Murmura' },
  { label: 'Rice', value: 'Rice' },
  { label: 'Loose Murmura', value: 'Loose Murmura' },

];

const AddPurchaseModal = ({ isOpen, onClose, onSave, purchasesData = [] }) => {
  const [supplierOptions, setSupplierOptions] = useState(initialSupplierOptions);
  const [itemOptions, setItemOptions] = useState(initialItemOptions);

  // Section 1: Purchase Details
  const [supplier, setSupplier] = useState('');
  const [partyMobileNumber, setPartyMobileNumber] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(null);
  const [item, setItem] = useState('');
  const [quantity, setQuantity] = useState('');
  const [rate, setRate] = useState('');
  // Quantity and rate can be typed in man; saved in kg (1 man = 20 kg)
  const [unit, setUnit] = useState('KG');
  const [packagingCost, setPackagingCost] = useState('');
  const [transportCost, setTransportCost] = useState('');
  const [otherCost, setOtherCost] = useState('');
  
  // Section 2: Delivery Details
  
  const [driverOptions, setDriverOptions] = useState([]);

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

  const handleDriverSelect = (opt) => {
    setDriverName(opt.value);
    // Picking a driver brings his own mobile and tempo
    if (opt.mobile) setDriverMobileNumber(opt.mobile);
    if (opt.tempo) setTempoNumber(opt.tempo);
  };

  const handleAddDriver = (newDriver) => {
    setDriverName(newDriver);
    setDriverMobileNumber('');
    setTempoNumber('');
  };

  const [driverName, setDriverName] = useState('');
  const [driverMobileNumber, setDriverMobileNumber] = useState('');
  const [tempoNumber, setTempoNumber] = useState('');
  const [fromAddress, setFromAddress] = useState('');
  const [toAddress, setToAddress] = useState('');
  
  // Section 3: Created By (Read-only)
  const [createdBy, setCreatedBy] = useState('Super Admin');
  const [showMore, setShowMore] = useState(false);

  useEffect(() => {
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if (user && user.name) {
      setCreatedBy(user.name);
    }
  }, []);

  // Start blank every time it opens: Cancel / X must not leave the half-filled form behind
  useEffect(() => {
    if (!isOpen) return;
    setSupplier(''); setPartyMobileNumber(''); setPurchaseDate(null);
    setItem(''); setQuantity(''); setRate(''); setUnit('KG');
    setPackagingCost(''); setTransportCost(''); setOtherCost('');
    setDriverName(''); setDriverMobileNumber(''); setTempoNumber('');
    setFromAddress(''); setToAddress('');
    setShowMore(false);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleAddSupplier = (newSupplierName) => {
    if (newSupplierName && newSupplierName.trim() !== '') {
      const formattedName = newSupplierName.trim();
      const newOption = { label: formattedName, value: formattedName };
      
      // Check if it already exists
      if (!supplierOptions.find(opt => opt.value.toLowerCase() === formattedName.toLowerCase())) {
        setSupplierOptions([...supplierOptions, newOption]);
      }
      setSupplier(formattedName);
    }
  };

  const handleAddItem = (newItemName) => {
    if (newItemName && newItemName.trim() !== '') {
      const formattedName = newItemName.trim();
      const newOption = { label: formattedName, value: formattedName };
      
      if (!itemOptions.find(opt => opt.value.toLowerCase() === formattedName.toLowerCase())) {
        setItemOptions([...itemOptions, newOption]);
      }
      setItem(formattedName);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    
    // Validation
    if (!supplier || !item || !quantity || !rate) {
      alert("Please fill in Supplier, Item, Quantity, and Rate!");
      return;
    }

    const mobileRegex = /^\d{10}$/;
    if (partyMobileNumber && !mobileRegex.test(partyMobileNumber)) {
      alert("Party Mobile Number must be exactly 10 digits.");
      return;
    }
    if (driverMobileNumber && !mobileRegex.test(driverMobileNumber)) {
      alert("Driver Mobile Number must be exactly 10 digits.");
      return;
    }

    // Saved as the order; received quantity and payment are entered once with "Pay & Complete" in the list
    const purchaseData = {
      purchaseDate: purchaseDate ? purchaseDate.toISOString() : new Date().toISOString(),
      supplier: supplier || 'Unknown',
      partyMobileNumber: partyMobileNumber,
      item: item || 'Unknown',
      quantity: qtyKg,
      rate: ratePerKg,
      totalPrice: totalPrice,
      packagingCost: Number(packagingCost) || 0,
      transportCost: Number(transportCost) || 0,
      otherCost: Number(otherCost) || 0,
      createdBy: createdBy,
      status: 'Pending',
      driverName: driverName,
      driverMobileNumber: driverMobileNumber,
      tempoNumber: tempoNumber,
      fromAddress: fromAddress,
      toAddress: toAddress
    };
    
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/purchases`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(purchaseData),
      });

      if (response.ok) {
        const savedData = await response.json();
        // Format for UI
        const formattedNewPurchase = {
          ...savedData,
          id: savedData.purchaseId || savedData._id,
          date: new Date(savedData.purchaseDate).toISOString().split('T')[0],
          total: savedData.totalPrice,
          dbId: savedData._id
        };
        onSave(formattedNewPurchase);
        resetForm();
        onClose();
      } else {
        const err = await response.json().catch(() => ({}));
        alert(err.message || "Failed to save purchase to database.");
      }
    } catch (error) {
      console.error('Error saving purchase:', error);
      alert("Error saving purchase to database.");
    }
  };

  const resetForm = () => {
    setSupplier(''); setPartyMobileNumber(''); setPurchaseDate(null);
    setItem(''); setQuantity(''); setRate(''); setUnit('KG');
    setPackagingCost(''); setTransportCost(''); setOtherCost('');
    setDriverName(''); setDriverMobileNumber(''); setTempoNumber('');
    setFromAddress(''); setToAddress('');
    setShowMore(false);
  };

  // Nothing is copied from the last purchase: a pre-filled value looks like someone already entered it
  const handleSupplierSelect = (opt) => {
    setSupplier(opt.value);
  };

  const handleItemSelect = (opt) => {
    setItem(opt.value);
  };

  const totalPrice = (Number(quantity) || 0) * (Number(rate) || 0);
  const perUnit = unit === 'MAN' ? KG_PER_MAN : 1;
  const qtyKg = Math.round((Number(quantity) || 0) * perUnit * 1000) / 1000;
  const ratePerKg = Math.round(((Number(rate) || 0) / perUnit) * 10000) / 10000;
  const extraCost = (Number(packagingCost) || 0) + (Number(transportCost) || 0) + (Number(otherCost) || 0);

  const step1Done = !!(supplier && item && Number(quantity) > 0 && Number(rate) > 0);
  const step2Done = extraCost > 0;
  const step3Done = !!(driverName || tempoNumber);
  const fmtMoney = (n) => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <>
      <Modal
        isOpen={isOpen}
        title="Add Purchase"
        subtitle="Fill 4 things and save"
        onClose={onClose}
        size="xl"
        onSubmit={handleSave}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary"><Check size={16} /> Save Purchase</button>
          </>
        }
      >
        <div className="pf-layout">
          <div className="pf-steps">
            {/* Only the four things that change every time */}
            <section className="pf-step">
              <div className="pf-step-head">
                <span className={`pf-step-num ${step1Done ? 'done' : ''}`}>{step1Done ? <Check size={15} /> : 1}</span>
                <div>
                  <h3 className="pf-step-title">Purchase</h3>
                  <p className="pf-step-hint">Who, what, how much, what rate</p>
                </div>
              </div>
              <div className="pf-step-body">
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Supplier<span className="req">*</span></label>
                    <CustomDropdown
                      options={supplierOptions}
                      value={supplier}
                      onChange={handleSupplierSelect}
                      placeholder="Select or type supplier"
                      onAddNew={handleAddSupplier}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Item<span className="req">*</span></label>
                    <CustomDropdown
                      options={itemOptions}
                      value={item}
                      onChange={handleItemSelect}
                      placeholder="Select or type item"
                      onAddNew={handleAddItem}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">
                      Quantity<span className="req">*</span>
                      <span className="unit-toggle">
                        {['KG', 'MAN'].map(u => (
                          <button key={u} type="button" className={unit === u ? 'active' : ''} onClick={() => setUnit(u)}>{u === 'KG' ? 'KG' : 'Man'}</button>
                        ))}
                      </span>
                    </label>
                    <div className="input-affix">
                      <input type="number" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="0" min="0" step="any" />
                      <span className="affix">{unit === 'MAN' ? 'Man' : 'KG'}</span>
                    </div>
                    {unit === 'MAN' && quantity ? <p className="form-hint" style={{ margin: '4px 0 0' }}>= {qtyKg} KG (1 man = {KG_PER_MAN} kg)</p> : null}
                  </div>
                  <div className="form-group">
                    <label className="form-label">Rate<span className="req">*</span></label>
                    <div className="input-affix">
                      <span className="affix">₹</span>
                      <input type="number" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="0" min="0" step="any" />
                      <span className="affix">/ {unit === 'MAN' ? 'Man' : 'KG'}</span>
                    </div>
                    {unit === 'MAN' && rate ? <p className="form-hint" style={{ margin: '4px 0 0' }}>= ₹{ratePerKg} / KG</p> : null}
                  </div>
                </div>
                <p className="form-hint" style={{ marginTop: 12, marginBottom: 0 }}>
                  When the goods arrive, press <strong>Pay &amp; Complete</strong> in the list to add the received quantity and payment.
                </p>
              </div>
            </section>

            <button type="button" className="ap-more" onClick={() => setShowMore(v => !v)}>
              {showMore ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              {showMore ? 'Hide details' : 'More details (date, mobile, cost, tempo)'}
            </button>

            {showMore && (
              <>
                <section className="pf-step">
                  <div className="pf-step-head">
                    <span className="pf-step-num">2</span>
                    <div>
                      <h3 className="pf-step-title">Date & Mobile</h3>
                      <p className="pf-step-hint">Date is today if left empty</p>
                    </div>
                  </div>
                  <div className="pf-step-body">
                    <div className="form-grid">
                      <div className="form-group">
                        <label className="form-label">Purchase Date</label>
                        <CustomDatePicker value={purchaseDate} onChange={(date) => setPurchaseDate(date)} placeholder="Today" />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Party Mobile Number</label>
                        <div className="input-affix">
                          <span className="affix">+91</span>
                          <input type="text" inputMode="numeric" maxLength={10} autoComplete="off" value={partyMobileNumber} onChange={(e) => setPartyMobileNumber(e.target.value.replace(/\D/g, ''))} placeholder="10 digit number" />
                        </div>
                      </div>
                    </div>
                  </div>
                </section>

                <section className="pf-step">
                  <div className="pf-step-head">
                    <span className={`pf-step-num ${step2Done ? 'done' : ''}`}>{step2Done ? <Check size={15} /> : 3}</span>
                    <div>
                      <h3 className="pf-step-title">Cost per Theli</h3>
                      <p className="pf-step-hint">Leave empty if none</p>
                    </div>
                  </div>
                  <div className="pf-step-body">
                    <div className="form-grid-3">
                      <div className="form-group">
                        <label className="form-label">Packaging Cost</label>
                        <div className="input-affix">
                          <span className="affix">₹</span>
                          <input type="number" value={packagingCost} onChange={(e) => setPackagingCost(e.target.value)} placeholder="0" min="0" step="any" />
                          <span className="affix">/ Theli</span>
                        </div>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Transport Cost</label>
                        <div className="input-affix">
                          <span className="affix">₹</span>
                          <input type="number" value={transportCost} onChange={(e) => setTransportCost(e.target.value)} placeholder="0" min="0" step="any" />
                          <span className="affix">/ Theli</span>
                        </div>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Other Cost</label>
                        <div className="input-affix">
                          <span className="affix">₹</span>
                          <input type="number" value={otherCost} onChange={(e) => setOtherCost(e.target.value)} placeholder="Optional" min="0" step="any" />
                          <span className="affix">/ Theli</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>

                <section className="pf-step">
                  <div className="pf-step-head">
                    <span className={`pf-step-num ${step3Done ? 'done' : ''}`}>{step3Done ? <Check size={15} /> : 4}</span>
                    <div>
                      <h3 className="pf-step-title">Tempo</h3>
                      <p className="pf-step-hint">Leave empty if not known</p>
                    </div>
                  </div>
                  <div className="pf-step-body">
                    <div className="form-grid-3">
                      <div className="form-group">
                        <label className="form-label">Tempo Driver Name</label>
                        <CustomDropdown
                          options={driverOptions}
                          value={driverName}
                          onChange={handleDriverSelect}
                          placeholder="Select or type driver"
                          onAddNew={handleAddDriver}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Driver Mobile Number</label>
                        <div className="input-affix">
                          <span className="affix">+91</span>
                          <input type="text" inputMode="numeric" maxLength={10} autoComplete="off" value={driverMobileNumber} onChange={(e) => setDriverMobileNumber(e.target.value.replace(/\D/g, ''))} placeholder="10 digit number" />
                        </div>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Tempo Number Plate</label>
                        <input type="text" className="form-control" value={tempoNumber} onChange={(e) => setTempoNumber(e.target.value.toUpperCase())} placeholder="MH 12 AB 1234" />
                      </div>
                    </div>
                    <div className="form-grid" style={{ marginTop: 16 }}>
                      <div className="form-group">
                        <label className="form-label">From Address</label>
                        <textarea className="form-control" rows={2} value={fromAddress} onChange={(e) => setFromAddress(e.target.value)} placeholder="Pickup address" />
                      </div>
                      <div className="form-group">
                        <label className="form-label">To Address</label>
                        <textarea className="form-control" rows={2} value={toAddress} onChange={(e) => setToAddress(e.target.value)} placeholder="Delivery address" />
                      </div>
                    </div>
                  </div>
                </section>
              </>
            )}
          </div>

          {/* Live order summary */}
          <aside className="pf-summary">
            <p className="pf-summary-title">Order Summary</p>
            <div className="pf-summary-row"><span>Supplier</span><span className={supplier ? '' : 'empty'}>{supplier || 'Not selected'}</span></div>
            <div className="pf-summary-row"><span>Item</span><span className={item ? '' : 'empty'}>{item || 'Not selected'}</span></div>
            <div className="pf-summary-row"><span>Ordered</span><span className={quantity ? '' : 'empty'}>{quantity ? `${qtyKg} KG${unit === 'MAN' ? ` (${quantity} man)` : ''}` : '—'}</span></div>
            <div className="pf-summary-row"><span>Rate</span><span className={rate ? '' : 'empty'}>{rate ? `₹${ratePerKg} / KG` : '—'}</span></div>
            <div className="pf-summary-row"><span>Pack + Transport</span><span className={extraCost ? '' : 'empty'}>{extraCost ? `₹${fmtMoney(extraCost)} / theli` : '—'}</span></div>
            <div className="pf-summary-row"><span>Created by</span><span>{createdBy}</span></div>

            <div className="pf-total">
              <p className="pf-total-label">Order Amount</p>
              <p className="pf-total-value">₹{fmtMoney(totalPrice)}</p>
              {quantity && rate ? <p className="pf-total-calc">{quantity} {unit === 'MAN' ? 'man' : 'KG'} × ₹{rate}</p> : null}
            </div>
          </aside>
        </div>
      </Modal>
    </>
  );
};

export default AddPurchaseModal;
