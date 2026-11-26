import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { 
  Boxes, Plus, Trash2, Edit, Search, CheckCircle, RefreshCw, Check
} from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import Modal from '../../components/common/Modal';
import Pagination from '../../components/common/Pagination';
import usePagination from '../../hooks/usePagination';
import CustomDropdown from '../../components/common/CustomDropdown';
import './ProductList.css';

const emptyProductForm = {
  productName: '',
  packetsPerKg: 5,
  packetSizeGrams: 200,
  defaultSellingRate: '',
  spreadWastage: false
};

const ProductList = () => {
  const [products, setProducts] = useState([]);
  const [distinctProducts, setDistinctProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(emptyProductForm);
  const [formError, setFormError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/settings/products`);
      setProducts(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Error fetching products:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchDistinctProducts = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/settings/distinct-products`);
      setDistinctProducts(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Error fetching distinct products:', err);
    }
  };

  useEffect(() => {
    fetchProducts();
    fetchDistinctProducts();
  }, []);

  const openAddModal = () => {
    setEditingId(null);
    setFormData(emptyProductForm);
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditModal = (p) => {
    setEditingId(p._id);
    const grams = Number(p.packetSizeGrams) || 200;
    const ppk = Number(p.packetsPerKg) || (grams > 0 ? Number((1000 / grams).toFixed(2)) : 5);
    setFormData({
      productName: p.productName || '',
      packetsPerKg: ppk,
      packetSizeGrams: grams,
      defaultSellingRate: p.defaultSellingRate !== undefined ? p.defaultSellingRate : '',
      spreadWastage: !!p.spreadWastage
    });
    setFormError('');
    setIsModalOpen(true);
  };

  // When user types Theli Per KG (e.g. 5) -> auto update grams (200g)
  const handlePpkChange = (val) => {
    const ppk = Number(val);
    const grams = ppk > 0 ? Math.round(1000 / ppk) : '';
    setFormData(prev => ({
      ...prev,
      packetsPerKg: val,
      packetSizeGrams: grams !== '' ? grams : prev.packetSizeGrams
    }));
  };

  // When user types Grams (e.g. 200g) -> auto update Theli Per KG (5)
  const handleGramsChange = (val) => {
    const g = Number(val);
    const ppk = g > 0 ? Number((1000 / g).toFixed(2)) : '';
    setFormData(prev => ({
      ...prev,
      packetSizeGrams: val,
      packetsPerKg: ppk !== '' ? ppk : prev.packetsPerKg
    }));
  };

  const handleSaveProduct = async (e) => {
    if (e) e.preventDefault();
    if (!formData.productName.trim()) {
      setFormError('Product Name is required.');
      return;
    }
    const ppk = Number(formData.packetsPerKg);
    const grams = Number(formData.packetSizeGrams);

    if (!ppk || ppk <= 0) {
      setFormError('Please enter how many Theli are made from 1 KG.');
      return;
    }

    const payload = {
      productName: formData.productName.trim(),
      packetsPerKg: ppk,
      packetSizeGrams: grams > 0 ? grams : Math.round(1000 / ppk),
      defaultSellingRate: Number(formData.defaultSellingRate) || 0,
      spreadWastage: !!formData.spreadWastage
    };

    try {
      if (editingId) {
        await axios.put(`${import.meta.env.VITE_API_URL}/settings/products/${editingId}`, payload);
        setSaveSuccess(`Updated product: ${payload.productName}`);
      } else {
        await axios.post(`${import.meta.env.VITE_API_URL}/settings/products`, payload);
        setSaveSuccess(`Added product: ${payload.productName}`);
      }
      setIsModalOpen(false);
      fetchProducts();
      fetchDistinctProducts();
      setTimeout(() => setSaveSuccess(''), 4000);
    } catch (err) {
      const msg = err.response?.data?.message || 'Error saving product';
      setFormError(msg);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete product "${name}"?`)) return;
    try {
      await axios.delete(`${import.meta.env.VITE_API_URL}/settings/products/${id}`);
      fetchProducts();
    } catch (err) {
      alert('Error deleting product: ' + (err.response?.data?.message || err.message));
    }
  };

  // Filter products by search
  const filteredProducts = useMemo(() => {
    if (!searchTerm.trim()) return products;
    const q = searchTerm.toLowerCase();
    return products.filter(p => 
      (p.productName && p.productName.toLowerCase().includes(q)) ||
      String(p.packetSizeGrams).includes(q) ||
      String(p.packetsPerKg).includes(q)
    );
  }, [products, searchTerm]);

  const productPager = usePagination(filteredProducts, 10, searchTerm);

  return (
    <main className="page product-page-clean">
      <PageHeader 
        title="Product Master" 
        subtitle="Manage products and set theli count per 1 KG"
      >
        <button className="btn-primary" onClick={openAddModal}>
          <Plus size={16} /> Add Product
        </button>
      </PageHeader>

      {saveSuccess && (
        <div className="clean-alert-success">
          <CheckCircle size={18} />
          <span>{saveSuccess}</span>
        </div>
      )}

      {/* Toolbar */}
      <div className="clean-filter-toolbar">
        <div className="clean-search-box">
          <Search size={16} className="search-icon-inside" />
          <input
            type="text"
            className="clean-search-input"
            placeholder="Search products..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <button className="btn-outline" onClick={() => { fetchProducts(); fetchDistinctProducts(); }}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* Clean Products Table */}
      <div className="clean-table-wrapper">
        <table className="clean-table">
          <thead>
            <tr>
              <th>Product Name</th>
              <th>Theli per 1 KG</th>
              <th>Theli Weight</th>
              <th>Default Rate</th>
              <th>Spread Wastage</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {productPager.pageItems.map(p => {
              const grams = Number(p.packetSizeGrams) || 200;
              const ppk = Number(p.packetsPerKg) || (grams > 0 ? Number((1000 / grams).toFixed(2)) : 5);
              const rate = Number(p.defaultSellingRate) || 0;
              const rateKg = (rate * ppk).toFixed(2);

              return (
                <tr key={p._id}>
                  <td className="cell-primary">
                    <strong style={{ fontSize: 14 }}>{p.productName}</strong>
                  </td>
                  <td>
                    <span className="clean-pill-theli">
                      <strong>{ppk} Theli</strong> / 1 KG
                    </span>
                  </td>
                  <td>
                    <span className="clean-tag-grams">{grams}g</span>
                  </td>
                  <td>
                    <span style={{ fontWeight: 600, color: '#047857' }}>₹{rate.toFixed(2)}</span>
                    <span className="text-muted" style={{ fontSize: 12 }}> / theli</span>
                    {rate > 0 && (
                      <span className="text-muted" style={{ fontSize: 11, display: 'block' }}>₹{rateKg} / KG</span>
                    )}
                  </td>
                  <td>
                    <span className={p.spreadWastage ? 'badge-success' : 'badge-neutral'}>
                      {p.spreadWastage ? 'Yes' : 'No'}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div className="clean-action-group">
                      <button 
                        className="icon-btn edit" 
                        title="Edit Product" 
                        onClick={() => openEditModal(p)}
                      >
                        <Edit size={15} />
                      </button>
                      <button 
                        className="icon-btn delete" 
                        title="Delete Product" 
                        onClick={() => handleDelete(p._id, p.productName)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}

            {products.length === 0 && !loading && (
              <tr>
                <td colSpan="6" className="cell-empty" style={{ textAlign: 'center', padding: '40px 16px' }}>
                  <Boxes size={36} style={{ color: 'var(--color-text-muted)', marginBottom: 8, display: 'inline-block' }} />
                  <p style={{ fontWeight: 600, margin: '4px 0' }}>No products added yet.</p>
                  <p className="text-muted" style={{ fontSize: 13, margin: '0 0 12px' }}>
                    Click &quot;Add Product&quot; to create your first product.
                  </p>
                  <button className="btn-primary" onClick={openAddModal}>
                    <Plus size={16} /> Add Product
                  </button>
                </td>
              </tr>
            )}

            {products.length > 0 && filteredProducts.length === 0 && (
              <tr>
                <td colSpan="6" className="cell-empty" style={{ textAlign: 'center', padding: '30px' }}>
                  No products matched &quot;{searchTerm}&quot;.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Pagination 
        currentPage={productPager.page} 
        totalPages={productPager.totalPages} 
        onPageChange={productPager.setPage} 
      />

      {/* Clean Add / Edit Product Modal */}
      <Modal
        isOpen={isModalOpen}
        title={editingId ? 'Edit Product' : 'Add Product'}
        subtitle="Enter product name and theli count per 1 KG"
        onClose={() => setIsModalOpen(false)}
        size="md"
        onSubmit={handleSaveProduct}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setIsModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary"><Check size={16} /> {editingId ? 'Save Changes' : 'Add Product'}</button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {formError && (
            <div className="clean-alert-danger">
              {formError}
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Product Name<span className="req">*</span></label>
            <CustomDropdown
              options={[...new Set([...distinctProducts, formData.productName].filter(Boolean))].map(name => ({ value: name, label: name }))}
              value={formData.productName}
              onChange={(opt) => setFormData(prev => ({ ...prev, productName: opt ? opt.value : '' }))}
              onAddNew={(name) => setFormData(prev => ({ ...prev, productName: name }))}
              placeholder="e.g. Murmura, Kolhapuri Mamra..."
            />
          </div>

          <div className="form-group">
            <label className="form-label">
              Theli per 1 KG<span className="req">*</span>
            </label>
            <div className="input-affix">
              <input
                type="number"
                className="form-control"
                value={formData.packetsPerKg}
                onChange={(e) => handlePpkChange(e.target.value)}
                placeholder="e.g. 5"
                step="any"
                min="0.1"
                required
                style={{ fontWeight: 600, fontSize: 15 }}
              />
              <span className="affix">Theli / KG</span>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">
              Theli Weight in Grams (Auto-calculated)
            </label>
            <div className="input-affix">
              <input
                type="number"
                className="form-control"
                value={formData.packetSizeGrams}
                onChange={(e) => handleGramsChange(e.target.value)}
                placeholder="e.g. 200"
                min="1"
              />
              <span className="affix">Grams</span>
            </div>
            <p className="form-hint" style={{ margin: '4px 0 0' }}>
              Formula: 1000g ÷ {formData.packetsPerKg || 5} = {formData.packetSizeGrams || 200}g
            </p>
          </div>

          <div className="form-group">
            <label className="form-label">Default Selling Rate (₹ / Theli)</label>
            <div className="input-affix">
              <span className="affix">₹</span>
              <input
                type="number"
                step="0.01"
                className="form-control"
                value={formData.defaultSellingRate}
                onChange={e => setFormData({ ...formData, defaultSellingRate: e.target.value })}
                placeholder="e.g. 20"
                min="0"
              />
              <span className="affix">/ Theli</span>
            </div>
            {Number(formData.defaultSellingRate) > 0 && formData.packetsPerKg > 0 && (
              <p className="form-hint" style={{ margin: '4px 0 0', color: '#047857', fontWeight: 600 }}>
                = ₹{(Number(formData.defaultSellingRate) * Number(formData.packetsPerKg)).toFixed(2)} / KG
              </p>
            )}
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', padding: '4px 0', fontSize: 13 }}>
            <input
              type="checkbox"
              checked={formData.spreadWastage}
              onChange={e => setFormData({ ...formData, spreadWastage: e.target.checked })}
            />
            <span>Spread machine wastage on ready theli</span>
          </label>
        </div>
      </Modal>
    </main>
  );
};

export default ProductList;
