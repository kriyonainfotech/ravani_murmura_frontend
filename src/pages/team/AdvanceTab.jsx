import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Wallet, PlusCircle, AlertCircle, CheckCircle, Search, Trash2, Calendar, User, ArrowDownRight, Layers, FileText, FileDown } from 'lucide-react';
import { Kpi } from '../../components/common/DashboardParts';
import CustomDropdown from '../../components/common/CustomDropdown';
import { GiveAdvanceModal } from './TeamModals';
import { TEAM_API, rupees, money, fmtDate, statusBadge } from './teamUtils';
import { generateStaffAdvanceReport, generateSingleMemberAdvancePDF } from '../../utils/pdfGenerator';

const AdvanceTab = ({ refreshKey, onChanged, onOpenReport }) => {
  const [subView, setSubView] = useState('balances'); // 'balances' | 'history'
  const [advances, setAdvances] = useState([]);
  const [balances, setBalances] = useState([]);
  const [summary, setSummary] = useState({ totalGiven: 0, totalDeducted: 0, pendingBalance: 0 });
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filterMember, setFilterMember] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');
  const [search, setSearch] = useState('');

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState('');

  // Load Advances list and summary
  const loadAdvances = async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (filterMember && filterMember !== 'All') q.append('memberId', filterMember);
      if (filterStatus && filterStatus !== 'All') q.append('status', filterStatus);

      const res = await axios.get(`${TEAM_API}/advances?${q.toString()}`);
      setAdvances(res.data.advances || []);
      setSummary(res.data.summary || {});
    } catch (err) {
      console.error('Error fetching advances:', err);
    } finally {
      setLoading(false);
    }
  };

  // Load Member Balances
  const loadBalances = async () => {
    try {
      const res = await axios.get(`${TEAM_API}/advances/balances`);
      setBalances(res.data.balances || []);
    } catch (err) {
      console.error('Error loading advance balances:', err);
    }
  };

  // Load Active Members for dropdowns
  const loadMembers = async () => {
    try {
      const res = await axios.get(`${TEAM_API}/members?status=Active`);
      setMembers(res.data.members || []);
    } catch (err) {
      console.error('Error loading members:', err);
    }
  };

  useEffect(() => {
    loadAdvances();
    loadBalances();
    loadMembers();
  }, [filterMember, filterStatus, refreshKey, subView]);

  const handleDeleteAdvance = async (advance) => {
    if (!window.confirm(`Are you sure you want to delete advance ${advance.advanceId} of ₹${advance.amount}?`)) return;

    try {
      await axios.delete(`${TEAM_API}/advances/${advance._id}`);
      loadAdvances();
      loadBalances();
      if (onChanged) onChanged();
    } catch (err) {
      alert(err.response?.data?.message || 'Error deleting advance');
    }
  };

  const handleOpenGiveAdvance = (mId = '') => {
    setSelectedMemberId(mId);
    setModalOpen(true);
  };

  const handleDownloadMemberAdvancePDF = async (member, totalGiven, totalDeducted, pendingBalance) => {
    try {
      const res = await axios.get(`${TEAM_API}/advances?memberId=${member._id}`);
      generateSingleMemberAdvancePDF({
        member,
        totalGiven,
        totalDeducted,
        pendingBalance,
        advances: res.data.advances || []
      });
    } catch (err) {
      console.error('Error fetching member advances for statement:', err);
      generateSingleMemberAdvancePDF({
        member,
        totalGiven,
        totalDeducted,
        pendingBalance,
        advances: []
      });
    }
  };

  // Filtered balances by search
  const filteredBalances = balances.filter(b => {
    if (!search) return true;
    const term = search.toLowerCase();
    return b.member?.name?.toLowerCase().includes(term) || b.member?.employeeId?.toLowerCase().includes(term);
  });

  return (
    <div className="team-tab-content">
      {/* Top Responsive KPI Cards */}
      <div className="kpi-grid">
        <Kpi
          color="#d97706"
          icon={ArrowDownRight}
          label="Total Advances Given"
          value={rupees(summary.totalGiven || 0)}
          meta="All-time advances"
        />
        <Kpi
          color="var(--color-danger)"
          icon={Wallet}
          label="Pending Advance Balance"
          value={rupees(summary.pendingBalance || 0)}
          meta="Yet to be deducted from salary"
        />
        <Kpi
          color="var(--color-success)"
          icon={CheckCircle}
          label="Settled Advances"
          value={rupees(summary.totalDeducted || 0)}
          meta="Deducted in salary payroll"
        />
      </div>

      {/* Action and Sub-Nav */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <div className="team-sub-nav">
          <button
            type="button"
            className={`team-sub-nav-btn ${subView === 'balances' ? 'active' : ''}`}
            onClick={() => setSubView('balances')}
          >
            <User size={14} /> Member-wise Balances
          </button>
          <button
            type="button"
            className={`team-sub-nav-btn ${subView === 'history' ? 'active' : ''}`}
            onClick={() => setSubView('history')}
          >
            <Layers size={14} /> Advance History
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-outline"
            onClick={() => generateStaffAdvanceReport({
              balances,
              summary,
              isHistory: subView === 'history',
              advances
            })}
            disabled={loading || (subView === 'balances' ? !balances.length : !advances.length)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}
            title="Download Staff Advance Report PDF for all members"
          >
            <FileDown size={16} /> Advance Report PDF
          </button>
          {onOpenReport && (
            <button
              type="button"
              className="btn-outline"
              onClick={onOpenReport}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <FileText size={16} /> Advance Statement
            </button>
          )}
          <button
            type="button"
            className="btn-primary"
            onClick={() => handleOpenGiveAdvance('')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <PlusCircle size={16} /> + Give Advance
          </button>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 1. MEMBER-WISE ADVANCE BALANCES */}
      {/* ========================================================= */}
      {subView === 'balances' && (
        <div className="team-table-card">
          <div className="team-table-card-header">
            <div style={{ position: 'relative', width: 300 }}>
              <Search size={16} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }} />
              <input
                type="text"
                className="form-control"
                style={{ paddingLeft: 32 }}
                placeholder="Search staff by name or ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div style={{ fontSize: 13, color: '#64748b' }}>
              Total <strong style={{ color: '#0f172a' }}>{filteredBalances.length}</strong> staff members
            </div>
          </div>

          <div className="team-table-responsive">
            <table className="team-table">
              <thead>
                <tr>
                  <th>Staff Member</th>
                  <th>Role & Dept</th>
                  <th>Base Salary</th>
                  <th>Total Advances Taken</th>
                  <th>Deducted in Salary</th>
                  <th>Pending Advance</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredBalances.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="team-table-empty">
                      No staff records found matching your search.
                    </td>
                  </tr>
                ) : (
                  filteredBalances.map(({ member, totalGiven, totalDeducted, pendingBalance, pendingCount }) => {
                    const initial = member.name ? member.name.trim().charAt(0).toUpperCase() : '?';
                    return (
                      <tr key={member._id}>
                        <td className="team-card-header-cell" data-label="Staff Member">
                          <div className="team-member-cell">
                            <div className="team-avatar">
                              {initial}
                            </div>
                            <div className="team-member-meta">
                              <span className="team-member-name">{member.name}</span>
                              <span className="team-member-sub">
                                <span className="team-tag-pill">{member.employeeId}</span>
                                {member.phone && <span>•  {member.phone}</span>}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td data-label="Role & Dept">
                          <div style={{ fontWeight: 600, color: '#334155' }}>{member.role}</div>
                          <span className="team-member-sub" style={{ marginTop: 2 }}>{member.department}</span>
                        </td>
                        <td data-label="Base Salary">
                          <div style={{ fontWeight: 700, color: '#0f172a' }}>{rupees(member.baseSalary)}</div>
                          <span className="team-tag-pill" style={{ marginTop: 3 }}>
                            {member.salaryType}
                          </span>
                        </td>
                        <td data-label="Total Advances Taken">
                          <span className="team-metric-pill neutral" style={{ fontWeight: 700 }}>
                            {rupees(totalGiven)}
                          </span>
                        </td>
                        <td data-label="Deducted in Salary">
                          <span className="team-metric-pill success">
                            {rupees(totalDeducted)}
                          </span>
                        </td>
                        <td data-label="Pending Advance">
                          {pendingBalance > 0 ? (
                            <div>
                              <span className="team-metric-pill pending" style={{ fontWeight: 700, fontSize: 14 }}>
                                {rupees(pendingBalance)}
                              </span>
                              <div style={{ fontSize: 11, color: '#dc2626', marginTop: 3, fontWeight: 500 }}>
                                {pendingCount} pending {pendingCount === 1 ? 'entry' : 'entries'}
                              </div>
                            </div>
                          ) : (
                            <span className="team-metric-pill success">
                              ₹0 (Clear)
                            </span>
                          )}
                        </td>
                        <td className="team-card-actions-cell" data-label="Action" style={{ textAlign: 'right' }}>
                          <div className="action-btn-group" style={{ justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              className="action-btn view"
                              title={`Download Advance Statement PDF for ${member.name}`}
                              onClick={() => handleDownloadMemberAdvancePDF(member, totalGiven, totalDeducted, pendingBalance)}
                            >
                              <FileDown size={15} />
                            </button>
                            <button
                              type="button"
                              className="team-table-btn"
                              onClick={() => handleOpenGiveAdvance(member._id)}
                            >
                              <PlusCircle size={14} style={{ color: '#dc2626' }} /> Give Advance
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 2. ADVANCE TRANSACTIONS HISTORY */}
      {/* ========================================================= */}
      {subView === 'history' && (
        <div className="team-table-card">
          <div className="team-table-card-header">
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
              <div style={{ width: 240 }}>
                <CustomDropdown
                  options={[{ label: 'All Team Members', value: 'All' }, ...members.map(m => ({ label: `${m.name} (${m.employeeId})`, value: m._id }))]}
                  value={filterMember}
                  onChange={(opt) => setFilterMember(opt.value)}
                  placeholder="Filter Member"
                />
              </div>
              <div style={{ width: 200 }}>
                <CustomDropdown
                  options={[
                    { label: 'All Status', value: 'All' },
                    { label: 'Pending Deduction', value: 'Pending' },
                    { label: 'Partially Deducted', value: 'Partially Deducted' },
                    { label: 'Fully Deducted', value: 'Deducted' }
                  ]}
                  value={filterStatus}
                  onChange={(opt) => setFilterStatus(opt.value)}
                  placeholder="Status"
                />
              </div>
            </div>

            <div style={{ fontSize: 13, color: '#64748b' }}>
              Total <strong style={{ color: '#0f172a' }}>{advances.length}</strong> transactions
            </div>
          </div>

          {loading ? (
            <div className="team-table-empty">
              Loading advances...
            </div>
          ) : advances.length === 0 ? (
            <div className="team-table-empty">
              No advance records found.
            </div>
          ) : (
            <div className="team-table-responsive">
              <table className="team-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Advance ID</th>
                    <th>Employee</th>
                    <th>Amount</th>
                    <th>Paid From</th>
                    <th>Reason / Notes</th>
                    <th>Deducted in Salary</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {advances.map(adv => {
                    const pendingAmount = adv.amount - (adv.amountDeducted || 0);
                    const initial = adv.member?.name ? adv.member.name.trim().charAt(0).toUpperCase() : '?';
                    return (
                      <tr key={adv._id}>
                        <td data-label="Date" style={{ fontWeight: 600, color: '#475569', fontSize: 13 }}>
                          {fmtDate(adv.advanceDate)}
                        </td>
                        <td data-label="Advance ID">
                          <span className="team-tag-pill" style={{ fontWeight: 700 }}>
                            {adv.advanceId}
                          </span>
                        </td>
                        <td className="team-card-header-cell" data-label="Employee">
                          <div className="team-member-cell">
                            <div className="team-avatar">
                              {initial}
                            </div>
                            <div className="team-member-meta">
                              <span className="team-member-name">{adv.member?.name || 'Unknown'}</span>
                              <span className="team-member-sub">
                                <span className="team-tag-pill">{adv.member?.employeeId}</span>
                              </span>
                            </div>
                          </div>
                        </td>
                        <td data-label="Amount">
                          <span className="team-metric-pill warning" style={{ fontWeight: 700, fontSize: 14 }}>
                            {rupees(adv.amount)}
                          </span>
                        </td>
                        <td data-label="Paid From">
                          <div style={{ fontWeight: 600, color: '#334155' }}>{adv.paidFrom}</div>
                          <span className="team-member-sub">{adv.paymentMode}</span>
                        </td>
                        <td data-label="Reason / Notes">
                          <div style={{ fontWeight: 500, color: '#1e293b' }}>{adv.reason || 'Advance'}</div>
                          {adv.notes && (
                            <span className="team-member-sub" style={{ marginTop: 2 }}>{adv.notes}</span>
                          )}
                        </td>
                        <td data-label="Deducted in Salary">
                          <span style={{ fontWeight: 600, color: '#047857' }}>
                            {rupees(adv.amountDeducted || 0)}
                          </span>
                          {pendingAmount > 0 && (
                            <span style={{ display: 'block', fontSize: 11, color: '#dc2626', fontWeight: 600, marginTop: 2 }}>
                              ({rupees(pendingAmount)} pending)
                            </span>
                          )}
                        </td>
                        <td className="team-card-status-cell" data-label="Status">
                          <span className={`badge ${statusBadge(adv.status)}`}>
                            {adv.status}
                          </span>
                        </td>
                        <td className="team-card-actions-cell" data-label="Action" style={{ textAlign: 'right' }}>
                          {adv.status === 'Pending' && (
                            <div className="action-btn-group" style={{ justifyContent: 'flex-end' }}>
                              <button
                                type="button"
                                className="action-btn delete"
                                title="Delete Pending Advance"
                                onClick={() => handleDeleteAdvance(adv)}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Give Advance Modal */}
      <GiveAdvanceModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        members={members}
        initialMemberId={selectedMemberId}
        onSaved={() => {
          loadAdvances();
          loadBalances();
          if (onChanged) onChanged();
        }}
      />
    </div>
  );
};

export default AdvanceTab;
