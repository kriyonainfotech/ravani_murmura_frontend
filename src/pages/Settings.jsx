import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Plus, Trash2, RefreshCw, CheckCircle } from 'lucide-react';
import CustomDropdown from '../components/common/CustomDropdown';
import PageHeader from '../components/common/PageHeader';
import Pagination from '../components/common/Pagination';
import usePagination from '../hooks/usePagination';
import WasteLimitsCard from '../components/common/WasteLimitsCard';

const Settings = () => {
  const [products, setProducts] = useState([]);
  const [distinctProducts, setDistinctProducts] = useState([]);
  const emptyProduct = { productName: '', packetSizeGrams: '', packetsPerKg: '', defaultSellingRate: '', spreadWastage: false };
  const [newProduct, setNewProduct] = useState(emptyProduct);
  const [recalculating, setRecalculating] = useState(false);
  // Last added / changed product: its row is highlighted and a note shows under the form
  const [changed, setChanged] = useState(null);
  const changedTimer = useRef(null);

  const showChanged = (id, text) => {
    clearTimeout(changedTimer.current);
    setChanged({ id, text });
    changedTimer.current = setTimeout(() => setChanged(null), 6000);
  };
  useEffect(() => () => clearTimeout(changedTimer.current), []);

  const fetchDistinctProducts = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/settings/distinct-products`);
      setDistinctProducts(res.data);
      if(res.data.length > 0 && !newProduct.productName) {
        setNewProduct(prev => ({ ...prev, productName: res.data[0] }));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchProducts = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/settings/products`);
      // Newest first, so a product just added shows at the top of the list
      setProducts([...res.data].sort((a, b) => String(b._id).localeCompare(String(a._id))));
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchProducts();
    fetchDistinctProducts();
  }, []);

  const handleAddProduct = async (e) => {
    e.preventDefault();
    if (!newProduct.productName) {
      alert('Please select or enter a product name');
      return;
    }
    try {
      const res = await axios.post(`${import.meta.env.VITE_API_URL}/settings/products`, {
        productName: newProduct.productName,
        packetSizeGrams: Number(newProduct.packetSizeGrams),
        packetsPerKg: Number(newProduct.packetsPerKg),
        defaultSellingRate: Number(newProduct.defaultSellingRate) || 0,
        spreadWastage: newProduct.spreadWastage
      });
      setNewProduct(emptyProduct);
      productPager.setPage(1);
      showChanged(res.data?._id, `Added: ${res.data?.productName || newProduct.productName} (${res.data?.packetSizeGrams || newProduct.packetSizeGrams}g)`);
      fetchProducts();
    } catch (err) {
      alert('Error adding product setting');
    }
  };

  const handleUpdate = async (id, changes) => {
    try {
      const res = await axios.put(`${import.meta.env.VITE_API_URL}/settings/products/${id}`, changes);
      const p = res.data || products.find(x => x._id === id) || {};
      const what = changes.defaultSellingRate !== undefined
        ? `rate ₹${changes.defaultSellingRate}`
        : `spread wastage ${changes.spreadWastage ? 'On' : 'Off'}`;
      showChanged(id, `Saved: ${p.productName} (${p.packetSizeGrams}g) — ${what}`);
      fetchProducts();
    } catch (err) {
      alert('Error updating product setting');
    }
  };

  const handleRecalculate = async () => {
    if (!window.confirm('Recalculate the theli cost of every packed batch using the current settings?')) return;
    setRecalculating(true);
    try {
      const res = await axios.post(`${import.meta.env.VITE_API_URL}/settings/recalculate-costs`);
      alert(`Costs updated for ${res.data.count} batch(es).`);
    } catch (err) {
      alert('Error recalculating costs');
    }
    setRecalculating(false);
  };

  // Inline money cell: saves on blur / Enter when the value changed
  const moneyCell = (p, field, title) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
      <span className="text-success fw-600">₹</span>
      <input
        type="number"
        step="0.01"
        className="form-control"
        defaultValue={p[field] || 0}
        onBlur={(e) => {
          const val = Number(e.target.value) || 0;
          if (val !== (p[field] || 0)) handleUpdate(p._id, { [field]: val });
        }}
        onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur(); }}
        title={title}
        style={{ width: '90px', height: '34px', fontWeight: 600 }}
      />
    </div>
  );

  const handleDelete = async (id) => {
    if(!window.confirm('Delete this product setting?')) return;
    try {
      await axios.delete(`${import.meta.env.VITE_API_URL}/settings/products/${id}`);
      fetchProducts();
    } catch (err) {
      console.error(err);
    }
  };

  // Pagination (10 rows per page; back to page 1 when filters change)
  const productPager = usePagination(products, 10, '');

  return (
    <main className="page">
      <div>
        <PageHeader title="Master Settings" subtitle="Manage product packet sizes, default selling rates and wastage costing">
          <button className="btn-outline" onClick={handleRecalculate} disabled={recalculating}>
            <RefreshCw size={16} /> {recalculating ? 'Recalculating...' : 'Recalculate Costs'}
          </button>
        </PageHeader>

        <div className="card" style={{ marginBottom: '24px' }}>
          <div className="card-header">
            <h3 className="card-title">Add New Product Setting</h3>
          </div>
          <div className="card-body">
            <form onSubmit={handleAddProduct} style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', alignItems: 'flex-end' }}>
              <div style={{ flex: '1 1 200px' }}>
                <label className="form-label">Product Name</label>
                <CustomDropdown
                  options={[...new Set([...distinctProducts, newProduct.productName].filter(Boolean))].map(name => ({ value: name, label: name }))}
                  value={newProduct.productName}
                  onChange={(opt) => setNewProduct(prev => ({ ...prev, productName: opt ? opt.value : '' }))}
                  onAddNew={(name) => setNewProduct(prev => ({ ...prev, productName: name }))}
                  placeholder="Select or type..."
                />
              </div>
              <div style={{ flex: '1 1 120px' }}>
                <label className="form-label">Packet Size (Grams)</label>
                <input type="number" className="form-control" value={newProduct.packetSizeGrams} onChange={e => setNewProduct({...newProduct, packetSizeGrams: e.target.value})} placeholder="e.g. 200" required />
              </div>
              <div style={{ flex: '1 1 120px' }}>
                <label className="form-label">Packets per KG</label>
                <input type="number" className="form-control" value={newProduct.packetsPerKg} onChange={e => setNewProduct({...newProduct, packetsPerKg: e.target.value})} placeholder="e.g. 5" required />
              </div>
              <div style={{ flex: '1 1 130px' }}>
                <label className="form-label">Default Rate (₹/Pkt)</label>
                <input type="number" step="0.01" className="form-control" value={newProduct.defaultSellingRate} onChange={e => setNewProduct({...newProduct, defaultSellingRate: e.target.value})} placeholder="e.g. 20" />
              </div>
              <label style={{ flex: '1 1 160px', display: 'flex', alignItems: 'center', gap: '8px', height: '40px', cursor: 'pointer' }}>
                <input type="checkbox" checked={newProduct.spreadWastage} onChange={e => setNewProduct({...newProduct, spreadWastage: e.target.checked})} />
                <span className="form-label" style={{ margin: 0 }}>Spread wastage on theli</span>
              </label>
              <button type="submit" className="btn-primary" style={{ flex: '1 1 100px' }}>
                <Plus size={16} /> Add
              </button>
            </form>
            {changed && (
              <p className="text-success fw-600" style={{ display: 'flex', alignItems: 'center', gap: 6, margin: '12px 0 0' }}>
                <CheckCircle size={16} /> {changed.text}
              </p>
            )}
          </div>
        </div>

        <div className="table-card">
          <table className="data-table">
            <thead>
              <tr>
                <th>Product Name</th>
                <th>Packet Size</th>
                <th>Packets / KG</th>
                <th>Default Selling Rate (₹ / Packet)</th>
                <th>Spread Wastage</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {productPager.pageItems.map(p => (
                <tr key={p._id} style={changed?.id === p._id ? { background: '#dcfce7', transition: 'background 0.3s' } : undefined}>
                  <td data-label="Product Name" className="cell-primary">{p.productName}</td>
                  <td data-label="Packet Size">{p.packetSizeGrams}g</td>
                  <td data-label="Packets / KG">{p.packetsPerKg} Packets</td>
                  <td data-label="Default Rate (₹ / Packet)">{moneyCell(p, 'defaultSellingRate', 'Click and edit rate, press Enter or click away to save')}</td>
                  <td data-label="Spread Wastage">
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }} title="Add machine wastage loss to the cost of each ready theli">
                      <input type="checkbox" checked={!!p.spreadWastage} onChange={e => handleUpdate(p._id, { spreadWastage: e.target.checked })} />
                      {p.spreadWastage ? 'On' : 'Off'}
                    </label>
                  </td>
                  <td data-label="Action" className="cell-actions">
                    <div className="action-group">
                      <button className="icon-btn delete" title="Delete" onClick={() => handleDelete(p._id)}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {products.length === 0 && (
                <tr><td colSpan="6" className="cell-empty">No product settings added yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={productPager.page} totalPages={productPager.totalPages} onPageChange={productPager.setPage} />
        <div style={{ height: 24 }} />

        <WasteLimitsCard />

      </div>
    </main>
  );
};

export default Settings;

