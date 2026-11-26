import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { DollarSign, RefreshCw, HandCoins, Edit3, Printer, CheckCircle, AlertCircle, Clock, ChevronLeft, ChevronRight, FileText, FileDown } from 'lucide-react';
import { Kpi } from '../../components/common/DashboardParts';
import { PaySalaryModal, AdjustPayrollModal, PayslipModal } from './TeamModals';
import { TEAM_API, rupees, money, currentMonthStr, formatMonthLabel, statusBadge } from './teamUtils';
import { generateMonthlyPayrollReport, generateSingleMemberPayslipPDF } from '../../utils/pdfGenerator';

const PayrollTab = ({ refreshKey, onChanged, onOpenReport }) => {
  const [month, setMonth] = useState(currentMonthStr());
  const [payrolls, setPayrolls] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  // Modals
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [slipModalOpen, setSlipModalOpen] = useState(false);
  const [activePayroll, setActivePayroll] = useState(null);

  const loadPayroll = async (autoCalc = true) => {
    setLoading(true);
    try {
      let res = await axios.get(`${TEAM_API}/payroll?month=${month}`);
      let list = res.data.payrolls || [];
      let sum = res.data.summary || {};

      // If no records yet for this month, auto-calculate so it's always ready automatically
      if (list.length === 0 && autoCalc) {
        try {
          await axios.post(`${TEAM_API}/payroll/calculate`, { month });
          res = await axios.get(`${TEAM_API}/payroll?month=${month}`);
          list = res.data.payrolls || [];
          sum = res.data.summary || {};
        } catch (calcErr) {
          console.warn('Auto-calculate payroll notice:', calcErr);
        }
      }

      setPayrolls(list);
      setSummary(sum);
    } catch (err) {
      console.error('Error fetching payroll:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayroll(true);
  }, [month, refreshKey]);

  // Background payroll recalculation helper
  const handleCalculatePayroll = async () => {
    setGenerating(true);
    try {
      await axios.post(`${TEAM_API}/payroll/calculate`, { month });
      loadPayroll(false);
      if (onChanged) onChanged();
    } catch (err) {
      console.error('Error recalculating payroll:', err);
    } finally {
      setGenerating(false);
    }
  };

  // Month navigation
  const shiftMonth = (delta) => {
    const [y, m] = month.split('-').map(Number);
    const date = new Date(y, m - 1 + delta, 1);
    const newMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    setMonth(newMonth);
  };

  const handleOpenPay = (p) => {
    setActivePayroll(p);
    setPayModalOpen(true);
  };

  const handleOpenAdjust = (p) => {
    setActivePayroll(p);
    setAdjustModalOpen(true);
  };

  const handleOpenSlip = (p) => {
    setActivePayroll(p);
    setSlipModalOpen(true);
  };

  return (
    <div className="team-tab-content">
      {/* Top Responsive KPI Cards */}
      <div className="kpi-grid">
        <Kpi
          color="var(--color-primary)"
          icon={DollarSign}
          label="Gross Salary"
          value={rupees(summary.totalGross || 0)}
          meta={`${summary.count || 0} Staff members`}
        />
        <Kpi
          color="#d97706"
          icon={RefreshCw}
          label="Advance Deducted"
          value={rupees(summary.totalAdvanceDeducted || 0)}
          meta="Deducted from salary"
        />
        <Kpi
          color="#2563eb"
          icon={HandCoins}
          label="Net Payable"
          value={rupees(summary.totalNetPayable || 0)}
          meta="Gross - Advance + Bonus"
        />
        <Kpi
          color="var(--color-success)"
          icon={CheckCircle}
          label="Total Salary Paid"
          value={rupees(summary.totalPaid || 0)}
          meta="Paid out so far"
        />
        <Kpi
          color={summary.totalBalanceDue > 0 ? 'var(--color-danger)' : 'var(--color-success)'}
          icon={AlertCircle}
          label="Remaining Balance"
          value={rupees(summary.totalBalanceDue || 0)}
          meta="Pending salary to pay"
        />
      </div>

      {/* Month Navigation & Action Bar */}
      <div className="card" style={{ padding: '14px 20px', marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          {/* Month Selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button type="button" className="btn-icon" onClick={() => shiftMonth(-1)} title="Previous Month">
              <ChevronLeft size={18} />
            </button>
            <input
              type="month"
              className="form-control"
              style={{ width: 160, fontWeight: 600 }}
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
            <button type="button" className="btn-icon" onClick={() => shiftMonth(1)} title="Next Month">
              <ChevronRight size={18} />
            </button>
            <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--color-text)' }}>
              {formatMonthLabel(month)}
            </span>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-outline"
              onClick={() => generateMonthlyPayrollReport({
                payrolls,
                month: formatMonthLabel(month),
                summary
              })}
              disabled={loading || !payrolls.length}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}
              title="Download Complete Monthly Payroll Statement PDF for all team members"
            >
              <FileDown size={16} /> Payroll Report PDF
            </button>
            {onOpenReport && (
              <button
                type="button"
                className="btn-outline"
                onClick={onOpenReport}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <FileText size={16} /> Advance & Salary Report
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Payroll Table */}
      <div className="team-table-card">
        <div className="team-table-card-header">
          <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a' }}>
            Monthly Payroll Statement — {formatMonthLabel(month)}
          </div>
          <div style={{ fontSize: 13, color: '#64748b' }}>
            Total <strong style={{ color: '#0f172a' }}>{payrolls.length}</strong> payroll records
          </div>
        </div>

        {loading ? (
          <div className="team-table-empty">
            Loading payroll for {formatMonthLabel(month)}...
          </div>
        ) : payrolls.length === 0 ? (
          <div className="team-table-empty">
            <Clock size={36} className="team-table-empty-icon" />
            <div style={{ fontSize: 15, fontWeight: 600, color: '#334155' }}>No payroll records for {formatMonthLabel(month)}</div>
            <div style={{ fontSize: 13, color: '#94a3b8', marginTop: 4 }}>
              Monthly salaries for active team members will appear automatically here.
            </div>
          </div>
        ) : (
          <div className="team-table-responsive">
            <table className="team-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Wage Structure</th>
                  <th>Attendance</th>
                  <th>Gross Salary</th>
                  <th>Bonus / OT</th>
                  <th>Advance Deducted</th>
                  <th>Net Payable</th>
                  <th>Paid Amount</th>
                  <th>Remaining Balance</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {payrolls.map(p => {
                  const m = p.member || {};
                  const initial = m.name ? m.name.trim().charAt(0).toUpperCase() : '?';
                  return (
                    <tr key={p._id}>
                      <td className="team-card-header-cell" data-label="Employee">
                        <div className="team-member-cell">
                          <div className="team-avatar">
                            {initial}
                          </div>
                          <div className="team-member-meta">
                            <span className="team-member-name">{m.name || 'Unknown'}</span>
                            <span className="team-member-sub">
                              <span className="team-tag-pill">{m.employeeId}</span>
                              {m.role && <span>• {m.role}</span>}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td data-label="Wage Structure">
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{rupees(p.baseSalary)}</div>
                        <span className="team-tag-pill" style={{ marginTop: 3 }}>
                          {p.salaryType}
                        </span>
                      </td>
                      <td data-label="Attendance">
                        <span className="team-metric-pill neutral" style={{ fontWeight: 700 }}>
                          <span style={{ color: '#dc2626' }}>{p.presentDays}</span>
                          <span style={{ color: '#64748b', fontWeight: 500 }}> / {p.totalDaysInMonth} days</span>
                        </span>
                        {p.halfDays > 0 && (
                          <div style={{ fontSize: 11, color: '#b45309', marginTop: 3, fontWeight: 500 }}>
                            {p.halfDays} half {p.halfDays === 1 ? 'day' : 'days'}
                          </div>
                        )}
                      </td>
                      <td data-label="Gross Salary">
                        <strong style={{ fontSize: 14, color: '#0f172a' }}>{rupees(p.grossEarned)}</strong>
                      </td>
                      <td data-label="Bonus / OT">
                        {(p.bonus > 0 || p.overtimePay > 0) ? (
                          <span className="team-metric-pill success">
                            +{rupees((p.bonus || 0) + (p.overtimePay || 0))}
                          </span>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>-</span>
                        )}
                      </td>
                      <td data-label="Advance Deducted">
                        {p.advanceDeducted > 0 ? (
                          <span className="team-metric-pill pending">
                            -{rupees(p.advanceDeducted)}
                          </span>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>-</span>
                        )}
                      </td>
                      <td data-label="Net Payable">
                        <strong style={{ fontSize: 15, color: '#0f172a' }}>{rupees(p.netPayable)}</strong>
                      </td>
                      <td data-label="Paid Amount">
                        <span style={{ fontWeight: 700, color: '#047857' }}>
                          {rupees(p.amountPaid)}
                        </span>
                      </td>
                      <td data-label="Remaining Balance">
                        {p.balanceDue > 0 ? (
                          <span className="team-metric-pill warning" style={{ fontWeight: 700 }}>
                            {rupees(p.balanceDue)} Due
                          </span>
                        ) : p.status === 'Paid' ? (
                          <span className="team-metric-pill success">
                            ₹0 (Paid)
                          </span>
                        ) : (
                          <span className="team-metric-pill neutral">
                            ₹0
                          </span>
                        )}
                      </td>
                      <td className="team-card-status-cell" data-label="Status">
                        <span className={`badge ${statusBadge(p.status)}`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="team-card-actions-cell" data-label="Actions" style={{ textAlign: 'right' }}>
                        <div className="action-btn-group" style={{ justifyContent: 'flex-end' }}>
                          {p.balanceDue > 0 && (
                            <button
                              type="button"
                              className="team-table-btn primary"
                              onClick={() => handleOpenPay(p)}
                              title="Pay Salary"
                            >
                              <HandCoins size={14} /> Pay Salary
                            </button>
                          )}
                          <button
                            type="button"
                            className="action-btn edit"
                            title="Adjust Salary / Deductions"
                            onClick={() => handleOpenAdjust(p)}
                          >
                            <Edit3 size={15} />
                          </button>
                          <button
                            type="button"
                            className="action-btn view"
                            title={`Download Salary Slip PDF for ${p.member?.name}`}
                            onClick={() => generateSingleMemberPayslipPDF(p)}
                          >
                            <FileDown size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pay Salary Modal */}
      <PaySalaryModal
        isOpen={payModalOpen}
        onClose={() => setPayModalOpen(false)}
        payroll={activePayroll}
        onSaved={() => {
          loadPayroll();
          if (onChanged) onChanged();
        }}
      />

      {/* Adjust Payroll Modal */}
      <AdjustPayrollModal
        isOpen={adjustModalOpen}
        onClose={() => setAdjustModalOpen(false)}
        payroll={activePayroll}
        onSaved={() => {
          loadPayroll();
          if (onChanged) onChanged();
        }}
      />

      {/* Payslip Modal */}
      <PayslipModal
        isOpen={slipModalOpen}
        onClose={() => setSlipModalOpen(false)}
        payroll={activePayroll}
      />
    </div>
  );
};

export default PayrollTab;
