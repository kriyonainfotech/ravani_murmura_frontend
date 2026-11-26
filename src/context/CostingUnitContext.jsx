import React, { createContext, useContext, useState, useEffect } from 'react';

const CostingUnitContext = createContext();

export const COSTING_UNITS = {
  THELI: 'theli',
  KG: 'kg',
  GRAM: 'gram'
};

export const CostingUnitProvider = ({ children }) => {
  const [costingUnit, setCostingUnitState] = useState(() => {
    return localStorage.getItem('costingUnit') || COSTING_UNITS.THELI;
  });

  const setCostingUnit = (unit) => {
    if (Object.values(COSTING_UNITS).includes(unit)) {
      setCostingUnitState(unit);
      localStorage.setItem('costingUnit', unit);
      window.dispatchEvent(new CustomEvent('costingUnitChanged', { detail: unit }));
    }
  };

  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === 'costingUnit' && e.newValue) {
        setCostingUnitState(e.newValue);
      }
    };
    const handleCustom = (e) => {
      if (e.detail) {
        setCostingUnitState(e.detail);
      }
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('costingUnitChanged', handleCustom);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('costingUnitChanged', handleCustom);
    };
  }, []);

  /**
   * Convert a rate or cost that is given per theli (packet)
   * into the target unit ('theli', 'kg', or 'gram').
   */
  const convertCost = (costPerTheli, packetSizeGrams, targetUnit = costingUnit) => {
    const cost = Number(costPerTheli) || 0;
    const grams = Number(packetSizeGrams) || 200;

    if (targetUnit === COSTING_UNITS.KG) {
      const packetsPerKg = grams > 0 ? (1000 / grams) : 1;
      return cost * packetsPerKg;
    }
    if (targetUnit === COSTING_UNITS.GRAM) {
      return grams > 0 ? (cost / grams) : (cost / 1000);
    }
    // Default to THELI
    return cost;
  };

  /**
   * Convert a rate given in any source unit to costPerTheli
   */
  const toCostPerTheli = (rate, packetSizeGrams, sourceUnit = costingUnit) => {
    const r = Number(rate) || 0;
    const grams = Number(packetSizeGrams) || 200;

    if (sourceUnit === COSTING_UNITS.KG) {
      const packetsPerKg = grams > 0 ? (1000 / grams) : 1;
      return packetsPerKg > 0 ? r / packetsPerKg : r;
    }
    if (sourceUnit === COSTING_UNITS.GRAM) {
      return r * grams;
    }
    return r;
  };

  /**
   * Convert quantity (given in theli) to target unit
   */
  const convertQuantity = (quantityTheli, packetSizeGrams, targetUnit = costingUnit) => {
    const qty = Number(quantityTheli) || 0;
    const grams = Number(packetSizeGrams) || 200;

    if (targetUnit === COSTING_UNITS.KG) {
      return (qty * grams) / 1000;
    }
    if (targetUnit === COSTING_UNITS.GRAM) {
      return qty * grams;
    }
    return qty;
  };

  /**
   * Display unit label: e.g. '/ theli', '/ KG', '/ g'
   */
  const getUnitLabel = (targetUnit = costingUnit) => {
    switch (targetUnit) {
      case COSTING_UNITS.KG: return '/ KG';
      case COSTING_UNITS.GRAM: return '/ g';
      default: return '/ theli';
    }
  };

  /**
   * Display unit name: e.g. 'Theli', 'KG', 'Gram'
   */
  const getUnitName = (targetUnit = costingUnit) => {
    switch (targetUnit) {
      case COSTING_UNITS.KG: return 'KG';
      case COSTING_UNITS.GRAM: return 'Gram';
      default: return 'Theli';
    }
  };

  /**
   * Format money value based on unit (Gram may need 3 or 4 decimals if small)
   */
  const formatCost = (val, targetUnit = costingUnit) => {
    const num = Number(val) || 0;
    if (targetUnit === COSTING_UNITS.GRAM) {
      // If smaller than 0.01, show 3 or 4 decimals
      if (Math.abs(num) > 0 && Math.abs(num) < 0.1) {
        return num.toLocaleString('en-IN', { minimumFractionDigits: 3, maximumFractionDigits: 4 });
      }
      return num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 3 });
    }
    return num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  return (
    <CostingUnitContext.Provider value={{
      costingUnit,
      setCostingUnit,
      COSTING_UNITS,
      convertCost,
      toCostPerTheli,
      convertQuantity,
      getUnitLabel,
      getUnitName,
      formatCost
    }}>
      {children}
    </CostingUnitContext.Provider>
  );
};

export const useCostingUnit = () => {
  const context = useContext(CostingUnitContext);
  if (!context) {
    // Fallback if rendered outside provider
    const costingUnit = localStorage.getItem('costingUnit') || 'theli';
    return {
      costingUnit,
      setCostingUnit: (u) => localStorage.setItem('costingUnit', u),
      COSTING_UNITS,
      convertCost: (c) => c,
      toCostPerTheli: (r) => r,
      convertQuantity: (q) => q,
      getUnitLabel: () => '/ theli',
      getUnitName: () => 'Theli',
      formatCost: (v) => Number(v || 0).toFixed(2)
    };
  }
  return context;
};
