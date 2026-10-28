import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { Plus, Edit, Trash2, Key, Users, UserCheck, UserX, CalendarPlus, Eye, EyeOff, Check, Mail, Phone } from 'lucide-react';
import Modal from './Modal';
import PageHeader from './PageHeader';
import './AccountManager.css';
import Pagination from './Pagination';
import usePagination from '../../hooks/usePagination';
import { isSuperAdmin } from '../../utils/sessionGuard';

/**
 * Shared screen for login accounts (Stores, Packaging Panels).
 * `config` supplies the endpoint and all wording, so both pages look and behave the same.
 */
const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '?';

const formatDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '');

const PasswordInput = ({ value, onChange, placeholder, autoComplete }) => {
  const [show, setShow] = useState(false);
  return (
    <div className="input-affix">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        required
        minLength={6}
        placeholder={placeholder}
        autoComplete={autoComplete}
      />
      <button type="button" className="affix am-eye" onClick={() => setShow(!show)} tabIndex={-1} title={show ? 'Hide' : 'Show'}>
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
};

const passwordStrength = (pw) => {
  if (!pw) return null;
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  if (pw.length < 6) return { level: 1, label: 'Too short (min 6)', cls: 'weak' };
  if (score <= 1) return { level: 1, label: 'Weak', cls: 'weak' };
  if (score === 2) return { level: 2, label: 'Okay', cls: 'fair' };
  return { level: 3, label: 'Strong', cls: 'strong' };
};

const StrengthMeter = ({ password }) => {
  const s = passwordStrength(password);
  if (!s) return null;
  return (
    <div className={`am-strength ${s.cls}`}>
      <div className="am-strength-bars">
        {[1, 2, 3].map(i => <span key={i} className={i <= s.level ? 'on' : ''} />)}
      </div>
      <span>{s.label}</span>
    </div>
  );
};

const AccountManager = ({ config }) => {
  const { endpoint, icon: EntityIcon, singular, plural, title, subtitle, addLabel, namePlaceholder, emailPlaceholder, rowLink } = config;
  const api = `${import.meta.env.VITE_API_URL}/${endpoint}`;

  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('create'); // 'create' or 'edit'
  const [currentId, setCurrentId] = useState(null);

  const [formData, setFormData] = useState({ name: '', email: '', password: '', mobileNumber: '', isActive: true });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Password Modal
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [passwordTarget, setPasswordTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    fetchItems();
  }, []);

  const fetchItems = async () => {
    setIsLoading(true);
    try {
      // Time param skips any stale browser-cache entry for this URL
      const response = await axios.get(api, { params: { _: Date.now() } });
      setItems(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error(`Error fetching ${plural}`, error);
      const reason = error.response
        ? `Server error ${error.response.status}: ${error.response.data?.message || error.message}`
        : `Cannot reach backend at ${api} (${error.message})`;
      alert(`Failed to load ${plural}.\n${reason}`);
      setItems([]);
    }
    setIsLoading(false);
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({ ...formData, [name]: type === 'checkbox' ? checked : value });
  };

  const openCreateModal = () => {
    setModalMode('create');
    setFormData({ name: '', email: '', password: '', mobileNumber: '', isActive: true });
    setIsModalOpen(true);
  };

  const openEditModal = (item) => {
    setModalMode('edit');
    setCurrentId(item._id);
    setFormData({
      name: item.name,
      email: item.email,
      mobileNumber: item.mobileNumber,
      isActive: item.isActive
    });
    setIsModalOpen(true);
  };

  const openPasswordModal = (item) => {
    setCurrentId(item._id);
    setPasswordTarget(item);
    setNewPassword('');
    setConfirmPassword('');
    setIsPasswordModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (modalMode === 'create') {
        await axios.post(api, formData);
      } else {
        // Exclude password from edit payload
        const { password, ...editData } = formData;
        await axios.put(`${api}/${currentId}`, editData);
      }
      setIsModalOpen(false);
      fetchItems();
    } catch (err) {
      const errMsg = err.response?.data?.message || `Error saving ${singular.toLowerCase()}`;
      const dbErr = err.response?.data?.error ? `\nDetails: ${err.response.data.error}` : '';
      alert(errMsg + dbErr);
    }
    setIsSubmitting(false);
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      alert("Passwords do not match!");
      return;
    }
    setIsSubmitting(true);
    try {
      await axios.put(`${api}/${currentId}/password`, { password: newPassword });
      setIsPasswordModalOpen(false);
      alert('Password updated successfully!');
    } catch (err) {
      alert(err.response?.data?.message || 'Error changing password');
    }
    setIsSubmitting(false);
  };

  const deleteItem = async (id) => {
    if (window.confirm(`Are you sure you want to delete this ${singular.toLowerCase()}?`)) {
      try {
        await axios.delete(`${api}/${id}`);
        fetchItems();
      } catch (err) {
        alert(`Error deleting ${singular.toLowerCase()}`);
      }
    }
  };

  const toggleStatus = async (item) => {
    try {
      await axios.put(`${api}/${item._id}`, { isActive: !item.isActive });
      fetchItems();
    } catch (err) {
      alert('Error updating status');
    }
  };

  const stats = useMemo(() => {
    const now = new Date();
    return {
      total: items.length,
      active: items.filter(i => i.isActive).length,
      inactive: items.filter(i => !i.isActive).length,
      thisMonth: items.filter(i => {
        if (!i.createdAt) return false;
        const d = new Date(i.createdAt);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      }).length,
    };
  }, [items]);

  const visibleItems = items.filter(i => {
    const term = searchTerm.toLowerCase();
    const matchesSearch = !term
      || (i.name || '').toLowerCase().includes(term)
      || (i.email || '').toLowerCase().includes(term)
      || (i.mobileNumber || '').includes(term);
    const matchesStatus = statusFilter === 'All' || (statusFilter === 'Active' ? i.isActive : !i.isActive);
    return matchesSearch && matchesStatus;
  });

  const passwordsMatch = confirmPassword.length > 0 && newPassword === confirmPassword;
  const passwordsMismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;

  // Pagination (10 rows per page; back to page 1 when filters change)
  const itemPager = usePagination(visibleItems, 10, `${searchTerm}|${statusFilter}`);

  return (
    <>
      <main className="page">
        <PageHeader title={title} subtitle={subtitle}>
          <button className="btn-primary" onClick={openCreateModal}>
            <Plus size={16} /> {addLabel}
          </button>
        </PageHeader>

        <div className="kpi-grid">
          <div className="kpi-card" style={{ '--kpi-color': '#2a78d6' }}>
            <span className="kpi-icon"><Users size={18} /></span>
            <p className="kpi-label">Total {plural}</p>
            <p className="kpi-value">{stats.total}</p>
            <p className="kpi-meta">login accounts</p>
          </div>
          <div className="kpi-card" style={{ '--kpi-color': 'var(--color-success)' }}>
            <span className="kpi-icon"><UserCheck size={18} /></span>
            <p className="kpi-label">Active</p>
            <p className="kpi-value">{stats.active}</p>
            <p className="kpi-meta">can log in</p>
          </div>
          <div className="kpi-card" style={{ '--kpi-color': 'var(--color-border-strong)' }}>
            <span className="kpi-icon"><UserX size={18} /></span>
            <p className="kpi-label">Inactive</p>
            <p className="kpi-value">{stats.inactive}</p>
            <p className="kpi-meta">login blocked</p>
          </div>
          <div className="kpi-card" style={{ '--kpi-color': 'var(--color-primary)' }}>
            <span className="kpi-icon"><CalendarPlus size={18} /></span>
            <p className="kpi-label">Added This Month</p>
            <p className="kpi-value">{stats.thisMonth}</p>
            <p className="kpi-meta">{new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</p>
          </div>
        </div>

        <div className="filter-bar">
          <div className="filter-grow">
            <input
              type="text"
              className="search-input"
              placeholder="Search by name, email or mobile..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <div className="tabs">
          {[
            { key: 'All', count: stats.total },
            { key: 'Active', count: stats.active },
            { key: 'Inactive', count: stats.inactive },
          ].map(t => (
            <button
              key={t.key}
              type="button"
              className={`tab ${statusFilter === t.key ? 'active' : ''}`}
              onClick={() => setStatusFilter(t.key)}
            >
              {t.key} <span className="tab-count">{t.count}</span>
            </button>
          ))}
        </div>

        <div className="table-card">
          <table className="data-table">
            <thead>
              <tr>
                <th>{singular}</th>
                <th>Contact</th>
                <th>Login Access</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan="4" className="cell-empty">Loading...</td></tr>
              ) : visibleItems.length === 0 ? (
                <tr>
                  <td colSpan="4" className="cell-empty">
                    {items.length === 0 ? `No ${plural.toLowerCase()} yet. Click "${addLabel}" to create the first login.` : `No ${plural.toLowerCase()} match your search.`}
                  </td>
                </tr>
              ) : (
                itemPager.pageItems.map((item) => (
                  <tr key={item._id}>
                    <td data-label={singular} className="cell-primary am-name-cell">
                      <div className="am-identity">
                        <span className={`am-avatar ${item.isActive ? '' : 'off'}`}>{initials(item.name)}</span>
                        <div>
                          <span className="am-name">{item.name}</span>
                          {item.createdAt && <span className="cell-sub">Added {formatDate(item.createdAt)}</span>}
                        </div>
                      </div>
                    </td>
                    <td data-label="Contact" className="cell-full">
                      <span className="am-contact"><Mail size={14} />{item.email}</span>
                      <span className="am-contact muted"><Phone size={14} />+91 {item.mobileNumber}</span>
                    </td>
                    <td data-label="Login Access" className="cell-status">
                      <div className="am-access">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={!!item.isActive}
                          className={`switch ${item.isActive ? 'on' : ''}`}
                          onClick={() => toggleStatus(item)}
                          title={item.isActive ? 'Click to block login' : 'Click to allow login'}
                        >
                          <span />
                        </button>
                        <span className={`badge ${item.isActive ? 'badge-success' : 'badge-neutral'}`}>
                          {item.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                    </td>
                    <td data-label="Actions" className="cell-actions">
                      <div className="action-group">
                        {rowLink && (
                          <Link to={rowLink.to(item)} className="icon-btn view" title={rowLink.title}><rowLink.icon size={16} /></Link>
                        )}
                        <button className="icon-btn edit" onClick={() => openEditModal(item)} title="Edit details"><Edit size={16} /></button>
                        <button className="icon-btn am-key" onClick={() => openPasswordModal(item)} title="Change password"><Key size={16} /></button>
                        {isSuperAdmin() && (
                        <button className="icon-btn delete" onClick={() => deleteItem(item._id)} title="Delete"><Trash2 size={16} /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={itemPager.page} totalPages={itemPager.totalPages} onPageChange={itemPager.setPage} />
      </main>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        title={modalMode === 'create' ? `Create ${singular}` : `Edit ${singular}`}
        subtitle={modalMode === 'create' ? `Set up a new ${singular.toLowerCase()} login` : formData.email}
        onClose={() => setIsModalOpen(false)}
        size="md"
        onSubmit={handleSubmit}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setIsModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={isSubmitting}>
              <Check size={16} />
              {isSubmitting ? 'Saving...' : (modalMode === 'create' ? `Create ${singular}` : 'Save Changes')}
            </button>
          </>
        }
      >
        <div className="am-preview">
          <span className={`am-avatar lg ${formData.isActive ? '' : 'off'}`}>
            {formData.name ? initials(formData.name) : <EntityIcon size={20} />}
          </span>
          <div className="am-preview-info">
            <span className="am-name">{formData.name || `New ${singular.toLowerCase()}`}</span>
            <span className="cell-sub">{formData.email || 'email will appear here'}</span>
          </div>
          <span className={`badge ${formData.isActive ? 'badge-success' : 'badge-neutral'}`}>{formData.isActive ? 'Active' : 'Inactive'}</span>
        </div>

        <h3 className="detail-section-title">Account Details</h3>
        <div className="form-group">
          <label className="form-label">{singular} Name<span className="req">*</span></label>
          <input
            type="text"
            name="name"
            className="form-control"
            value={formData.name}
            onChange={handleInputChange}
            required
            placeholder={namePlaceholder}
          />
        </div>

        <div className="form-grid">
          <div className="form-group">
            <label className="form-label">Email Address<span className="req">*</span></label>
            <input
              type="email"
              name="email"
              className="form-control"
              value={formData.email}
              onChange={handleInputChange}
              required
              pattern="[^\s@]+@[^\s@]+\.[^\s@]+"
              title="Please enter a valid email address"
              placeholder={emailPlaceholder}
            />
            <p className="form-hint">Used as the login ID</p>
          </div>

          <div className="form-group">
            <label className="form-label">Mobile Number<span className="req">*</span></label>
            <div className="input-affix">
              <span className="affix">+91</span>
              <input
                type="tel"
                inputMode="numeric"
                name="mobileNumber"
                value={formData.mobileNumber}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                  setFormData({ ...formData, mobileNumber: val });
                }}
                required
                pattern="[0-9]{10}"
                title="Please enter a valid 10-digit mobile number"
                placeholder="10 digit number"
              />
            </div>
          </div>
        </div>

        <h3 className="detail-section-title">Login</h3>
        {modalMode === 'create' && (
          <div className="form-group">
            <label className="form-label">Password<span className="req">*</span></label>
            <PasswordInput
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder="At least 6 characters"
              autoComplete="new-password"
            />
            <StrengthMeter password={formData.password} />
          </div>
        )}

        <div className="am-toggle-row">
          <div>
            <span className="fw-600">Allow login</span>
            <span className="cell-sub">Turn off to block this {singular.toLowerCase()} without deleting it</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={!!formData.isActive}
            className={`switch ${formData.isActive ? 'on' : ''}`}
            onClick={() => setFormData({ ...formData, isActive: !formData.isActive })}
          >
            <span />
          </button>
        </div>
      </Modal>

      {/* Change Password Modal */}
      <Modal
        isOpen={isPasswordModalOpen}
        title="Change Password"
        subtitle={passwordTarget ? `${passwordTarget.name} · ${passwordTarget.email}` : ''}
        onClose={() => setIsPasswordModalOpen(false)}
        size="sm"
        onSubmit={handlePasswordSubmit}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setIsPasswordModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={isSubmitting || passwordsMismatch}>
              <Key size={16} />
              {isSubmitting ? 'Updating...' : 'Update Password'}
            </button>
          </>
        }
      >
        <div className="form-group">
          <label className="form-label">New Password<span className="req">*</span></label>
          <PasswordInput
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="At least 6 characters"
            autoComplete="new-password"
          />
          <StrengthMeter password={newPassword} />
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Confirm Password<span className="req">*</span></label>
          <PasswordInput
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Type it again"
            autoComplete="new-password"
          />
          {passwordsMatch && <p className="form-hint text-success">Passwords match</p>}
          {passwordsMismatch && <p className="form-hint text-danger">Passwords do not match</p>}
        </div>
      </Modal>
    </>
  );
};

export default AccountManager;
