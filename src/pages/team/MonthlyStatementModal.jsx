import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Calendar, Printer, FileText, ChevronLeft, ChevronRight, User, AlertCircle, CheckCircle, Wallet, ArrowDownRight, FileDown } from 'lucide-react';
import Modal from '../../components/common/Modal';
import CustomDropdown from '../../components/common/CustomDropdown';
import { TEAM_API, rupees, money, fmtDate, currentMonthStr, formatMonthLabel } from './teamUtils';
import { generateMonthlyPayrollReport } from '../../utils/pdfGenerator';

export const MonthlyStatementModal = ({ isOpen, onClose, refreshKey }) => {
  const [month, setMonth] = useState(currentMonthStr());
  const [memberId, setMemberId] = useState('All');
  const [members, setMembers] = useState([]);
  const [statementData, setStatementData] = useState({ statements: [], summary: {} });
  const [loading, setLoading] = useState(false);

  // Load active members for filter
  useEffect(() => {
    const fetchMembers = async () => {
      try {
        const res = await axios.get(`${TEAM_API}/members?status=Active`);
        setMembers(res.data.members || []);
      } catch (err) {
        console.error('Error fetching members for report:', err);
      }
    };
    if (isOpen) {
      fetchMembers();
    }
  }, [isOpen]);

  // Load monthly statement
  const loadStatement = async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      q.append('month', month);
      if (memberId && memberId !== 'All') {
        q.append('memberId', memberId);
      }
      const res = await axios.get(`${TEAM_API}/monthly-statement?${q.toString()}`);
      setStatementData(res.data);
    } catch (err) {
      console.error('Error loading statement report:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadStatement();
    }
  }, [isOpen, month, memberId, refreshKey]);

  const shiftMonth = (delta) => {
    const [y, m] = month.split('-').map(Number);
    const date = new Date(y, m - 1 + delta, 1);
    setMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);
  };

  const handlePrint = () => {
    window.print();
  };

  if (!isOpen) return null;

  const memberOptions = [
    { label: 'All Staff Members', value: 'All' },
    ...members.map(m => ({ label: `${m.name} (${m.employeeId})`, value: m._id }))
  ];

  const summary = statementData.summary || {};
  const statements = statementData.statements || [];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Monthly Advance & Salary Statement"
      subtitle={`Detailed report of advances taken and final remaining salary for ${formatMonthLabel(month)}`}
      size="xl"
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              className="btn-primary no-print"
              onClick={() => generateMonthlyPayrollReport({
                payrolls: statements.map(st => ({ member: st.member, ...st.salary })),
                month: formatMonthLabel(month),
                summary: {
                  totalGross: summary.totalGrossSalary,
                  totalAdvanceDeducted: summary.totalAdvanceDeducted,
                  totalNetPayable: (summary.totalGrossSalary || 0) - (summary.totalAdvanceDeducted || 0),
                  totalPaid: summary.totalPaidOut,
                  totalBalanceDue: summary.totalBalanceRemaining
                }
              })}
              disabled={loading || !statements.length}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <FileDown size={16} /> Download Statement PDF
            </button>
            <button type="button" className="btn-outline no-print" onClick={handlePrint} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Printer size={16} /> Print
            </button>
          </div>
          <button type="button" className="btn-secondary no-print" onClick={onClose}>
            Close
          </button>
        </div>
      }
    >
      {/* Filter and Month Controls */}
      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18, background: '#f8fafc', padding: 12, borderRadius: 8, border: '1px solid #e2e8f0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button type="button" className="btn-icon" onClick={() => shiftMonth(-1)} title="Previous Month">
            <ChevronLeft size={16} />
          </button>
          <input
            type="month"
            className="form-control"
            style={{ width: 160, fontWeight: 600 }}
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
          <button type="button" className="btn-icon" onClick={() => shiftMonth(1)} title="Next Month">
            <ChevronRight size={16} />
          </button>
          <span style={{ fontWeight: 600, fontSize: 14 }}>{formatMonthLabel(month)}</span>
        </div>

        <div style={{ width: 250 }}>
          <CustomDropdown
            options={memberOptions}
            value={memberId}
            onChange={(opt) => setMemberId(opt.value)}
            placeholder="Select Staff"
          />
        </div>
      </div>

      {/* Printable Report Wrapper */}
      <div id="printable-report">
        {/* Printable Header */}
        <div style={{ textAlign: 'center', borderBottom: '2px solid #dc2626', paddingBottom: 12, marginBottom: 16 }}>
          <h1 style={{ margin: '0 0 4px 0', fontSize: 22, color: '#dc2626', letterSpacing: 0.5 }}>RAVANI MURMURA</h1>
          <h3 style={{ margin: '0 0 4px 0', fontSize: 15, color: '#1e293b' }}>
            MONTHLY STAFF ADVANCE & SALARY STATEMENT
          </h3>
          <p style={{ margin: 0, fontSize: 12, color: '#64748b' }}>
            Period: <strong>{formatMonthLabel(month)}</strong> | Generated on: {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
          </p>
        </div>

        {/* Overview Stats Strip */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 20, textAlign: 'center' }}>
          <div style={{ padding: '10px 12px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
            <span style={{ fontSize: 11, color: '#64748b', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Total Advances Given</span>
            <strong style={{ fontSize: 16, color: '#d97706' }}>{rupees(summary.totalAdvancesGiven || 0)}</strong>
          </div>
          <div style={{ padding: '10px 12px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
            <span style={{ fontSize: 11, color: '#64748b', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Gross Salary</span>
            <strong style={{ fontSize: 16, color: '#0f172a' }}>{rupees(summary.totalGrossSalary || 0)}</strong>
          </div>
          <div style={{ padding: '10px 12px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
            <span style={{ fontSize: 11, color: '#64748b', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Advance Deducted</span>
            <strong style={{ fontSize: 16, color: '#dc2626' }}>-{rupees(summary.totalAdvanceDeducted || 0)}</strong>
          </div>
          <div style={{ padding: '10px 12px', background: '#fffbeb', borderRadius: 8, border: '1px solid #fde68a' }}>
            <span style={{ fontSize: 11, color: '#92400e', display: 'block', textTransform: 'uppercase', fontWeight: 700 }}>Total Remaining Balance</span>
            <strong style={{ fontSize: 17, color: '#b45309' }}>{rupees(summary.totalBalanceRemaining || 0)}</strong>
          </div>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: '#64748b' }}>
            Loading monthly statements...
          </div>
        ) : statements.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: '#64748b' }}>
            No records found for this period.
          </div>
        ) : (
          statements.map((st) => (
            <div key={st.member._id} className="statement-card">
              {/* Member Card Header */}
              <div className="statement-card-header">
                <div>
                  <strong style={{ fontSize: 15, color: '#0f172a' }}>{st.member.name}</strong>
                  <span style={{ fontSize: 12, color: '#64748b', marginLeft: 8 }}>
                    ({st.member.employeeId}) • {st.member.role} • {st.member.department}
                  </span>
                </div>
                <div style={{ fontSize: 13 }}>
                  <span style={{ color: '#64748b' }}>Base: </span>
                  <strong>{rupees(st.member.baseSalary)}</strong> ({st.member.salaryType})
                  <span style={{ color: '#64748b', marginLeft: 12 }}>Attendance: </span>
                  <strong>{st.attendance.presentDays} / {st.attendance.totalDays} days</strong>
                </div>
              </div>

              <div className="statement-card-body">
                {/* 1. Date-wise Advances List */}
                <div style={{ marginBottom: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <h4 style={{ margin: 0, fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.5, color: '#475569' }}>
                      Date-wise Advances Taken in {formatMonthLabel(month)}
                    </h4>
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#d97706' }}>
                      Total Advances: {rupees(st.totalMonthAdvances)}
                    </span>
                  </div>

                  {st.advances.length === 0 ? (
                    <div style={{ padding: '8px 12px', background: '#f8fafc', borderRadius: 6, fontSize: 12, color: '#64748b' }}>
                      No advances were taken by this employee in {formatMonthLabel(month)}.
                    </div>
                  ) : (
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                      <thead>
                        <tr style={{ background: '#f1f5f9', borderBottom: '1px solid #cbd5e1', textAlign: 'left' }}>
                          <th style={{ padding: '6px 10px' }}>Date</th>
                          <th style={{ padding: '6px 10px' }}>Advance ID</th>
                          <th style={{ padding: '6px 10px' }}>Amount</th>
                          <th style={{ padding: '6px 10px' }}>Paid From</th>
                          <th style={{ padding: '6px 10px' }}>Purpose / Reason</th>
                          <th style={{ padding: '6px 10px' }}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {st.advances.map((adv) => (
                          <tr key={adv._id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '6px 10px' }}>{fmtDate(adv.date)}</td>
                            <td style={{ padding: '6px 10px', fontWeight: 600 }}>{adv.advanceId}</td>
                            <td style={{ padding: '6px 10px', fontWeight: 600, color: '#d97706' }}>{rupees(adv.amount)}</td>
                            <td style={{ padding: '6px 10px' }}>{adv.paidFrom} ({adv.paymentMode})</td>
                            <td style={{ padding: '6px 10px' }}>{adv.reason || 'Advance'}</td>
                            <td style={{ padding: '6px 10px' }}>
                              <span className={`badge ${adv.status === 'Deducted' ? 'badge-success' : 'badge-warning'}`} style={{ fontSize: 11 }}>
                                {adv.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                {/* 2. Salary & Remaining Balance Summary */}
                <div>
                  <h4 style={{ margin: '0 0 8px 0', fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.5, color: '#475569' }}>
                    Salary & Remaining Balance (Month End)
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10, textAlign: 'center', fontSize: 12, marginBottom: 10 }}>
                    <div style={{ padding: '8px 10px', background: '#f8fafc', borderRadius: 6, border: '1px solid #e2e8f0' }}>
                      <span style={{ color: '#64748b', display: 'block' }}>Gross Earned</span>
                      <strong style={{ fontSize: 14 }}>{rupees(st.salary.grossEarned)}</strong>
                    </div>
                    <div style={{ padding: '8px 10px', background: '#f8fafc', borderRadius: 6, border: '1px solid #e2e8f0' }}>
                      <span style={{ color: '#64748b', display: 'block' }}>Advance Deducted</span>
                      <strong style={{ fontSize: 14, color: '#dc2626' }}>-{rupees(st.salary.advanceDeducted)}</strong>
                    </div>
                    <div style={{ padding: '8px 10px', background: '#f8fafc', borderRadius: 6, border: '1px solid #e2e8f0' }}>
                      <span style={{ color: '#64748b', display: 'block' }}>Net Payable</span>
                      <strong style={{ fontSize: 14, color: '#2563eb' }}>{rupees(st.salary.netPayable)}</strong>
                    </div>
                    <div style={{ padding: '8px 10px', background: '#f8fafc', borderRadius: 6, border: '1px solid #e2e8f0' }}>
                      <span style={{ color: '#64748b', display: 'block' }}>Salary Paid</span>
                      <strong style={{ fontSize: 14, color: '#16a34a' }}>{rupees(st.salary.amountPaid)}</strong>
                    </div>
                    <div style={{ padding: '8px 10px', background: '#fef3c7', borderRadius: 6, border: '1px solid #fde68a' }}>
                      <span style={{ color: '#92400e', display: 'block', fontWeight: 600 }}>Remaining Balance</span>
                      <strong style={{ fontSize: 15, color: '#b45309' }}>
                        {rupees(st.salary.balanceRemaining)}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}

        {/* Print Signatures */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 40, paddingTop: 16, borderTop: '1px dashed #cbd5e1', fontSize: 12, color: '#64748b' }}>
          <div>Authorized Signatory / Admin</div>
          <div>Employee Signature</div>
        </div>
      </div>
    </Modal>
  );
};
