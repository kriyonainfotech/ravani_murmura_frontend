import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { UserPlus, UserCheck, Wallet, DollarSign, Edit3, Printer, AlertTriangle, CheckCircle, Clock, ChevronLeft, ChevronRight, Calendar, Check, X, ChevronDown, CheckSquare } from 'lucide-react';
import Modal from '../../components/common/Modal';
import CustomDropdown from '../../components/common/CustomDropdown';
import CustomDatePicker from '../../components/common/CustomDatePicker';
import { TEAM_API, rupees, money, fmtDate, ymd, DEPARTMENTS, ROLES, ACCOUNTS, PAYMENT_MODES } from './teamUtils';

// ==============================================================
// 1. ADD / EDIT TEAM MEMBER MODAL
// ==============================================================
export const AddEditMemberModal = ({ isOpen, onClose, member, onSaved }) => {
  const isEdit = !!member?._id;
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    role: 'Worker',
    department: 'General',
    salaryType: 'Monthly',
    baseSalary: '',
    joiningDate: new Date(),
    status: 'Active',
    accountNo: '',
    ifsc: '',
    upiId: '',
    bankName: '',
    notes: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [phoneError, setPhoneError] = useState('');

  const handlePhoneChange = (e) => {
    let val = e.target.value.replace(/\D/g, '');
    if (val.startsWith('91') && val.length > 10) {
      val = val.slice(2);
    } else if (val.startsWith('0') && val.length > 10) {
      val = val.slice(1);
    }
    val = val.slice(0, 10);
    setFormData(prev => ({ ...prev, phone: val }));
    if (!val) {
      setPhoneError('');
    } else if (val.length < 10) {
      setPhoneError(`${10 - val.length} more digit${10 - val.length === 1 ? '' : 's'} required`);
    } else if (!/^[6-9]\d{9}$/.test(val)) {
      setPhoneError('Must start with 6, 7, 8, or 9');
    } else {
      setPhoneError('');
    }
  };

  useEffect(() => {
    if (member) {
      setFormData({
        name: member.name || '',
        phone: member.phone || '',
        role: member.role || 'Worker',
        department: member.department || 'General',
        salaryType: member.salaryType || 'Monthly',
        baseSalary: member.baseSalary != null ? member.baseSalary : '',
        joiningDate: member.joiningDate ? new Date(member.joiningDate) : new Date(),
        status: member.status || 'Active',
        accountNo: member.bankDetails?.accountNo || '',
        ifsc: member.bankDetails?.ifsc || '',
        upiId: member.bankDetails?.upiId || '',
        bankName: member.bankDetails?.bankName || '',
        notes: member.notes || ''
      });
    } else {
      setFormData({
        name: '',
        phone: '',
        role: 'Worker',
        department: 'General',
        salaryType: 'Monthly',
        baseSalary: '',
        joiningDate: new Date(),
        status: 'Active',
        accountNo: '',
        ifsc: '',
        upiId: '',
        bankName: '',
        notes: ''
      });
    }
    setError('');
    setPhoneError('');
  }, [member, isOpen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setError('Please enter employee name');
      return;
    }
    if (formData.phone && formData.phone.trim()) {
      const cleanPhone = formData.phone.trim();
      if (cleanPhone.length !== 10) {
        setError('Mobile number must be exactly 10 digits');
        return;
      }
      if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
        setError('Please enter a valid 10-digit mobile number (must start with 6, 7, 8, or 9)');
        return;
      }
    }
    if (formData.baseSalary === '' || Number(formData.baseSalary) < 0) {
      setError('Please enter a valid base salary / daily wage');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const payload = {
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        role: formData.role,
        department: formData.department,
        salaryType: formData.salaryType,
        baseSalary: Number(formData.baseSalary),
        joiningDate: formData.joiningDate,
        status: formData.status,
        bankDetails: {
          accountNo: formData.accountNo.trim(),
          ifsc: formData.ifsc.trim(),
          upiId: formData.upiId.trim(),
          bankName: formData.bankName.trim()
        },
        notes: formData.notes.trim()
      };

      if (isEdit) {
        await axios.put(`${TEAM_API}/members/${member._id}`, payload);
      } else {
        await axios.post(`${TEAM_API}/members`, payload);
      }

      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Error saving team member');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? `Edit Team Member (${member?.employeeId})` : 'Add New Team Member'}
      subtitle={isEdit ? 'Update member details, wage structure and status' : 'Add a new worker or staff member to the team'}
      size="lg"
      onSubmit={handleSubmit}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, width: '100%' }}>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Saving...' : isEdit ? 'Update Member' : 'Add Member'}
          </button>
        </div>
      }
    >
      {error && <div className="alert alert-danger" style={{ marginBottom: 16 }}>{error}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        <div className="form-group">
          <label className="form-label">Full Name <span style={{ color: 'var(--color-danger)' }}>*</span></label>
          <input
            type="text"
            className="form-control"
            placeholder="e.g. Ramesh Patel"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
          />
        </div>

        <div className="form-group">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <label className="form-label" style={{ margin: 0 }}>Phone Number</label>
            <span style={{ fontSize: 11, fontWeight: 600, color: formData.phone.length === 10 && !phoneError ? '#059669' : '#94a3b8' }}>
              {formData.phone.length}/10 digits
            </span>
          </div>
          <div style={{ position: 'relative' }}>
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              className="form-control"
              style={{
                borderColor: phoneError ? '#ef4444' : (formData.phone.length === 10 ? '#10b981' : undefined),
                boxShadow: phoneError ? '0 0 0 2px rgba(239, 68, 68, 0.15)' : undefined
              }}
              placeholder="10-digit mobile number"
              value={formData.phone}
              onChange={handlePhoneChange}
            />
          </div>
          {phoneError ? (
            <div style={{ fontSize: 12, color: '#ef4444', marginTop: 4, fontWeight: 500 }}>
              ⚠ {phoneError}
            </div>
          ) : formData.phone.length === 10 ? (
            <div style={{ fontSize: 12, color: '#059669', marginTop: 4, fontWeight: 500 }}>
              ✓ Valid 10-digit mobile number
            </div>
          ) : null}
        </div>

        <div className="form-group">
          <label className="form-label">Role / Designation</label>
          <CustomDropdown
            options={ROLES.map(r => ({ label: r, value: r }))}
            value={formData.role}
            onChange={(opt) => setFormData({ ...formData, role: opt.value })}
            placeholder="Select Role"
          />
        </div>

        <div className="form-group">
          <label className="form-label">Department / Panel</label>
          <CustomDropdown
            options={DEPARTMENTS.map(d => ({ label: d, value: d }))}
            value={formData.department}
            onChange={(opt) => setFormData({ ...formData, department: opt.value })}
            placeholder="Select Department"
          />
        </div>

        <div className="form-group">
          <label className="form-label">Salary Structure <span style={{ color: 'var(--color-danger)' }}>*</span></label>
          <div style={{ display: 'flex', gap: 14, marginTop: 4 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontWeight: 500 }}>
              <input
                type="radio"
                name="salaryType"
                value="Monthly"
                checked={formData.salaryType === 'Monthly'}
                onChange={() => setFormData({ ...formData, salaryType: 'Monthly' })}
              />
              Monthly Fixed Salary
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontWeight: 500 }}>
              <input
                type="radio"
                name="salaryType"
                value="Daily"
                checked={formData.salaryType === 'Daily'}
                onChange={() => setFormData({ ...formData, salaryType: 'Daily' })}
              />
              Daily Wage Rate
            </label>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">
            {formData.salaryType === 'Monthly' ? 'Monthly Base Salary (₹)' : 'Daily Wage Rate (₹ / Day)'}{' '}
            <span style={{ color: 'var(--color-danger)' }}>*</span>
          </label>
          <input
            type="number"
            className="form-control"
            placeholder={formData.salaryType === 'Monthly' ? 'e.g. 15000' : 'e.g. 500'}
            value={formData.baseSalary}
            onChange={(e) => setFormData({ ...formData, baseSalary: e.target.value })}
            min="0"
            step="1"
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label">Joining Date</label>
          <CustomDatePicker
            value={formData.joiningDate}
            onChange={(d) => setFormData({ ...formData, joiningDate: d })}
          />
        </div>

        {isEdit && (
          <div className="form-group">
            <label className="form-label">Status</label>
            <CustomDropdown
              options={[
                { label: 'Active', value: 'Active' },
                { label: 'Inactive', value: 'Inactive' }
              ]}
              value={formData.status}
              onChange={(opt) => setFormData({ ...formData, status: opt.value })}
            />
          </div>
        )}
      </div>

      <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px dashed var(--color-border)' }}>
        <h4 style={{ margin: '0 0 10px 0', fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--color-text-secondary)' }}>
          Bank / Payment Details (Optional)
        </h4>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <div className="form-group">
            <label className="form-label">UPI ID / PhonePe</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. mobile@upi"
              value={formData.upiId}
              onChange={(e) => setFormData({ ...formData, upiId: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Bank Account No</label>
            <input
              type="text"
              className="form-control"
              placeholder="Account number"
              value={formData.accountNo}
              onChange={(e) => setFormData({ ...formData, accountNo: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">IFSC Code</label>
            <input
              type="text"
              className="form-control"
              placeholder="Bank IFSC code"
              value={formData.ifsc}
              onChange={(e) => setFormData({ ...formData, ifsc: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Bank Name</label>
            <input
              type="text"
              className="form-control"
              placeholder="Bank name"
              value={formData.bankName}
              onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
            />
          </div>
        </div>
      </div>

      <div className="form-group" style={{ marginTop: 12 }}>
        <label className="form-label">Notes / Address</label>
        <textarea
          className="form-control"
          rows="2"
          placeholder="Additional notes, address or emergency contact..."
          value={formData.notes}
          onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
        />
      </div>
    </Modal>
  );
};

// ==============================================================
// 2. GIVE ADVANCE MODAL
// ==============================================================
export const GiveAdvanceModal = ({ isOpen, onClose, members = [], initialMemberId, onSaved }) => {
  const [memberId, setMemberId] = useState('');
  const [amount, setAmount] = useState('');
  const [advanceDate, setAdvanceDate] = useState(new Date());
  const [paidFrom, setPaidFrom] = useState('Cash');
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [reason, setReason] = useState('Advance');
  const [notes, setNotes] = useState('');
  const [recordInFinance, setRecordInFinance] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const selectedMember = members.find(m => m._id === memberId);

  useEffect(() => {
    if (initialMemberId) {
      setMemberId(initialMemberId);
    } else if (members.length > 0 && !memberId) {
      setMemberId(members[0]._id);
    }
    setError('');
  }, [initialMemberId, members, isOpen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!memberId) {
      setError('Please select a team member');
      return;
    }
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      setError('Please enter a valid advance amount');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await axios.post(`${TEAM_API}/advances`, {
        memberId,
        amount: numAmount,
        advanceDate,
        paidFrom,
        paymentMode,
        reason: reason.trim() || 'Advance',
        notes: notes.trim(),
        recordInFinance
      });

      setAmount('');
      setNotes('');
      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Error recording advance');
    } finally {
      setLoading(false);
    }
  };

  const memberOptions = members.map(m => ({
    label: `${m.name} (${m.employeeId} • ${m.role})`,
    value: m._id
  }));

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Give Staff Advance"
      subtitle="Record advance payment given to staff member before monthly salary"
      size="md"
      onSubmit={handleSubmit}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, width: '100%' }}>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Recording...' : 'Give Advance'}
          </button>
        </div>
      }
    >
      {error && <div className="alert alert-danger" style={{ marginBottom: 14 }}>{error}</div>}

      <div className="form-group">
        <label className="form-label">Select Team Member <span style={{ color: 'var(--color-danger)' }}>*</span></label>
        <CustomDropdown
          options={memberOptions}
          value={memberId}
          onChange={(opt) => setMemberId(opt.value)}
          placeholder="Choose staff member"
        />
      </div>

      {selectedMember && (
        <div
          style={{
            padding: '10px 14px',
            marginBottom: 16,
            borderRadius: 8,
            background: 'var(--color-surface-muted)',
            border: '1px solid var(--color-border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 13
          }}
        >
          <div>
            <span style={{ color: 'var(--color-text-secondary)', display: 'block' }}>Base Salary:</span>
            <strong>{rupees(selectedMember.baseSalary)} ({selectedMember.salaryType})</strong>
          </div>
          <div>
            <span style={{ color: 'var(--color-text-secondary)', display: 'block' }}>Previous Pending Advance:</span>
            <strong style={{ color: selectedMember.pendingAdvance > 0 ? 'var(--color-danger-text)' : 'var(--color-success-text)', fontSize: 15 }}>
              {rupees(selectedMember.pendingAdvance || 0)}
            </strong>
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        <div className="form-group">
          <label className="form-label">Advance Amount (₹) <span style={{ color: 'var(--color-danger)' }}>*</span></label>
          <input
            type="number"
            className="form-control"
            placeholder="e.g. 2000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            min="1"
            step="1"
            required
            autoFocus
          />
        </div>

        <div className="form-group">
          <label className="form-label">Advance Date</label>
          <CustomDatePicker
            value={advanceDate}
            onChange={setAdvanceDate}
          />
        </div>

        <div className="form-group">
          <label className="form-label">Paid From (Account)</label>
          <CustomDropdown
            options={ACCOUNTS.map(a => ({ label: a, value: a }))}
            value={paidFrom}
            onChange={(opt) => {
              setPaidFrom(opt.value);
              if (opt.value === 'Cash') setPaymentMode('Cash');
              else setPaymentMode('Bank Transfer');
            }}
          />
        </div>

        <div className="form-group">
          <label className="form-label">Payment Mode</label>
          <CustomDropdown
            options={PAYMENT_MODES.map(m => ({ label: m, value: m }))}
            value={paymentMode}
            onChange={(opt) => setPaymentMode(opt.value)}
          />
        </div>
      </div>

      <div className="form-group" style={{ marginTop: 12 }}>
        <label className="form-label">Reason / Purpose</label>
        <input
          type="text"
          className="form-control"
          placeholder="e.g. Personal expenses, Medical, Festival, Ration..."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </div>

      <div className="form-group">
        <label className="form-label">Notes (Optional)</label>
        <input
          type="text"
          className="form-control"
          placeholder="Any notes..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <div style={{ marginTop: 14, paddingTop: 10, borderTop: '1px solid var(--color-border)' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={recordInFinance}
            onChange={(e) => setRecordInFinance(e.target.checked)}
          />
          <span>Also record in Payment & Finance (deducts from {paidFrom} account balance)</span>
        </label>
      </div>
    </Modal>
  );
};

// ==============================================================
// 3. PAY SALARY MODAL
// ==============================================================
export const PaySalaryModal = ({ isOpen, onClose, payroll, onSaved }) => {
  const [payAmount, setPayAmount] = useState('');
  const [paidFrom, setPaidFrom] = useState('Cash');
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [recordInFinance, setRecordInFinance] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (payroll) {
      setPayAmount(payroll.balanceDue != null ? payroll.balanceDue : '');
      setPaidFrom('Cash');
      setPaymentMode('Cash');
      setReference('');
      setNotes('');
      setError('');
    }
  }, [payroll, isOpen]);

  if (!payroll) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numAmount = Number(payAmount);
    if (!numAmount || numAmount <= 0) {
      setError('Please enter a valid payment amount');
      return;
    }
    if (numAmount > (payroll.balanceDue || 0) + 0.01) {
      setError(`Amount cannot exceed balance due ${rupees(payroll.balanceDue)}`);
      return;
    }

    setLoading(true);
    setError('');

    try {
      await axios.post(`${TEAM_API}/payroll/${payroll._id}/pay`, {
        amount: numAmount,
        paidFrom,
        paymentMode,
        reference: reference.trim(),
        notes: notes.trim(),
        recordInFinance
      });

      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Error processing salary payment');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Pay Salary - ${payroll.member?.name}`}
      subtitle={`Month: ${payroll.monthLabel || payroll.month} • ${payroll.member?.role || 'Staff'}`}
      size="md"
      onSubmit={handleSubmit}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, width: '100%' }}>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Processing...' : `Pay ${rupees(payAmount || 0)}`}
          </button>
        </div>
      }
    >
      {error && <div className="alert alert-danger" style={{ marginBottom: 14 }}>{error}</div>}

      <div
        style={{
          background: 'var(--color-surface-muted)',
          border: '1px solid var(--color-border)',
          borderRadius: 8,
          padding: '12px 14px',
          marginBottom: 16
        }}
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, textAlign: 'center', fontSize: 13 }}>
          <div>
            <span style={{ color: 'var(--color-text-secondary)', display: 'block' }}>Gross Salary</span>
            <strong>{rupees(payroll.grossEarned)}</strong>
          </div>
          <div>
            <span style={{ color: 'var(--color-text-secondary)', display: 'block' }}>Advance Deducted</span>
            <strong style={{ color: 'var(--color-danger-text)' }}>-{rupees(payroll.advanceDeducted)}</strong>
          </div>
          <div>
            <span style={{ color: 'var(--color-text-secondary)', display: 'block' }}>Already Paid</span>
            <strong style={{ color: 'var(--color-success-text)' }}>{rupees(payroll.amountPaid)}</strong>
          </div>
          <div>
            <span style={{ color: 'var(--color-text-secondary)', display: 'block' }}>Remaining Balance</span>
            <strong style={{ color: '#d97706', fontSize: 15 }}>{rupees(payroll.balanceDue)}</strong>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        <div className="form-group">
          <label className="form-label">Payment Amount (₹) <span style={{ color: 'var(--color-danger)' }}>*</span></label>
          <input
            type="number"
            className="form-control"
            value={payAmount}
            onChange={(e) => setPayAmount(e.target.value)}
            min="1"
            max={payroll.balanceDue}
            step="1"
            required
            autoFocus
          />
          <small style={{ color: 'var(--color-text-muted)', marginTop: 3, display: 'block' }}>
            Pay full or partial salary
          </small>
        </div>

        <div className="form-group">
          <label className="form-label">Paid From (Account)</label>
          <CustomDropdown
            options={ACCOUNTS.map(a => ({ label: a, value: a }))}
            value={paidFrom}
            onChange={(opt) => {
              setPaidFrom(opt.value);
              if (opt.value === 'Cash') setPaymentMode('Cash');
              else setPaymentMode('Bank Transfer');
            }}
          />
        </div>

        <div className="form-group">
          <label className="form-label">Payment Mode</label>
          <CustomDropdown
            options={PAYMENT_MODES.map(m => ({ label: m, value: m }))}
            value={paymentMode}
            onChange={(opt) => setPaymentMode(opt.value)}
          />
        </div>

        <div className="form-group">
          <label className="form-label">Reference / UTR / Cheque</label>
          <input
            type="text"
            className="form-control"
            placeholder="UPI Ref / Cheque No"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        </div>
      </div>

      <div className="form-group" style={{ marginTop: 10 }}>
        <label className="form-label">Notes</label>
        <input
          type="text"
          className="form-control"
          placeholder="Payment remarks..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <div style={{ marginTop: 14, paddingTop: 10, borderTop: '1px solid var(--color-border)' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={recordInFinance}
            onChange={(e) => setRecordInFinance(e.target.checked)}
          />
          <span>Also log in Payment & Finance (reduces {paidFrom} account balance)</span>
        </label>
      </div>
    </Modal>
  );
};

// ==============================================================
// 4. ADJUST PAYROLL MODAL
// ==============================================================
export const AdjustPayrollModal = ({ isOpen, onClose, payroll, onSaved }) => {
  const [grossEarned, setGrossEarned] = useState(0);
  const [bonus, setBonus] = useState(0);
  const [overtimePay, setOvertimePay] = useState(0);
  const [advanceDeducted, setAdvanceDeducted] = useState(0);
  const [otherDeductions, setOtherDeductions] = useState(0);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (payroll) {
      setGrossEarned(payroll.grossEarned !== undefined ? payroll.grossEarned : (payroll.baseSalary || 0));
      setBonus(payroll.bonus || 0);
      setOvertimePay(payroll.overtimePay || 0);
      setAdvanceDeducted(payroll.advanceDeducted || 0);
      setOtherDeductions(payroll.otherDeductions || 0);
      setNotes(payroll.notes || '');
      setError('');
    }
  }, [payroll, isOpen]);

  if (!payroll) return null;

  const computedNet = Math.max(0, Number(grossEarned || 0) + Number(bonus || 0) + Number(overtimePay || 0) - Number(advanceDeducted || 0) - Number(otherDeductions || 0));
  const computedBalance = Math.max(0, computedNet - (payroll.amountPaid || 0));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await axios.put(`${TEAM_API}/payroll/${payroll._id}/adjustment`, {
        grossEarned: Number(grossEarned) || 0,
        bonus: Number(bonus) || 0,
        overtimePay: Number(overtimePay) || 0,
        advanceDeducted: Number(advanceDeducted) || 0,
        otherDeductions: Number(otherDeductions) || 0,
        notes: notes.trim()
      });

      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Error updating adjustments');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Adjust Payroll - ${payroll.member?.name}`}
      subtitle={`Month: ${payroll.monthLabel || payroll.month} • Net: ${rupees(computedNet)}`}
      size="md"
      onSubmit={handleSubmit}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, width: '100%' }}>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Saving...' : 'Save Adjustments'}
          </button>
        </div>
      }
    >
      {error && <div className="alert alert-danger" style={{ marginBottom: 14 }}>{error}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        <div className="form-group">
          <label className="form-label">Gross Salary (₹)</label>
          <input
            type="number"
            className="form-control"
            placeholder="0"
            value={grossEarned}
            onChange={(e) => setGrossEarned(e.target.value)}
            min="0"
          />
          <small style={{ color: 'var(--color-text-muted)' }}>
            Enter the salary amount before advances and other adjustments.
          </small>
        </div>

        <div className="form-group">
          <label className="form-label">Advance Deducted (- ₹)</label>
          <input
            type="number"
            className="form-control"
            placeholder="0"
            value={advanceDeducted}
            onChange={(e) => setAdvanceDeducted(e.target.value)}
            min="0"
          />
          <small style={{ color: 'var(--color-text-muted)' }}>
            Deducted from previous advances
          </small>
        </div>

        <div className="form-group">
          <label className="form-label">Leave / Other Deductions (- ₹)</label>
          <input
            type="number"
            className="form-control"
            placeholder="0"
            value={otherDeductions}
            onChange={(e) => setOtherDeductions(e.target.value)}
            min="0"
          />
          <small style={{ color: 'var(--color-text-muted)' }}>
            Manual deduction for leave / half-day
          </small>
        </div>

        <div className="form-group">
          <label className="form-label">Bonus / Allowance (+ ₹)</label>
          <input
            type="number"
            className="form-control"
            placeholder="0"
            value={bonus}
            onChange={(e) => setBonus(e.target.value)}
            min="0"
          />
        </div>

        <div className="form-group" style={{ gridColumn: 'span 2' }}>
          <label className="form-label">Overtime Pay (+ ₹)</label>
          <input
            type="number"
            className="form-control"
            placeholder="0"
            value={overtimePay}
            onChange={(e) => setOvertimePay(e.target.value)}
            min="0"
          />
        </div>
      </div>

      <div className="form-group" style={{ marginTop: 12 }}>
        <label className="form-label">Remarks / Notes</label>
        <input
          type="text"
          className="form-control"
          placeholder="Adjustment remarks..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <div
        style={{
          marginTop: 16,
          padding: '12px 14px',
          background: 'var(--color-surface-muted)',
          borderRadius: 8,
          border: '1px solid var(--color-border)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}
      >
        <div>
          <span style={{ fontSize: 13, color: 'var(--color-text-secondary)', display: 'block' }}>Net Payable:</span>
          <strong style={{ fontSize: 16 }}>{rupees(computedNet)}</strong>
        </div>
        <div>
          <span style={{ fontSize: 13, color: 'var(--color-text-secondary)', display: 'block' }}>Remaining Balance:</span>
          <strong style={{ fontSize: 16, color: computedBalance > 0 ? '#d97706' : 'var(--color-success-text)' }}>
            {rupees(computedBalance)}
          </strong>
        </div>
      </div>
    </Modal>
  );
};

// ==============================================================
// 5. PAYSLIP / SALARY VOUCHER MODAL
// ==============================================================
export const PayslipModal = ({ isOpen, onClose, payroll }) => {
  if (!payroll) return null;

  const handlePrint = () => {
    window.print();
  };

  const m = payroll.member || {};

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Salary Payslip / Voucher"
      subtitle={`Voucher No: ${payroll.payrollId}`}
      size="md"
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
          <button type="button" className="btn-outline" onClick={handlePrint}>
            <Printer size={16} /> Print Payslip
          </button>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      }
    >
      <div id="printable-payslip" style={{ padding: '8px 4px' }}>
        <div style={{ textAlign: 'center', borderBottom: '2px solid var(--color-border)', paddingBottom: 12, marginBottom: 14 }}>
          <h2 style={{ margin: '0 0 4px 0', fontSize: 20, color: 'var(--color-primary)' }}>RAVANI MURMURA</h2>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-secondary)' }}>
            Staff Salary Slip • {payroll.monthLabel || payroll.month}
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, fontSize: 13, marginBottom: 16 }}>
          <div>
            <span style={{ color: 'var(--color-text-secondary)' }}>Employee Name: </span>
            <strong>{m.name || '-'}</strong>
          </div>
          <div>
            <span style={{ color: 'var(--color-text-secondary)' }}>Staff ID: </span>
            <strong>{m.employeeId || '-'}</strong>
          </div>
          <div>
            <span style={{ color: 'var(--color-text-secondary)' }}>Role / Dept: </span>
            <strong>{m.role || '-'} ({m.department || 'General'})</strong>
          </div>
          <div>
            <span style={{ color: 'var(--color-text-secondary)' }}>Wage Structure: </span>
            <strong>{payroll.salaryType} ({rupees(payroll.baseSalary)})</strong>
          </div>
          <div>
            <span style={{ color: 'var(--color-text-secondary)' }}>Attendance: </span>
            <strong>{payroll.presentDays} / {payroll.totalDaysInMonth} days</strong>
          </div>
          <div>
            <span style={{ color: 'var(--color-text-secondary)' }}>Payment Status: </span>
            <span className={`badge ${payroll.status === 'Paid' ? 'badge-success' : payroll.status === 'Partial' ? 'badge-warning' : 'badge-danger'}`}>
              {payroll.status}
            </span>
          </div>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, marginBottom: 16 }}>
          <thead>
            <tr style={{ background: 'var(--color-surface-muted)', borderBottom: '1px solid var(--color-border)' }}>
              <th style={{ textAlign: 'left', padding: '8px 10px' }}>Earnings / Allowances</th>
              <th style={{ textAlign: 'right', padding: '8px 10px' }}>Amount (₹)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ padding: '6px 10px', borderBottom: '1px solid var(--color-border)' }}>Gross Earned Salary</td>
              <td style={{ textAlign: 'right', padding: '6px 10px', borderBottom: '1px solid var(--color-border)' }}>
                {money(payroll.grossEarned)}
              </td>
            </tr>
            {payroll.bonus > 0 && (
              <tr>
                <td style={{ padding: '6px 10px', borderBottom: '1px solid var(--color-border)' }}>Bonus / Incentive</td>
                <td style={{ textAlign: 'right', padding: '6px 10px', borderBottom: '1px solid var(--color-border)' }}>
                  +{money(payroll.bonus)}
                </td>
              </tr>
            )}
            {payroll.overtimePay > 0 && (
              <tr>
                <td style={{ padding: '6px 10px', borderBottom: '1px solid var(--color-border)' }}>Overtime Pay</td>
                <td style={{ textAlign: 'right', padding: '6px 10px', borderBottom: '1px solid var(--color-border)' }}>
                  +{money(payroll.overtimePay)}
                </td>
              </tr>
            )}
            <tr style={{ background: 'var(--color-surface-muted)' }}>
              <th style={{ textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid var(--color-border)' }}>
                Deductions
              </th>
              <th style={{ textAlign: 'right', padding: '8px 10px', borderBottom: '1px solid var(--color-border)' }}></th>
            </tr>
            {payroll.advanceDeducted > 0 && (
              <tr>
                <td style={{ padding: '6px 10px', borderBottom: '1px solid var(--color-border)', color: 'var(--color-danger-text)' }}>
                  Advance Deducted
                </td>
                <td style={{ textAlign: 'right', padding: '6px 10px', borderBottom: '1px solid var(--color-border)', color: 'var(--color-danger-text)' }}>
                  -{money(payroll.advanceDeducted)}
                </td>
              </tr>
            )}
            {payroll.otherDeductions > 0 && (
              <tr>
                <td style={{ padding: '6px 10px', borderBottom: '1px solid var(--color-border)' }}>Other Deductions</td>
                <td style={{ textAlign: 'right', padding: '6px 10px', borderBottom: '1px solid var(--color-border)' }}>
                  -{money(payroll.otherDeductions)}
                </td>
              </tr>
            )}
            <tr style={{ fontWeight: 600, fontSize: 14 }}>
              <td style={{ padding: '8px 10px', borderTop: '2px solid var(--color-border)' }}>Net Payable Salary</td>
              <td style={{ textAlign: 'right', padding: '8px 10px', borderTop: '2px solid var(--color-border)' }}>
                {money(payroll.netPayable)}
              </td>
            </tr>
            <tr>
              <td style={{ padding: '6px 10px', color: 'var(--color-success-text)' }}>Amount Paid</td>
              <td style={{ textAlign: 'right', padding: '6px 10px', color: 'var(--color-success-text)', fontWeight: 600 }}>
                {money(payroll.amountPaid)}
              </td>
            </tr>
            <tr style={{ background: '#fef3c7', fontWeight: 700, fontSize: 14, color: '#92400e' }}>
              <td style={{ padding: '8px 10px', borderRadius: '4px 0 0 4px' }}>Remaining Salary Balance</td>
              <td style={{ textAlign: 'right', padding: '8px 10px', borderRadius: '0 4px 4px 0' }}>
                {rupees(payroll.balanceDue)}
              </td>
            </tr>
          </tbody>
        </table>

        {payroll.payments && payroll.payments.length > 0 && (
          <div style={{ marginTop: 12, fontSize: 12 }}>
            <span style={{ color: 'var(--color-text-secondary)', fontWeight: 600 }}>Payment History:</span>
            <ul style={{ margin: '4px 0 0 0', paddingLeft: 16 }}>
              {payroll.payments.map((p, idx) => (
                <li key={idx}>
                  {fmtDate(p.paymentDate)}: {rupees(p.amount)} paid via {p.paidFrom} ({p.paymentMode})
                  {p.reference ? ` [Ref: ${p.reference}]` : ''}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 32, paddingTop: 16, borderTop: '1px dashed var(--color-border)', fontSize: 12, color: 'var(--color-text-secondary)' }}>
          <div>Employer Signature</div>
          <div>Employee Signature</div>
        </div>
      </div>
    </Modal>
  );
};

// ==============================================================
// 6. QUICK MARK ATTENDANCE POPUP MODAL
// ==============================================================
export const MarkAttendanceModal = ({
  isOpen,
  onClose,
  member,
  dateStr,
  initialStatus = 'Present',
  initialOT = 0,
  initialNotes = '',
  onSaved
}) => {
  const [status, setStatus] = useState(initialStatus || 'Present');
  const [ot, setOt] = useState(initialOT || '');
  const [notes, setNotes] = useState(initialNotes || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setStatus(initialStatus || 'Present');
    setOt(initialOT || '');
    setNotes(initialNotes || '');
    setError('');
  }, [isOpen, initialStatus, initialOT, initialNotes]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!member?._id && !member?.memberId) {
      setError('Member details missing');
      return;
    }
    const memberId = member._id || member.memberId;
    setLoading(true);
    setError('');

    try {
      await axios.post(`${TEAM_API}/attendance/mark`, {
        memberId,
        dateStr,
        status,
        overtimeHours: Number(ot) || 0,
        notes: notes ? notes.trim() : ''
      });
      if (onSaved) onSaved({ memberId, dateStr, status, overtimeHours: Number(ot) || 0, notes });
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Error marking attendance');
    } finally {
      setLoading(false);
    }
  };

  const initial = member?.name ? member.name.trim().charAt(0).toUpperCase() : '?';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Mark Attendance"
      subtitle={`Record attendance for ${dateStr ? fmtDate(dateStr) : 'selected date'}`}
      size="md"
      onSubmit={handleSubmit}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, width: '100%' }}>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={loading} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Check size={16} /> {loading ? 'Saving...' : 'Confirm & Save Attendance'}
          </button>
        </div>
      }
    >
      {error && <div className="alert alert-danger" style={{ marginBottom: 14 }}>{error}</div>}

      {/* Member Info Card */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', background: '#f8fafc', borderRadius: 10, border: '1px solid #e2e8f0', marginBottom: 18 }}>
        <div className="team-avatar" style={{ width: 44, height: 44, fontSize: 16 }}>
          {initial}
        </div>
        <div>
          <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a' }}>{member?.name}</div>
          <div style={{ fontSize: 12, color: '#64748b', display: 'flex', gap: 8, marginTop: 2 }}>
            <span className="team-tag-pill">{member?.employeeId}</span>
            <span>{member?.role || 'Staff'}</span>
            <span>• Date: <strong style={{ color: '#0f172a' }}>{dateStr ? fmtDate(dateStr) : '-'}</strong></span>
          </div>
        </div>
      </div>

      {/* Status Choice */}
      <div className="form-group">
        <label className="form-label" style={{ marginBottom: 8 }}>Select Attendance Status</label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
          {/* Present */}
          <div
            onClick={() => setStatus('Present')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '12px 14px',
              borderRadius: 8,
              border: status === 'Present' ? '2px solid #10b981' : '1px solid #cbd5e1',
              background: status === 'Present' ? '#ecfdf5' : '#ffffff',
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            <div className="badge-letter letter-P" style={{ margin: 0, width: 28, height: 28, fontSize: 13 }}>P</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 13, color: status === 'Present' ? '#047857' : '#1e293b' }}>Present (P)</div>
              <div style={{ fontSize: 11, color: '#64748b' }}>Full Day</div>
            </div>
          </div>

          {/* Half Day */}
          <div
            onClick={() => setStatus('Half Day')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '12px 14px',
              borderRadius: 8,
              border: status === 'Half Day' ? '2px solid #f59e0b' : '1px solid #cbd5e1',
              background: status === 'Half Day' ? '#fffbeb' : '#ffffff',
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            <div className="badge-letter letter-H" style={{ margin: 0, width: 28, height: 28, fontSize: 13 }}>H</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 13, color: status === 'Half Day' ? '#b45309' : '#1e293b' }}>Half Day (H)</div>
              <div style={{ fontSize: 11, color: '#64748b' }}>Half Day</div>
            </div>
          </div>

          {/* Absent */}
          <div
            onClick={() => setStatus('Absent')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '12px 14px',
              borderRadius: 8,
              border: status === 'Absent' ? '2px solid #ef4444' : '1px solid #cbd5e1',
              background: status === 'Absent' ? '#fef2f2' : '#ffffff',
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            <div className="badge-letter letter-A" style={{ margin: 0, width: 28, height: 28, fontSize: 13 }}>A</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 13, color: status === 'Absent' ? '#b91c1c' : '#1e293b' }}>Absent (A)</div>
              <div style={{ fontSize: 11, color: '#64748b' }}>Absent</div>
            </div>
          </div>

          {/* Paid Leave */}
          <div
            onClick={() => setStatus('Paid Leave')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '12px 14px',
              borderRadius: 8,
              border: status === 'Paid Leave' ? '2px solid #0284c7' : '1px solid #cbd5e1',
              background: status === 'Paid Leave' ? '#f0f9ff' : '#ffffff',
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            <div className="badge-letter letter-L" style={{ margin: 0, width: 28, height: 28, fontSize: 13 }}>L</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 13, color: status === 'Paid Leave' ? '#0369a1' : '#1e293b' }}>Paid Leave (L)</div>
              <div style={{ fontSize: 11, color: '#64748b' }}>Paid Leave</div>
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 14 }}>
        <div className="form-group">
          <label className="form-label">Overtime Hours</label>
          <div className="att-ot-container" style={{ width: '100%' }}>
            <input
              type="number"
              placeholder="0"
              value={ot}
              onChange={(e) => setOt(e.target.value)}
              min="0"
              step="0.5"
            />
            <span className="att-ot-unit">hrs</span>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Notes / Remarks</label>
          <input
            type="text"
            className="form-control"
            placeholder="e.g. Late arrival, extra shift..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </div>
    </Modal>
  );
};

// ==============================================================
// 7. MEMBER ATTENDANCE CALENDAR MODAL
// ==============================================================
export const MemberAttendanceCalendarModal = ({
  isOpen,
  onClose,
  member,
  onChanged
}) => {
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [calendarData, setCalendarData] = useState(null);
  const [loading, setLoading] = useState(false);

  // Quick mark popup from calendar click
  const [markModalOpen, setMarkModalOpen] = useState(false);
  const [selectedDateForMark, setSelectedDateForMark] = useState('');
  const [initialStatusForMark, setInitialStatusForMark] = useState('Present');
  const [initialOTForMark, setInitialOTForMark] = useState(0);
  const [initialNotesForMark, setInitialNotesForMark] = useState('');

  const loadCalendar = async () => {
    if (!member?._id && !member?.memberId) return;
    const memberId = member._id || member.memberId;
    setLoading(true);
    try {
      const res = await axios.get(`${TEAM_API}/attendance/member/${memberId}?month=${month}`);
      setCalendarData(res.data);
    } catch (err) {
      console.error('Error loading calendar:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && (member?._id || member?.memberId)) {
      loadCalendar();
    }
  }, [isOpen, member, month]);

  const shiftMonth = (delta) => {
    const [y, m] = month.split('-').map(Number);
    const date = new Date(y, m - 1 + delta, 1);
    const nextMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    setMonth(nextMonth);
  };

  const handleDayClick = (dayNum) => {
    const dateStr = `${month}-${String(dayNum).padStart(2, '0')}`;
    const rec = calendarData?.records?.[dateStr];
    setSelectedDateForMark(dateStr);
    setInitialStatusForMark(rec?.status || 'Present');
    setInitialOTForMark(rec?.overtimeHours || 0);
    setInitialNotesForMark(rec?.notes || '');
    setMarkModalOpen(true);
  };

  if (!isOpen) return null;

  const [year, mNum] = month.split('-').map(Number);
  const firstDayIndex = new Date(year, mNum - 1, 1).getDay(); // 0 is Sunday
  const daysInMonth = new Date(year, mNum, 0).getDate();
  const summary = calendarData?.summary || { present: 0, halfDay: 0, absent: 0, paidLeave: 0, totalDayValue: 0, totalOT: 0 };
  const records = calendarData?.records || {};

  const todayStr = ymd(new Date());
  const initial = member?.name ? member.name.trim().charAt(0).toUpperCase() : '?';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Attendance Calendar — ${member?.name || 'Staff'}`}
      subtitle="Click any date on the calendar to mark or update attendance"
      size="lg"
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', width: '100%' }}>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      }
    >
      {/* Member Header and Month Navigation */}
      <div className="att-cal-header-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="team-avatar" style={{ width: 44, height: 44, fontSize: 16 }}>
            {initial}
          </div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a' }}>{member?.name}</div>
            <div style={{ fontSize: 12, color: '#64748b', display: 'flex', gap: 8, marginTop: 2 }}>
              <span className="team-tag-pill">{member?.employeeId}</span>
              <span>{member?.role || 'Staff'}</span>
              <span>• Salary: {rupees(member?.baseSalary || 0)} ({member?.salaryType || 'Monthly'})</span>
            </div>
          </div>
        </div>

        {/* Month Picker Navigation */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button type="button" className="btn-icon" onClick={() => shiftMonth(-1)} title="Previous Month">
            <ChevronLeft size={18} />
          </button>
          <input
            type="month"
            className="form-control"
            style={{ width: 160, fontWeight: 700, fontSize: 13 }}
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
          <button type="button" className="btn-icon" onClick={() => shiftMonth(1)} title="Next Month">
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {/* Monthly Summary Chips */}
      <div className="att-cal-summary-pills">
        <span className="att-cal-pill" style={{ background: '#ecfdf5', color: '#047857', borderColor: '#a7f3d0' }}>
          <span className="badge-letter letter-P" style={{ width: 20, height: 20, fontSize: 11, margin: 0 }}>P</span>
          Present: {summary.present}
        </span>
        <span className="att-cal-pill" style={{ background: '#fffbeb', color: '#b45309', borderColor: '#fde68a' }}>
          <span className="badge-letter letter-H" style={{ width: 20, height: 20, fontSize: 11, margin: 0 }}>H</span>
          Half Day: {summary.halfDay}
        </span>
        <span className="att-cal-pill" style={{ background: '#fef2f2', color: '#b91c1c', borderColor: '#fecaca' }}>
          <span className="badge-letter letter-A" style={{ width: 20, height: 20, fontSize: 11, margin: 0 }}>A</span>
          Absent: {summary.absent}
        </span>
        <span className="att-cal-pill" style={{ background: '#f0f9ff', color: '#0369a1', borderColor: '#bae6fd' }}>
          <span className="badge-letter letter-L" style={{ width: 20, height: 20, fontSize: 11, margin: 0 }}>L</span>
          Paid Leave: {summary.paidLeave}
        </span>
        <span className="att-cal-pill" style={{ background: '#f8fafc', color: '#0f172a', fontWeight: 800 }}>
          Counted Days: {summary.totalDayValue} days
        </span>
        {summary.totalOT > 0 && (
          <span className="att-cal-pill" style={{ background: '#fffbeb', color: '#d97706' }}>
            Overtime: {summary.totalOT} hrs
          </span>
        )}
      </div>

      {/* Calendar Grid */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '48px 0', color: '#64748b' }}>
          Loading calendar...
        </div>
      ) : (
        <div style={{ background: '#f8fafc', padding: 14, borderRadius: 12, border: '1px solid #e2e8f0' }}>
          {/* Weekday headers */}
          <div className="att-cal-grid" style={{ marginBottom: 6 }}>
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
              <div key={day} className="att-cal-weekday">{day}</div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="att-cal-grid">
            {/* Empty slots for days before 1st of month */}
            {Array.from({ length: firstDayIndex }).map((_, i) => (
              <div key={`empty-${i}`} className="att-cal-day-box is-empty"></div>
            ))}

            {/* Days in Month */}
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
              const dateStr = `${month}-${String(day).padStart(2, '0')}`;
              const rec = records[dateStr];
              const isToday = dateStr === todayStr;

              let letterClass = 'letter-empty';
              let letterText = '-';
              if (rec?.status === 'Present') {
                letterClass = 'letter-P';
                letterText = 'P';
              } else if (rec?.status === 'Half Day') {
                letterClass = 'letter-H';
                letterText = 'H';
              } else if (rec?.status === 'Absent') {
                letterClass = 'letter-A';
                letterText = 'A';
              } else if (rec?.status === 'Paid Leave') {
                letterClass = 'letter-L';
                letterText = 'L';
              }

              return (
                <div
                  key={day}
                  className={`att-cal-day-box ${isToday ? 'is-today' : ''}`}
                  onClick={() => handleDayClick(day)}
                  title={`Click to mark/edit attendance for ${dateStr}`}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                    <span className="att-cal-day-num">{day}</span>
                    {isToday && (
                      <span style={{ fontSize: 9, fontWeight: 700, color: '#dc2626', background: '#fee2e2', padding: '1px 4px', borderRadius: 3 }}>
                        Today
                      </span>
                    )}
                  </div>

                  {/* Big Capital Letter Indicator */}
                  <div className={`badge-letter ${letterClass}`}>
                    {letterText}
                  </div>

                  {/* Overtime Tag if recorded */}
                  {rec?.overtimeHours > 0 ? (
                    <span className="att-cal-ot-tag">+{rec.overtimeHours}h</span>
                  ) : (
                    <div style={{ height: 14 }}></div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Nested Mark Attendance Modal */}
      <MarkAttendanceModal
        isOpen={markModalOpen}
        onClose={() => setMarkModalOpen(false)}
        member={member}
        dateStr={selectedDateForMark}
        initialStatus={initialStatusForMark}
        initialOT={initialOTForMark}
        initialNotes={initialNotesForMark}
        onSaved={() => {
          loadCalendar();
          if (onChanged) onChanged();
        }}
      />
    </Modal>
  );
};

// ==============================================================
// 10. CONFIRM MARK ALL PRESENT MODAL
// ==============================================================
export const ConfirmMarkAllModal = ({ isOpen, onClose, dateStr, totalMembers, onConfirm, loading }) => {
  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Mark All Present"
      subtitle="Attendance confirmation"
      size="sm"
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, width: '100%' }}>
          <button
            type="button"
            className="btn-secondary"
            onClick={onClose}
            disabled={loading}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={onConfirm}
            disabled={loading}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: '#059669',
              borderColor: '#059669',
              fontWeight: 600
            }}
          >
            <Check size={16} /> {loading ? 'Marking All...' : 'Yes, Mark All Present'}
          </button>
        </div>
      }
    >
      <div style={{ textAlign: 'center', padding: '12px 6px 6px' }}>
        <div
          style={{
            width: 54,
            height: 54,
            borderRadius: '50%',
            background: '#ecfdf5',
            color: '#059669',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 14px',
            border: '2px solid #a7f3d0'
          }}
        >
          <CheckSquare size={26} />
        </div>
        <h3 style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', marginBottom: 8 }}>
          Are you sure?
        </h3>
        <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.5, margin: 0 }}>
          Do you want to mark all <strong>{totalMembers} active team members</strong> as <strong>Present</strong> for:
        </p>
        <div style={{
          marginTop: 10,
          padding: '6px 14px',
          background: '#f8fafc',
          borderRadius: 8,
          border: '1px solid #e2e8f0',
          display: 'inline-block',
          fontWeight: 700,
          color: '#0f172a',
          fontSize: 13
        }}>
          📅 {dateStr}
        </div>
        <p style={{ fontSize: 11, color: '#94a3b8', marginTop: 10, marginBottom: 0 }}>
          This will update and save their attendance records directly in the system.
        </p>
      </div>
    </Modal>
  );
};

