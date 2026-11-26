import React from 'react';
import { Download, User, CreditCard, Phone, MapPin, Store, Warehouse } from 'lucide-react';
import Modal from '../common/Modal';
import { generateSaleBill } from '../../utils/pdfGenerator';
import './SaleModals.css';

const money = (n) => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtNum = (n) => {
  const v = Number(n) || 0;
  return Number.isInteger(v) ? v.toLocaleString('en-IN') : v.toLocaleString('en-IN', { maximumFractionDigits: 2 });
};

const ViewSaleModal = ({ isOpen, onClose, sale }) => {
  if (!isOpen || !sale) return null;

  const paid = (sale.paymentStatus || 'Paid') === 'Paid';
  // Older bills have no amountPaid: a 'Paid' one was paid in full
  const amountPaid = sale.amountPaid != null ? Number(sale.amountPaid) || 0 : (paid ? Number(sale.finalAmount) || 0 : 0);
  const pending = Math.max(0, (Number(sale.finalAmount) || 0) - amountPaid);
  const fromGodown = sale.sellFrom === 'Packaging Godown';
  const subTotal = Number(sale.subTotal) || (sale.items || []).reduce((a, i) => a + (Number(i.itemAmount) || 0), 0);
  const margin = Number(sale.finalAmount) > 0 ? Math.round(((Number(sale.totalProfit) || 0) / Number(sale.finalAmount)) * 100) : 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={`Bill ${sale.saleId}`}
      subtitle={`${new Date(sale.saleDate).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })} · by ${sale.createdBy || 'Admin'}`}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Close</button>
          <button type="button" className="btn-primary" onClick={() => generateSaleBill(sale)}>
            <Download size={16} /> Download Bill PDF
          </button>
        </>
      }
    >
      {/* Headline numbers */}
      <div className="vs-stats">
        <div className="vs-stat main">
          <p className="detail-label">Bill Amount</p>
          <p className="vs-big">₹{money(sale.finalAmount)}</p>
          <span className={`badge ${paid ? 'badge-success' : 'badge-warning'}`}>{sale.paymentMode || 'Cash'} · {sale.paymentStatus || 'Paid'}</span>
        </div>
        <div className="vs-stat">
          <p className="detail-label">Quantity</p>
          <p className="vs-big">{fmtNum(sale.totalTheli)} <span>theli</span></p>
          <span className="cell-sub">{fmtNum(sale.totalWeightKg)} KG</span>
        </div>
        <div className="vs-stat">
          <p className="detail-label">Profit</p>
          <p className={`vs-big ${sale.totalProfit >= 0 ? 'text-success' : 'text-danger'}`}>₹{money(sale.totalProfit)}</p>
          <span className="cell-sub">{margin}% margin</span>
        </div>
      </div>

      {/* Customer + source */}
      <div className="vs-info">
        <div className="vs-info-box">
          <span className="vs-info-icon"><User size={16} /></span>
          <div>
            <p className="detail-label">Customer</p>
            <p className="detail-value">{sale.customerName || 'Walk-in Customer'}</p>
            {sale.customerMobile && <span className="cell-sub vs-inline"><Phone size={12} /> +91 {sale.customerMobile}</span>}
            {sale.customerAddress && <span className="cell-sub vs-inline"><MapPin size={12} /> {sale.customerAddress}</span>}
          </div>
        </div>
        <div className="vs-info-box">
          <span className="vs-info-icon">{fromGodown ? <Warehouse size={16} /> : <Store size={16} />}</span>
          <div>
            <p className="detail-label">Sold From</p>
            <p className="detail-value">{fromGodown ? 'Packaging Godown' : 'Store Stock'}</p>
            <span className="cell-sub vs-inline"><CreditCard size={12} /> {sale.paymentMode || 'Cash'}</span>
          </div>
        </div>
      </div>

      {/* Items */}
      <h3 className="detail-section-title">Items</h3>
      <div className="table-card">
        <table className="data-table">
          <thead>
            <tr>
              <th>Product</th>
              <th className="text-right">Quantity</th>
              <th className="text-right">Rate</th>
              <th className="text-right">Amount</th>
              <th className="text-right">Profit</th>
            </tr>
          </thead>
          <tbody>
            {(sale.items || []).map((itm, idx) => {
              const unit = itm.soldUnit || itm.rateType || 'theli';
              return (
                <tr key={idx}>
                  <td data-label="Product" className="cell-primary">
                    {itm.productName} <span style={{ fontWeight: 500 }} className="text-muted">{itm.packetSizeGrams}g</span>
                    <span className="cell-sub" style={{ fontWeight: 400 }}>{itm.challanId || itm.stockBatchId || itm.productionBatchId || '-'}{itm.storeName ? ` · ${itm.storeName}` : ''}</span>
                  </td>
                  <td data-label="Quantity" className="text-right">
                    <span className="fw-600">
                      {unit === 'kg'
                        ? `${fmtNum(itm.soldQuantity || itm.weightKg)} KG`
                        : unit === 'gram'
                        ? `${fmtNum(itm.soldQuantity || ((itm.weightKg || 0) * 1000))} g`
                        : `${fmtNum(itm.quantityTheli)} theli`}
                    </span>
                    <span className="cell-sub">
                      {unit === 'theli'
                        ? `${fmtNum(itm.weightKg)} KG`
                        : `${fmtNum(itm.quantityTheli)} theli (${itm.packetSizeGrams}g)`}
                    </span>
                  </td>
                  <td data-label="Rate" className="text-right">₹{money(itm.sellingRate)} <span className="text-muted">/ {itm.rateType === 'kg' ? 'KG' : itm.rateType === 'gram' ? 'g' : 'theli'}</span></td>
                  <td data-label="Amount" className="text-right fw-600">₹{money(itm.itemAmount)}</td>
                  <td data-label="Profit" className={`text-right fw-600 ${itm.itemProfit >= 0 ? 'text-success' : 'text-danger'}`}>₹{money(itm.itemProfit)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Totals */}
      <div className="vs-totals">
        <div className="vs-total-row"><span>Subtotal</span><span>₹{money(subTotal)}</span></div>
        {Number(sale.discount) > 0 && <div className="vs-total-row"><span>Discount</span><span className="text-danger">− ₹{money(sale.discount)}</span></div>}
        <div className="vs-total-row grand"><span>Total</span><span>₹{money(sale.finalAmount)}</span></div>
        {pending > 0.005 && (
          <>
            <div className="vs-total-row"><span>Paid</span><span className="text-success">₹{money(amountPaid)}</span></div>
            <div className="vs-total-row"><span>Pending</span><span className="text-danger fw-600">₹{money(pending)}</span></div>
          </>
        )}
      </div>

      {sale.notes && (
        <div className="alert alert-info" style={{ marginTop: 14, marginBottom: 0 }}><strong>Notes:</strong> {sale.notes}</div>
      )}
    </Modal>
  );
};

export default ViewSaleModal;
