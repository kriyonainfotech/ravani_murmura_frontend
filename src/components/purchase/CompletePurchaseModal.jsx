import React, { useState, useEffect } from 'react';
import Modal from '../common/Modal';
import LossSplit from '../common/LossSplit';
import { useLossConfig, splitFromSaved, splitError, splitPayload } from '../../utils/lossSplit';
import PurchasePaymentFields, { emptyPurchasePayment, purchasePaymentPayload, purchasePaymentError } from './PurchasePaymentFields';

const CompletePurchaseModal = ({ isOpen, onClose, onComplete, item }) => {
  const [billNumber, setBillNumber] = useState('');
  const [partyMobileNumber, setPartyMobileNumber] = useState('');
  const [receivedQty, setReceivedQty] = useState('');
  const [loss, setLoss] = useState(splitFromSaved(null));
  // Simple mode: one reason for any gap, saved as the difference
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [payment, setPayment] = useState(emptyPurchasePayment());
  const lossConfig = useLossConfig();

  useEffect(() => {
    if (item) {
      setBillNumber(item.billNumber || '');
      setPartyMobileNumber(item.partyMobileNumber || '');
      setReceivedQty(item.receivedQuantity || item.quantity || '');
      setLoss(splitFromSaved(item.receiveLoss));
      setReason(item.receiveLoss?.differenceReason || '');
      setNote(item.receiveLoss?.differenceNote || '');
      setPayment(emptyPurchasePayment());
    }
  }, [item]);

  if (!isOpen || !item) return null;

  const ordered = Number(item.quantity) || 0;
  // Bill is re-priced on what actually arrived
  const billTotal = (Number(receivedQty) || 0) * (Number(item.rate) || 0);
  const alreadyPaid = Number(item.amountPaid) || 0;
  // Older entries that recorded damaged stock keep the full wastage / difference form
  const detailed = Number(item.receiveLoss?.wastageQty) > 0;
  const gap = Math.round((ordered - (Number(receivedQty) || 0)) * 1000) / 1000;
  const stageReasons = lossConfig?.reasons?.PURCHASE_RECEIVE || { wastage: [], difference: [] };
  const reasons = [...new Set([...stageReasons.difference, ...stageReasons.wastage].filter(r => r !== 'Other')), 'Other'];

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!receivedQty || isNaN(receivedQty) || Number(receivedQty) <= 0) {
      alert("Please enter a valid received quantity.");
      return;
    }
    const mobileRegex = /^\d{10}$/;
    if (partyMobileNumber && !mobileRegex.test(partyMobileNumber)) {
      alert("Party Number (Mobile) must be exactly 10 digits.");
      return;
    }
    let lossPayload;
    if (detailed) {
      const err = splitError({ expected: ordered, actual: Number(receivedQty), value: loss, mode: 'received', unit: 'KG' });
      if (err) {
        alert(err);
        return;
      }
      lossPayload = splitPayload({ value: loss });
    } else {
      if (gap !== 0 && !reason) {
        alert(gap > 0 ? `${gap} KG less. Pick a reason.` : `${-gap} KG extra. Pick a reason.`);
        return;
      }
      if (gap !== 0 && reason === 'Other' && !note.trim()) {
        alert('Type the reason');
        return;
      }
      lossPayload = {
        wastageQty: 0, wastageReason: '', wastageNote: '',
        differenceReason: gap !== 0 ? reason : '', differenceNote: gap !== 0 ? note.trim() : ''
      };
    }
    const payErr = purchasePaymentError(payment, Math.max(0, billTotal - alreadyPaid));
    if (payErr) {
      alert(payErr);
      return;
    }
    onComplete(item, Number(receivedQty), lossPayload, purchasePaymentPayload(payment), {
      billNumber: billNumber.trim(),
      partyMobileNumber: partyMobileNumber.trim()
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      title={item.status === 'Completed' ? 'Change Received Quantity' : 'Pay & Complete'}
      subtitle={`${item.item} · ${item.quantity} KG ordered`}
      onClose={onClose}
      size="lg"
      onSubmit={handleSubmit}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-success">
            {item.status === 'Completed' ? 'Save' : 'Complete'}
          </button>
        </>
      }
    >
      <div className="form-grid" style={{ marginBottom: 16 }}>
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
          <label className="form-label">Party Number (Mobile)</label>
          <div className="input-affix">
            <span className="affix">+91</span>
            <input
              type="text"
              maxLength={10}
              inputMode="numeric"
              className="form-control"
              value={partyMobileNumber}
              onChange={(e) => setPartyMobileNumber(e.target.value.replace(/\D/g, ''))}
              placeholder="10 digit number"
            />
          </div>
        </div>
      </div>

      <div className="form-group">
        <label className="form-label">Received Quantity (KG)</label>
        <input
          type="number"
          step="0.01"
          className="form-control"
          value={receivedQty}
          onChange={(e) => setReceivedQty(e.target.value)}
          autoFocus
        />
        {!detailed && <p className="form-hint">{gap === 0 ? 'Full quantity arrived' : 'Change only if a different quantity arrived'}</p>}
      </div>

      {detailed && receivedQty !== '' && (
        <LossSplit
          config={lossConfig}
          stage="PURCHASE_RECEIVE"
          mode="received"
          title="Ordered vs Received"
          expected={ordered}
          actual={Number(receivedQty) || 0}
          unit="KG"
          value={loss}
          onChange={setLoss}
        />
      )}

      {!detailed && receivedQty !== '' && gap !== 0 && (
        <div className="pr-short">
          <p className="pr-short-title"><strong>{Math.abs(gap)} KG</strong> {gap > 0 ? 'less' : 'extra'}. Why?</p>
          <div className="pr-chips">
            {reasons.map(r => (
              <button key={r} type="button" className={`pr-chip ${reason === r ? 'on' : ''}`} onClick={() => setReason(r)}>{r}</button>
            ))}
          </div>
          {reason === 'Other' && (
            <input type="text" className="form-control" value={note} onChange={e => setNote(e.target.value)} placeholder="Type the reason" required />
          )}
        </div>
      )}

      {receivedQty !== '' && (
        <PurchasePaymentFields total={billTotal} paid={alreadyPaid} value={payment} onChange={setPayment} reloadKey={item._id || item.dbId} />
      )}
    </Modal>
  );
};

export default CompletePurchaseModal;
