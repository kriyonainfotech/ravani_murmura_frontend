import React from 'react';
import { useCostingUnit, COSTING_UNITS } from '../../context/CostingUnitContext';
import './CostingUnitSelector.css';

const CostingUnitSelector = ({
  size = 'md',
  showLabel = true,
  className = '',
  customUnit,
  onChange
}) => {
  const context = useCostingUnit();
  const currentUnit = customUnit !== undefined ? customUnit : context.costingUnit;
  const setUnit = onChange || context.setCostingUnit;

  const options = [
    { value: COSTING_UNITS.THELI, label: 'Theli', sub: '₹/theli' },
    { value: COSTING_UNITS.KG, label: 'Per KG', sub: '₹/kg' },
    { value: COSTING_UNITS.GRAM, label: 'Per Gram', sub: '₹/g' }
  ];

  return (
    <div className={`costing-unit-selector size-${size} ${className}`} title="Select Costing / Rate Unit">
      {showLabel && <span className="costing-unit-label">Costing:</span>}
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className={`costing-unit-btn ${currentUnit === opt.value ? 'active' : ''}`}
          onClick={() => setUnit(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
};

export default CostingUnitSelector;
