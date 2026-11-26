import React, { useState } from 'react';
import axios from 'axios';
import { RefreshCw, Boxes, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/common/PageHeader';
import WasteLimitsCard from '../components/common/WasteLimitsCard';
import CostingUnitSelector from '../components/common/CostingUnitSelector';
import { useCostingUnit } from '../context/CostingUnitContext';

const Settings = () => {
  const [recalculating, setRecalculating] = useState(false);
  const { costingUnit } = useCostingUnit();

  const handleRecalculate = async () => {
    if (!window.confirm('Recalculate the theli cost of every packed batch using current product settings?')) return;
    setRecalculating(true);
    try {
      const res = await axios.post(`${import.meta.env.VITE_API_URL}/settings/recalculate-costs`);
      alert(`Costs updated for ${res.data.count} batch(es).`);
    } catch (err) {
      alert('Error recalculating costs');
    }
    setRecalculating(false);
  };

  return (
    <main className="page">
      <div>
        <PageHeader 
          title="Master Settings" 
          subtitle="System tolerance limits, wastage controls, and costing recalculation"
        >
          <CostingUnitSelector size="sm" />
          <button className="btn-outline" onClick={handleRecalculate} disabled={recalculating}>
            <RefreshCw size={16} /> {recalculating ? 'Recalculating...' : 'Recalculate Costs'}
          </button>
        </PageHeader>

        {/* Link to Product Master so there is only ONE single place for products */}
        <div className="card" style={{ 
          marginBottom: '24px', 
          padding: '18px 20px', 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          flexWrap: 'wrap', 
          gap: 14, 
          borderLeft: '4px solid var(--color-primary)',
          background: 'linear-gradient(135deg, #ffffff 0%, #fbfcfe 100%)'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <Boxes size={18} style={{ color: 'var(--color-primary)' }} />
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>
                Products &amp; Theli Management 
              </h3>
            </div>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-secondary)' }}>
              All products, packet sizes (grams per theli), and selling rates are managed in the dedicated <strong>Products</strong> section.
            </p>
          </div>
          <Link 
            to="/products" 
            className="btn-primary" 
            style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6, height: 38 }}
          >
            <span>Open Product Master</span>
            <ArrowRight size={15} />
          </Link>
        </div>

        {/* Waste & Difference Limits */}
        <WasteLimitsCard />
      </div>
    </main>
  );
};

export default Settings;
