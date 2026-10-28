import React, { useState, useEffect } from 'react';
import CustomDatePicker from '../common/CustomDatePicker';
import CustomDropdown from '../common/CustomDropdown';
import Modal from '../common/Modal';
import { Check } from 'lucide-react';
import LossSplit from '../common/LossSplit';
import { useLossConfig, splitFromSaved, splitError, splitPayload, emptySplit } from '../../utils/lossSplit';

const initialSupplierOptions = [
  { label: 'ABC Suppliers', value: 'ABC Suppliers' },
  { label: 'XYZ Traders', value: 'XYZ Traders' },
  { label: 'Global Foods', value: 'Global Foods' },
];

const initialItemOptions = [
  { label: 'Raw Murmura', value: 'Raw Murmura' },
  { label: 'Rice', value: 'Rice' },
  { label: 'Salt', value: 'Salt' },
];

const EditPurchaseModal = ({ isOpen, onClose, onSave, purchasesData = [], editItem }) => {
  const [supplierOptions, setSupplierOptions] = useState(initialSupplierOptions);
  const [itemOptions, setItemOptions] = useState(initialItemOptions);

  // Section 1: Purchase Details
  const [supplier, setSupplier] = useState('');
  const [partyMobileNumber, setPartyMobileNumber] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(null);
  const [item, setItem] = useState('');
  const [quantity, setQuantity] = useState('');
  const [rate, setRate] = useState('');
  const [packagingCost, setPackagingCost] = useState('');
  const [transportCost, setTransportCost] = useState('');
  const [otherCost, setOtherCost] = useState('');
  
  // Section 2: Delivery Details
  
  const [driverOptions, setDriverOptions] = useState([]);

  useEffect(() => {
    if (purchasesData && purchasesData.length > 0) {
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
  
  // Section 3: Created By (Read-only) & Status
  const [createdBy, setCreatedBy] = useState('Super Admin');
  const [status, setStatus] = useState('Pending');
  const [receivedQuantity, setReceivedQuantity] = useState('');
  const [loss, setLoss] = useState(emptySplit());
  const lossConfig = useLossConfig();
  
  useEffect(() => {
    if (editItem) {
      setSupplier(editItem.supplier || '');
      setPartyMobileNumber(editItem.partyMobileNumber || '');
      setPurchaseDate(editItem.purchaseDate ? new Date(editItem.purchaseDate) : new Date());
      setItem(editItem.item || '');
      setQuantity(editItem.quantity || '');
      setReceivedQuantity(editItem.receivedQuantity !== undefined ? editItem.receivedQuantity : editItem.quantity || '');
      // Old purchases only have one free-text reason: keep it as the difference note
      setLoss(editItem.receiveLoss ? splitFromSaved(editItem.receiveLoss)
        : { ...emptySplit(), differenceReason: editItem.wasteReason ? 'Other' : '', differenceNote: editItem.wasteReason || '' });
      setRate(editItem.rate || '');
      setPackagingCost(editItem.packagingCost || '');
      setTransportCost(editItem.transportCost || '');
      setOtherCost(editItem.otherCost || '');
      
      setDriverName(editItem.driverName || '');
      setDriverMobileNumber(editItem.driverMobileNumber || '');
      setTempoNumber(editItem.tempoNumber || '');
      setFromAddress(editItem.fromAddress || '');
      setToAddress(editItem.toAddress || '');
      
      setCreatedBy(editItem.createdBy || 'Super Admin');
      setStatus(editItem.status || 'Pending');
    }
  }, [editItem]);


  const [showSuccessPopup, setShowSuccessPopup] = useState(false);

  useEffect(() => {
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if (user && user.name) {
      setCreatedBy(user.name);
    }
  }, []);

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

    const updatedPurchase = {
      ...editItem,
      purchaseDate: purchaseDate ? purchaseDate.toISOString() : new Date().toISOString(),
      supplier: supplier || 'Unknown',
      partyMobileNumber: partyMobileNumber,
      item: item || 'Unknown',
      quantity: Number(quantity) || 0,
      rate: Number(rate) || 0,
      totalPrice: totalPrice,
      packagingCost: Number(packagingCost) || 0,
      transportCost: Number(transportCost) || 0,
      otherCost: Number(otherCost) || 0,
      createdBy: createdBy,
      status: status,
      driverName: driverName,
      driverMobileNumber: driverMobileNumber,
      tempoNumber: tempoNumber,
      fromAddress: fromAddress,
      toAddress: toAddress
    };
    
    if (status === 'Completed') {
      updatedPurchase.receivedQuantity = Number(receivedQuantity) || Number(quantity) || 0;
      const err = splitError({ expected: Number(quantity) || 0, actual: updatedPurchase.receivedQuantity, value: loss, mode: 'received', unit: 'KG' });
      if (err) {
        alert(err);
        return;
      }
      updatedPurchase.loss = splitPayload({ value: loss });
    }

    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/purchases/${editItem.dbId || editItem._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedPurchase)
      });
      if (response.ok) {
        const data = await response.json();
        onSave(data);
        setShowSuccessPopup(true);
      } else {
        const errData = await response.json().catch(() => ({}));
        alert(errData.message || "Failed to update purchase.");
      }
    } catch (error) {
      console.error(error);
      alert("Error updating purchase.");
    }
  };

  const handleSuccessClose = () => {
    setShowSuccessPopup(false);
    onClose();
  };

  const totalPrice = (Number(status === "Completed" ? receivedQuantity : quantity) || 0) * (Number(rate) || 0);

  const extraCost = (Number(packagingCost) || 0) + (Number(transportCost) || 0) + (Number(otherCost) || 0);

  const statusOptions = [
    { label: 'Completed', value: 'Completed' },
    { label: 'Pending', value: 'Pending' },
  ];

  return (
    <>
      <Modal
        isOpen={isOpen}
        title="Edit Purchase"
        onClose={onClose}
        size="lg"
        onSubmit={handleSave}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary">Save Purchase</button>
          </>
        }
      >
        {/* SECTION 1: Purchase Details */}
        <div className="purchase-form-section">
          <h3 className="detail-section-title">1. Purchase Details</h3>
          <div className="form-grid-3">
            <div className="form-group">
              <label className="form-label">Supplier / Party</label>
              <CustomDropdown
                options={supplierOptions}
                value={supplier}
                onChange={(opt) => setSupplier(opt.value)}
                placeholder="Select Supplier"
                onAddNew={handleAddSupplier}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Party Mobile Number</label>
              <input type="text" maxLength={10} className="form-control" value={partyMobileNumber} onChange={(e) => setPartyMobileNumber(e.target.value.replace(/\D/g, ''))} placeholder="Mobile number" />
            </div>
            <div className="form-group">
              <label className="form-label">Purchase Date</label>
              <CustomDatePicker value={purchaseDate} onChange={(date) => setPurchaseDate(date)} />
            </div>
            <div className="form-group">
              <label className="form-label">Item</label>
              <CustomDropdown
                options={itemOptions}
                value={item}
                onChange={(opt) => setItem(opt.value)}
                placeholder="Select Item"
                onAddNew={handleAddItem}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Quantity (KG)</label>
              <input type="number" className="form-control" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="Enter quantity" min="0" />
            </div>
            {status === 'Completed' && (
              <div className="form-group">
                <label className="form-label">Received Qty (KG)</label>
                <input type="number" className="form-control" value={receivedQuantity} onChange={(e) => setReceivedQuantity(e.target.value)} placeholder="Enter received qty" min="0" />
              </div>
            )}
            {status === 'Completed' && receivedQuantity !== '' && (
              <div style={{ gridColumn: '1 / -1' }}>
                <LossSplit
                  config={lossConfig}
                  stage="PURCHASE_RECEIVE"
                  mode="received"
                  title="Ordered vs Received"
                  expected={Number(quantity) || 0}
                  actual={Number(receivedQuantity) || 0}
                  unit="KG"
                  value={loss}
                  onChange={setLoss}
                />
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Rate per KG (₹)</label>
              <input type="number" className="form-control" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="Enter rate" min="0" />
            </div>
            <div className="form-group">
              <label className="form-label">Total Price (₹)</label>
              <input type="text" className="form-control purchase-total-input" value={`₹${totalPrice.toFixed(2)}`} readOnly />
            </div>
          </div>
        </div>

        {/* SECTION 2: Costing Details */}
        <div className="purchase-form-section">
          <h3 className="detail-section-title">2. Costing Details</h3>
          <div className="form-grid-3">
            <div className="form-group">
              <label className="form-label">Packaging Cost (₹ / Theli)</label>
              <input type="number" className="form-control" value={packagingCost} onChange={(e) => setPackagingCost(e.target.value)} placeholder="Enter packaging cost" min="0" step="any" />
            </div>
            <div className="form-group">
              <label className="form-label">Transport Cost (₹ / Theli)</label>
              <input type="number" className="form-control" value={transportCost} onChange={(e) => setTransportCost(e.target.value)} placeholder="Enter transport cost" min="0" step="any" />
            </div>
            <div className="form-group">
              <label className="form-label">Other Cost (₹ / Theli)</label>
              <input type="number" className="form-control" value={otherCost} onChange={(e) => setOtherCost(e.target.value)} placeholder="Optional" min="0" step="any" />
            </div>
            <div className="form-group">
              <label className="form-label">Total Extra Cost (₹ / Theli)</label>
              <input type="text" className="form-control purchase-total-input" value={`₹${extraCost.toFixed(2)}`} readOnly />
            </div>
          </div>
        </div>

        {/* SECTION 3: Delivery Details */}
        <div className="purchase-form-section">
          <h3 className="detail-section-title">3. Delivery Details</h3>
          <div className="form-grid-3">
            <div className="form-group">
              <label className="form-label">Tempo Driver Name</label>
              <CustomDropdown
                options={driverOptions}
                value={driverName}
                onChange={handleDriverSelect}
                placeholder="Driver's name"
                onAddNew={handleAddDriver}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Driver Mobile Number</label>
              <input type="text" maxLength={10} className="form-control" value={driverMobileNumber} onChange={(e) => setDriverMobileNumber(e.target.value.replace(/\D/g, ''))} placeholder="Mobile number" />
            </div>
            <div className="form-group">
              <label className="form-label">Tempo Number Plate</label>
              <input type="text" className="form-control" value={tempoNumber} onChange={(e) => setTempoNumber(e.target.value)} placeholder="e.g. MH 12 AB 1234" />
            </div>
          </div>
          <div className="form-grid" style={{ marginTop: 16 }}>
            <div className="form-group">
              <label className="form-label">From Address</label>
              <textarea className="form-control" value={fromAddress} onChange={(e) => setFromAddress(e.target.value)} placeholder="Pickup address" />
            </div>
            <div className="form-group">
              <label className="form-label">To Address</label>
              <textarea className="form-control" value={toAddress} onChange={(e) => setToAddress(e.target.value)} placeholder="Delivery address" />
            </div>
          </div>
        </div>

        {/* SECTION 4: Created By & Status */}
        <div className="purchase-form-section">
          <h3 className="detail-section-title">4. Other Details</h3>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Admin Name</label>
              <input type="text" className="form-control" value={createdBy} readOnly />
            </div>
            <div className="form-group">
              <label className="form-label">Status</label>
              <CustomDropdown
                options={statusOptions}
                value={status}
                onChange={(opt) => { if (opt.value) setStatus(opt.value); }}
                placeholder="Select Status"
              />
            </div>
          </div>
        </div>
      </Modal>

      {/* Success Popup */}
      <Modal
        isOpen={showSuccessPopup}
        title="Purchase Updated"
        onClose={handleSuccessClose}
        size="sm"
        footer={<button type="button" className="btn-primary" onClick={handleSuccessClose}>Continue</button>}
      >
        <div className="purchase-success">
          <div className="purchase-success-icon"><Check size={28} /></div>
          <p className="purchase-success-text">The purchase record has been successfully updated.</p>
        </div>
      </Modal>
    </>
  );
};

export default EditPurchaseModal;
