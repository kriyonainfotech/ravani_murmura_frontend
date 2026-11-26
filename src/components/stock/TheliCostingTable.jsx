import React from 'react';
import { useCostingUnit, COSTING_UNITS } from '../../context/CostingUnitContext';
import CostingUnitSelector from '../common/CostingUnitSelector';

const money = (n) => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '');
const fmtNum = (n) => (Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

// Packaging + transport + other + wastage costs
export const extrasOf = (c = {}) => (Number(c.packagingCost) || 0) + (Number(c.transportCost) || 0) + (Number(c.otherCost) || 0) + (Number(c.wastageCost) || 0);

// One row per packed batch: where the cost of a unit comes from and what it earns
const TheliCostingTable = ({
  rows,
  loading,
  emptyText = 'No packed batches yet. Costing appears once a machine run is completed.',
  showSelector = true
}) => {
  const { costingUnit, convertCost, formatCost, getUnitLabel, getUnitName } = useCostingUnit();
  const unitLabel = getUnitLabel();
  const unitName = getUnitName();

  return (
    <div className="table-card">
      {showSelector && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderBottom: '1px solid var(--color-border)' }}>
          <span style={{ fontWeight: 600, fontSize: '13px', color: 'var(--color-text)' }}>
            Showing costs & rates: <strong style={{ color: 'var(--color-primary)' }}>{unitName}</strong>
          </span>
          <CostingUnitSelector size="sm" />
        </div>
      )}
      <table className="data-table">
        <thead>
          <tr>
            <th>Batch / Date</th>
            <th className="text-right">Purchase Rate</th>
            <th className="text-right">Ready Stock ({unitName})</th>
            <th className="text-right">Raw Cost {unitLabel}</th>
            <th className="text-right">Pack + Transport</th>
            <th className="text-right">Total Cost {unitLabel}</th>
            <th className="text-right">Selling Rate {unitLabel}</th>
            <th className="text-right">Profit {unitLabel}</th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr><td colSpan="8" className="cell-empty">Loading...</td></tr>
          ) : rows.length === 0 ? (
            <tr><td colSpan="8" className="cell-empty">{emptyText}</td></tr>
          ) : rows.map(r => {
            const c = r.costing || {};
            const grams = Number(r.packetSizeGrams) || 200;
            const other = Number(c.otherCost) || 0;
            const wastage = Number(c.wastageCost) || 0;

            // Unit conversions
            const rawCostConverted = convertCost(c.rawCost, grams);
            const extrasConverted = convertCost(extrasOf(c), grams);
            const otherConverted = convertCost(other, grams);
            const wastageConverted = convertCost(wastage, grams);
            const totalCostConverted = convertCost(r.costPerPacket, grams);
            const sellingRateConverted = convertCost(r.sellingRate, grams);
            const profitConverted = convertCost(r.profitPerPacket, grams);

            // Stock quantities in chosen unit
            let totalDisplay = `${fmtNum(r.totalPackets)} theli`;
            let availDisplay = `${fmtNum(r.availablePackets)} left`;
            if (costingUnit === COSTING_UNITS.KG) {
              totalDisplay = `${fmtNum((r.totalPackets * grams) / 1000)} KG`;
              availDisplay = `${fmtNum((r.availablePackets * grams) / 1000)} KG left (${fmtNum(r.availablePackets)} theli)`;
            } else if (costingUnit === COSTING_UNITS.GRAM) {
              totalDisplay = `${fmtNum(r.totalPackets * grams)} g`;
              availDisplay = `${fmtNum(r.availablePackets * grams)} g left (${fmtNum(r.availablePackets)} theli)`;
            }

            return (
              <tr key={r._id}>
                <td data-label="Batch / Date" className="cell-primary">
                  {r.stockBatchId || 'N/A'}{r.purchaseDate ? ` (${fmtDate(r.purchaseDate)})` : ''}
                  <span className="cell-sub" style={{ fontWeight: 400 }}>
                    {r.productType} · {grams}g
                    {(r.costingUnit || c.costingUnit) && (
                      <span className="badge badge-neutral" style={{ marginLeft: 6, fontSize: '10px', textTransform: 'capitalize' }}>
                        {r.costingUnit || c.costingUnit}
                      </span>
                    )}
                  </span>
                </td>
                <td data-label="Purchase Rate" className="text-right">
                  {costingUnit === COSTING_UNITS.GRAM ? (
                    <>
                      ₹{formatCost(c.purchaseRate / 1000, 'gram')} / g
                      <span className="cell-sub">₹{fmtNum(c.purchaseRate)} / KG</span>
                    </>
                  ) : (
                    <>
                      ₹{fmtNum(c.purchaseRate)} / KG
                      <span className="cell-sub">{fmtNum(c.packetsPerKg)} theli / KG</span>
                    </>
                  )}
                </td>
                <td data-label="Ready Stock" className="text-right">
                  <span className="fw-600">{totalDisplay}</span>
                  <span className="cell-sub">{availDisplay}</span>
                </td>
                <td data-label={`Raw Cost ${unitLabel}`} className="text-right">₹{formatCost(rawCostConverted)}</td>
                <td data-label="Pack + Transport" className="text-right">
                  ₹{formatCost(extrasConverted)}
                  {(other > 0 || wastage > 0) && (
                    <span className="cell-sub">
                      {other > 0 && `+ other ₹${formatCost(otherConverted)}`}
                      {other > 0 && wastage > 0 && ' · '}
                      {wastage > 0 && `+ wastage ₹${formatCost(wastageConverted)}`}
                    </span>
                  )}
                </td>
                <td data-label={`Total Cost ${unitLabel}`} className="text-right fw-600">₹{formatCost(totalCostConverted)}</td>
                <td data-label={`Selling Rate ${unitLabel}`} className="text-right">
                  {r.sellingRate > 0 ? `₹${formatCost(sellingRateConverted)}` : <span className="text-muted">Not set</span>}
                </td>
                <td data-label={`Profit ${unitLabel}`} className={`text-right fw-600 ${r.sellingRate > 0 ? (profitConverted >= 0 ? 'text-success' : 'text-danger') : 'text-muted'}`}>
                  {r.sellingRate > 0 ? `₹${formatCost(profitConverted)}` : '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default TheliCostingTable;
