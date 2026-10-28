import React from 'react';

const money = (n) => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '');
const fmtNum = (n) => (Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

// Packaging + transport, with other / wastage shown separately when present
export const extrasOf = (c = {}) => (Number(c.packagingCost) || 0) + (Number(c.transportCost) || 0);

// One row per packed batch: where the cost of a theli comes from and what it earns
const TheliCostingTable = ({ rows, loading, emptyText = 'No packed theli yet. Costing appears once a machine run is completed.' }) => (
  <div className="table-card">
    <table className="data-table">
      <thead>
        <tr>
          <th>Batch / Date</th>
          <th className="text-right">Purchase Rate</th>
          <th className="text-right">Ready Theli</th>
          <th className="text-right">Raw Cost / Theli</th>
          <th className="text-right">Pack + Transport</th>
          <th className="text-right">Total Cost / Theli</th>
          <th className="text-right">Selling Rate</th>
          <th className="text-right">Profit / Theli</th>
        </tr>
      </thead>
      <tbody>
        {loading ? (
          <tr><td colSpan="8" className="cell-empty">Loading...</td></tr>
        ) : rows.length === 0 ? (
          <tr><td colSpan="8" className="cell-empty">{emptyText}</td></tr>
        ) : rows.map(r => {
          const c = r.costing || {};
          const other = Number(c.otherCost) || 0;
          const wastage = Number(c.wastageCost) || 0;
          const profit = Number(r.profitPerPacket) || 0;
          return (
            <tr key={r._id}>
              <td data-label="Batch / Date" className="cell-primary">
                {r.stockBatchId || 'N/A'}{r.purchaseDate ? ` (${fmtDate(r.purchaseDate)})` : ''}
                <span className="cell-sub" style={{ fontWeight: 400 }}>{r.productType} · {r.packetSizeGrams}g</span>
              </td>
              <td data-label="Purchase Rate" className="text-right">
                ₹{fmtNum(c.purchaseRate)} / KG
                <span className="cell-sub">{fmtNum(c.packetsPerKg)} theli / KG</span>
              </td>
              <td data-label="Ready Theli" className="text-right">
                <span className="fw-600">{fmtNum(r.totalPackets)}</span>
                <span className="cell-sub">{fmtNum(r.availablePackets)} left</span>
              </td>
              <td data-label="Raw Cost / Theli" className="text-right">₹{money(c.rawCost)}</td>
              <td data-label="Pack + Transport" className="text-right">
                ₹{money(extrasOf(c))}
                {(other > 0 || wastage > 0) && (
                  <span className="cell-sub">
                    {other > 0 && `+ other ₹${money(other)}`}
                    {other > 0 && wastage > 0 && ' · '}
                    {wastage > 0 && `+ wastage ₹${money(wastage)}`}
                  </span>
                )}
              </td>
              <td data-label="Total Cost / Theli" className="text-right fw-600">₹{money(r.costPerPacket)}</td>
              <td data-label="Selling Rate" className="text-right">{r.sellingRate > 0 ? `₹${money(r.sellingRate)}` : <span className="text-muted">Not set</span>}</td>
              <td data-label="Profit / Theli" className={`text-right fw-600 ${r.sellingRate > 0 ? (profit >= 0 ? 'text-success' : 'text-danger') : 'text-muted'}`}>
                {r.sellingRate > 0 ? `₹${money(profit)}` : '—'}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

export default TheliCostingTable;
