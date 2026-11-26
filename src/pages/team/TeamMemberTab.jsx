import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Users, UserPlus, Calendar, CheckSquare, Clock, Check, X, Search, Edit2, Trash2, ChevronLeft, ChevronRight, UserCheck, ChevronDown, FileDown } from 'lucide-react';
import { Kpi } from '../../components/common/DashboardParts';
import CustomDropdown from '../../components/common/CustomDropdown';
import CustomDatePicker from '../../components/common/CustomDatePicker';
import { AddEditMemberModal, MemberAttendanceCalendarModal, MarkAttendanceModal, ConfirmMarkAllModal } from './TeamModals';
import { TEAM_API, rupees, fmtDate, ymd, currentMonthStr, DEPARTMENTS } from './teamUtils';
import { generateStaffAttendanceReport, generateSingleMemberAttendancePDF } from '../../utils/pdfGenerator';

const ATT_STATUS_OPTIONS = [
  { value: 'Present', label: 'P — Present' },
  { value: 'Half Day', label: 'H — Half Day' },
  { value: 'Absent', label: 'A — Absent' },
  { value: 'Paid Leave', label: 'L — Paid Leave' }
];

const TeamMemberTab = ({ refreshKey, onChanged }) => {
  const [subView, setSubView] = useState('attendance'); // 'attendance' | 'directory' | 'monthly'
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('All');

  // Attendance State
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [attendanceList, setAttendanceList] = useState([]);
  const [attSummary, setAttSummary] = useState({ total: 0, present: 0, halfDay: 0, absent: 0, paidLeave: 0 });
  const [attLoading, setAttLoading] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');

  // Calendar Modal State
  const [calendarModalOpen, setCalendarModalOpen] = useState(false);
  const [selectedMemberForCalendar, setSelectedMemberForCalendar] = useState(null);

  // Quick Mark Attendance Modal State
  const [markModalOpen, setMarkModalOpen] = useState(false);
  const [selectedMemberForMark, setSelectedMemberForMark] = useState(null);
  const [markDateStr, setMarkDateStr] = useState('');
  const [initialStatusForMark, setInitialStatusForMark] = useState('Present');
  const [initialOTForMark, setInitialOTForMark] = useState(0);
  const [initialNotesForMark, setInitialNotesForMark] = useState('');

  // Monthly summary state
  const [monthlyMonth, setMonthlyMonth] = useState(currentMonthStr());
  const [monthlySummaryList, setMonthlySummaryList] = useState([]);
  const [monthlyLoading, setMonthlyLoading] = useState(false);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);

  // Fetch Team Directory
  const loadMembers = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${TEAM_API}/members?search=${encodeURIComponent(search)}&department=${department}`);
      setMembers(res.data.members || []);
    } catch (err) {
      console.error('Error fetching members:', err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch Attendance for selectedDate
  const loadAttendance = async (dateObj = selectedDate) => {
    setAttLoading(true);
    setSaveSuccessMsg('');
    try {
      const dateStr = ymd(dateObj);
      const res = await axios.get(`${TEAM_API}/attendance?dateStr=${dateStr}`);
      setAttendanceList(res.data.list || []);
      setAttSummary(res.data.summary || {});
    } catch (err) {
      console.error('Error loading attendance:', err);
    } finally {
      setAttLoading(false);
    }
  };

  // Fetch Monthly Attendance Summary
  const loadMonthlySummary = async () => {
    setMonthlyLoading(true);
    try {
      const res = await axios.get(`${TEAM_API}/attendance/monthly-summary?month=${monthlyMonth}`);
      setMonthlySummaryList(res.data.list || []);
    } catch (err) {
      console.error('Error loading monthly summary:', err);
    } finally {
      setMonthlyLoading(false);
    }
  };

  useEffect(() => {
    loadMembers();
  }, [search, department, refreshKey]);

  useEffect(() => {
    loadAttendance(selectedDate);
  }, [selectedDate, refreshKey]);

  useEffect(() => {
    if (subView === 'monthly') {
      loadMonthlySummary();
    }
  }, [subView, monthlyMonth, refreshKey]);

  // Quick Date Navigation
  const shiftDate = (days) => {
    const next = new Date(selectedDate);
    next.setDate(next.getDate() + days);
    setSelectedDate(next);
  };

  const setToday = () => {
    setSelectedDate(new Date());
  };

  // Open Member Calendar Modal
  const handleOpenMemberCalendar = (member) => {
    setSelectedMemberForCalendar(member);
    setCalendarModalOpen(true);
  };

  // When Dropdown on table row is changed, open the popup to confirm & save
  const handleDropdownSelect = (item, newStatus) => {
    setSelectedMemberForMark(item);
    setMarkDateStr(ymd(selectedDate));
    setInitialStatusForMark(newStatus);
    setInitialOTForMark(item.overtimeHours || 0);
    setInitialNotesForMark(item.notes || '');
    setMarkModalOpen(true);
  };

  // Called when Mark Attendance Modal saves
  const handleMarkSaved = ({ memberId, status, overtimeHours, notes }) => {
    setAttendanceList(prev => prev.map(item => {
      if (item.memberId === memberId) {
        let dayVal = 1.0;
        if (status === 'Half Day') dayVal = 0.5;
        else if (status === 'Absent') dayVal = 0.0;
        return {
          ...item,
          status,
          dayValue: dayVal,
          overtimeHours,
          notes,
          isMarked: true
        };
      }
      return item;
    }));
    loadAttendance(selectedDate);
    if (onChanged) onChanged();
  };

  // Change individual attendance status
  const handleStatusChange = (memberId, newStatus) => {
    setAttendanceList(prev => prev.map(item => {
      if (item.memberId === memberId) {
        let dayVal = 1.0;
        if (newStatus === 'Half Day') dayVal = 0.5;
        else if (newStatus === 'Absent') dayVal = 0.0;
        return { ...item, status: newStatus, dayValue: dayVal };
      }
      return item;
    }));
  };

  const handleOvertimeChange = (memberId, val) => {
    setAttendanceList(prev => prev.map(item => {
      if (item.memberId === memberId) {
        return { ...item, overtimeHours: val };
      }
      return item;
    }));
  };

  // Download attendance report PDF for a single team member
  const handleDownloadMemberAttendancePDF = async (item) => {
    try {
      const month = ymd(selectedDate).slice(0, 7);
      const res = await axios.get(`${TEAM_API}/attendance/member/${item.memberId}?month=${month}`);
      generateSingleMemberAttendancePDF({
        member: res.data.member || item,
        month,
        records: res.data.records || {},
        summary: res.data.summary || {}
      });
    } catch (err) {
      console.error('Error downloading member attendance report:', err);
      generateSingleMemberAttendancePDF({
        member: item,
        month: ymd(selectedDate).slice(0, 7),
        records: { [ymd(selectedDate)]: item },
        summary: {
          present: item.status === 'Present' ? 1 : 0,
          halfDay: item.status === 'Half Day' ? 1 : 0,
          absent: item.status === 'Absent' ? 1 : 0,
          paidLeave: item.status === 'Paid Leave' ? 1 : 0,
          totalDayValue: item.status === 'Half Day' ? 0.5 : item.status === 'Absent' ? 0 : 1,
          totalOT: Number(item.overtimeHours) || 0
        }
      });
    }
  };

  const [markingAll, setMarkingAll] = useState(false);
  const [confirmMarkAllOpen, setConfirmMarkAllOpen] = useState(false);

  // Mark all active members as Present and save directly to backend
  const executeMarkAllPresent = async () => {
    if (!attendanceList.length) return;
    setMarkingAll(true);
    setSaveSuccessMsg('');
    try {
      const dateStr = ymd(selectedDate);
      const payload = {
        dateStr,
        attendance: attendanceList.map(item => ({
          memberId: item.memberId,
          status: 'Present',
          overtimeHours: Number(item.overtimeHours) || 0,
          notes: item.notes || ''
        }))
      };
      await axios.post(`${TEAM_API}/attendance/bulk`, payload);
      setSaveSuccessMsg(`All ${attendanceList.length} members marked as Present for ${fmtDate(selectedDate)}!`);
      setConfirmMarkAllOpen(false);
      await loadAttendance(selectedDate);
      if (onChanged) onChanged();
    } catch (err) {
      alert(err.response?.data?.message || 'Error marking all present');
    } finally {
      setMarkingAll(false);
    }
  };

  // Auto-save OT or Notes when focus leaves the input field
  const handleFieldBlur = async (item) => {
    try {
      await axios.post(`${TEAM_API}/attendance/mark`, {
        memberId: item.memberId,
        dateStr: ymd(selectedDate),
        status: item.status,
        overtimeHours: Number(item.overtimeHours) || 0,
        notes: item.notes || ''
      });
      loadAttendance(selectedDate);
      if (onChanged) onChanged();
    } catch (err) {
      console.error('Error auto-saving field:', err);
    }
  };

  // Delete / Inactivate member
  const handleDeleteMember = async (member) => {
    const confirmMsg = `Are you sure you want to deactivate or remove ${member.name}?`;
    if (!window.confirm(confirmMsg)) return;

    try {
      await axios.delete(`${TEAM_API}/members/${member._id}`);
      loadMembers();
      loadAttendance(selectedDate);
      if (onChanged) onChanged();
    } catch (err) {
      alert(err.response?.data?.message || 'Error deleting member');
    }
  };

  const activeMembersCount = members.filter(m => m.status === 'Active').length;

  return (
    <div className="team-tab-content">
      {/* Top Responsive KPI Cards */}
      <div className="kpi-grid">
        <Kpi
          color="var(--color-primary)"
          icon={Users}
          label="Active Staff"
          value={activeMembersCount}
          unit={`/ ${members.length}`}
          meta="Total registered workers"
        />
        <Kpi
          color="var(--color-success)"
          icon={Check}
          label="Present Today"
          value={attSummary.present || 0}
          meta={`${attSummary.halfDay || 0} Half Day`}
        />
        <Kpi
          color="var(--color-danger)"
          icon={X}
          label="Absent Today"
          value={attSummary.absent || 0}
          meta={`${attSummary.paidLeave || 0} Paid Leave`}
        />
        <Kpi
          color="#d97706"
          icon={Clock}
          label="Attendance Saved"
          value={attendanceList.filter(a => a.isMarked).length}
          unit={`/ ${attendanceList.length}`}
          meta={`On ${fmtDate(selectedDate)}`}
        />
      </div>

      {/* Sub-Navigation Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <div className="team-sub-nav">
          <button
            type="button"
            className={`team-sub-nav-btn ${subView === 'attendance' ? 'active' : ''}`}
            onClick={() => setSubView('attendance')}
          >
            <Calendar size={14} /> Daily Attendance
          </button>
          <button
            type="button"
            className={`team-sub-nav-btn ${subView === 'directory' ? 'active' : ''}`}
            onClick={() => setSubView('directory')}
          >
            <Users size={14} /> Staff Directory
          </button>
          <button
            type="button"
            className={`team-sub-nav-btn ${subView === 'monthly' ? 'active' : ''}`}
            onClick={() => setSubView('monthly')}
          >
            <Clock size={14} /> Monthly Summary
          </button>
        </div>

        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            setEditingMember(null);
            setModalOpen(true);
          }}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          <UserPlus size={16} /> Add Team Member
        </button>
      </div>

      {/* ========================================================= */}
      {/* 1. DAILY ATTENDANCE SUB-VIEW */}
      {/* ========================================================= */}
      {subView === 'attendance' && (
        <div className="team-table-card">
          <div className="team-table-card-header">
            {/* Date Navigator */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button type="button" className="btn-icon" onClick={() => shiftDate(-1)} title="Previous Day">
                <ChevronLeft size={18} />
              </button>
              <div style={{ width: 160 }}>
                <CustomDatePicker
                  value={selectedDate}
                  onChange={(d) => d && setSelectedDate(d)}
                />
              </div>
              <button type="button" className="btn-icon" onClick={() => shiftDate(1)} title="Next Day">
                <ChevronRight size={18} />
              </button>
              <button type="button" className="btn-outline" onClick={setToday} style={{ padding: '6px 14px', fontSize: 13, fontWeight: 600 }}>
                Today
              </button>
            </div>

            {/* Quick Actions */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button
                type="button"
                className="btn-outline"
                onClick={() => setConfirmMarkAllOpen(true)}
                disabled={markingAll || attLoading || !attendanceList.length}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}
                title="Mark all staff members as Present for this date"
              >
                <CheckSquare size={16} /> Mark All Present
              </button>

              <button
                type="button"
                className="btn-outline"
                onClick={() => generateStaffAttendanceReport({
                  list: attendanceList,
                  dateStr: ymd(selectedDate),
                  summary: attSummary,
                  isMonthly: false
                })}
                disabled={attLoading || !attendanceList.length}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}
                title="Download Attendance PDF Report for all staff members"
              >
                <FileDown size={16} /> Attendance Report PDF
              </button>
            </div>
          </div>

          {saveSuccessMsg && (
            <div style={{ padding: '12px 20px', background: '#ecfdf5', borderBottom: '1px solid #a7f3d0', color: '#047857', display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
              <Check size={16} /> {saveSuccessMsg}
            </div>
          )}

          {attLoading ? (
            <div className="team-table-empty">
              Loading attendance records...
            </div>
          ) : attendanceList.length === 0 ? (
            <div className="team-table-empty">
              <Users size={36} className="team-table-empty-icon" />
              <div style={{ fontSize: 15, fontWeight: 600, color: '#334155' }}>No active team members found</div>
              <div style={{ fontSize: 13, color: '#94a3b8', marginTop: 4 }}>Click "Add Team Member" above to add staff!</div>
            </div>
          ) : (
            <div className="team-table-responsive">
              <table className="team-table">
                <thead>
                  <tr>
                    <th style={{ width: 50, textAlign: 'center' }}>#</th>
                    <th>Staff Member</th>
                    <th>Role & Dept</th>
                    <th>Salary Structure</th>
                    <th style={{ minWidth: 240 }}>Attendance Status</th>
                    <th style={{ width: 120 }}>OT (Hours)</th>
                    <th style={{ textAlign: 'right', minWidth: 170 }}>Calendar & Report</th>
                  </tr>
                </thead>
                <tbody>
                  {attendanceList.map((item, index) => {
                    const initial = item.name ? item.name.trim().charAt(0).toUpperCase() : '?';
                    const letter = item.status === 'Present' ? 'P' : item.status === 'Half Day' ? 'H' : item.status === 'Absent' ? 'A' : 'L';
                    const letterClass = `letter-${letter}`;

                    return (
                      <tr key={item.memberId}>
                        <td className="team-card-index-cell" style={{ textAlign: 'center', color: '#94a3b8', fontWeight: 600, fontSize: 12 }}>
                          {index + 1}
                        </td>
                        <td className="team-card-header-cell" data-label="Staff Member">
                          <div className="team-member-cell">
                            <div
                              className="team-avatar"
                              style={{ cursor: 'pointer' }}
                              onClick={() => handleOpenMemberCalendar(item)}
                              title="Click to view full monthly attendance calendar"
                            >
                              {initial}
                            </div>
                            <div className="team-member-meta">
                              <span
                                className="team-member-name"
                                style={{ cursor: 'pointer' }}
                                onClick={() => handleOpenMemberCalendar(item)}
                                title="Click to view full monthly attendance calendar"
                              >
                                {item.name}
                              </span>
                              <span className="team-member-sub">
                                <span className="team-tag-pill">{item.employeeId}</span>
                                <button
                                  type="button"
                                  onClick={() => handleOpenMemberCalendar(item)}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    color: '#dc2626',
                                    fontSize: 11,
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    padding: 0,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 3
                                  }}
                                  title="View Monthly Calendar"
                                >
                                  <Calendar size={11} /> Calendar
                                </button>
                              </span>
                            </div>
                          </div>
                        </td>
                        <td data-label="Role & Dept">
                          <div style={{ fontWeight: 600, color: '#334155' }}>{item.role}</div>
                          <span className="team-member-sub" style={{ marginTop: 2 }}>{item.department}</span>
                        </td>
                        <td data-label="Salary Structure">
                          <div style={{ fontWeight: 700, color: '#0f172a' }}>{rupees(item.baseSalary)}</div>
                          <span className="team-tag-pill" style={{ marginTop: 3 }}>{item.salaryType}</span>
                        </td>
                        <td className="team-card-attendance-cell" data-label="Attendance Status">
                          {/* Row Status CustomDropdown with First Capital Letter Indicator */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div style={{ minWidth: 175, flex: 1 }}>
                              <CustomDropdown
                                options={ATT_STATUS_OPTIONS}
                                value={item.status}
                                onChange={(opt) => handleDropdownSelect(item, opt.value)}
                                placement="auto"
                              />
                            </div>

                            {/* Capital Letter Badge */}
                            <div
                              className={`badge-letter ${letterClass}`}
                              style={{ width: 32, height: 32, fontSize: 13, margin: 0, flexShrink: 0, cursor: 'pointer' }}
                              onClick={() => handleDropdownSelect(item, item.status)}
                              title={`Current Status: ${item.status}. Click to edit.`}
                            >
                              {letter}
                            </div>
                          </div>
                        </td>
                        <td className="team-card-ot-cell" data-label="OT (Hours)">
                          <div className="att-ot-container">
                            <input
                              type="number"
                              placeholder="0"
                              value={item.overtimeHours || ''}
                              onChange={(e) => handleOvertimeChange(item.memberId, e.target.value)}
                              onBlur={() => handleFieldBlur(item)}
                              min="0"
                              step="0.5"
                            />
                            <span className="att-ot-unit">hrs</span>
                          </div>
                        </td>
                        <td className="team-card-actions-cell" data-label="Actions" style={{ textAlign: 'right' }}>
                          <div className="action-btn-group" style={{ justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              className="action-btn view"
                              title={`Download Attendance Report PDF for ${item.name}`}
                              onClick={() => handleDownloadMemberAttendancePDF(item)}
                            >
                              <FileDown size={15} />
                            </button>
                            <button
                              type="button"
                              className="team-table-btn"
                              onClick={() => handleOpenMemberCalendar(item)}
                              title="Open monthly calendar with all P, H, A, L attendance"
                            >
                              <Calendar size={13} style={{ color: '#dc2626' }} /> View Calendar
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
      )}

      {/* ========================================================= */}
      {/* 2. STAFF DIRECTORY SUB-VIEW */}
      {/* ========================================================= */}
      {subView === 'directory' && (
        <div className="team-table-card">
          <div className="team-table-card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', flex: 1 }}>
              <div style={{ position: 'relative', minWidth: 260 }}>
                <Search size={16} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }} />
                <input
                  type="text"
                  className="form-control"
                  style={{ paddingLeft: 32 }}
                  placeholder="Search staff by name, role or ID..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div style={{ width: 180 }}>
                <CustomDropdown
                  options={[{ label: 'All Departments', value: 'All' }, ...DEPARTMENTS.map(d => ({ label: d, value: d }))]}
                  value={department}
                  onChange={(opt) => setDepartment(opt.value)}
                  placeholder="Department"
                />
              </div>
            </div>

            <div style={{ fontSize: 13, color: '#64748b' }}>
              Total <strong style={{ color: '#0f172a' }}>{members.length}</strong> staff members
            </div>
          </div>

          {loading ? (
            <div className="team-table-empty">
              Loading team directory...
            </div>
          ) : members.length === 0 ? (
            <div className="team-table-empty">
              No members match the filter.
            </div>
          ) : (
            <div className="team-table-responsive">
              <table className="team-table">
                <thead>
                  <tr>
                    <th>Staff Member</th>
                    <th>Role & Dept</th>
                    <th>Salary Structure</th>
                    <th>Attendance (This Month)</th>
                    <th>Pending Advance</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map(member => {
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
                                {member.phone && <span>• {member.phone}</span>}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td data-label="Role & Dept">
                          <div style={{ fontWeight: 600, color: '#334155' }}>{member.role}</div>
                          <span className="team-member-sub" style={{ marginTop: 2 }}>{member.department}</span>
                        </td>
                        <td data-label="Salary Structure">
                          <div style={{ fontWeight: 700, color: '#0f172a' }}>{rupees(member.baseSalary)}</div>
                          <span className="team-tag-pill" style={{ marginTop: 3 }}>
                            {member.salaryType === 'Monthly' ? 'Per Month' : 'Per Day'}
                          </span>
                        </td>
                        <td data-label="Attendance">
                          <span className="team-metric-pill neutral" style={{ color: '#dc2626', fontWeight: 700 }}>
                            {member.thisMonthAttendance || 0} days
                          </span>
                        </td>
                        <td data-label="Pending Advance">
                          {member.pendingAdvance > 0 ? (
                            <span className="team-metric-pill pending">
                              {rupees(member.pendingAdvance)} Due
                            </span>
                          ) : (
                            <span className="team-metric-pill success">
                              ₹0 (Clear)
                            </span>
                          )}
                        </td>
                        <td className="team-card-status-cell" data-label="Status">
                          <span className={`badge ${member.status === 'Active' ? 'badge-success' : 'badge-danger'}`}>
                            {member.status}
                          </span>
                        </td>
                        <td className="team-card-actions-cell" data-label="Actions" style={{ textAlign: 'right' }}>
                          <div className="action-btn-group" style={{ justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              className="action-btn edit"
                              title="Edit Member Details"
                              onClick={() => {
                                setEditingMember(member);
                                setModalOpen(true);
                              }}
                            >
                              <Edit2 size={15} />
                            </button>
                            <button
                              type="button"
                              className="action-btn delete"
                              title="Deactivate / Delete Member"
                              onClick={() => handleDeleteMember(member)}
                            >
                              <Trash2 size={15} />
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
      )}

      {/* ========================================================= */}
      {/* 3. MONTHLY ATTENDANCE SUMMARY SUB-VIEW */}
      {/* ========================================================= */}
      {subView === 'monthly' && (
        <div className="team-table-card">
          <div className="team-table-card-header">
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#0f172a' }}>Monthly Attendance Report</h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <label style={{ fontSize: 13, fontWeight: 600, color: '#475569' }}>Month:</label>
                <input
                  type="month"
                  className="form-control"
                  style={{ width: 170, fontWeight: 600 }}
                  value={monthlyMonth}
                  onChange={(e) => setMonthlyMonth(e.target.value)}
                />
              </div>

              <button
                type="button"
                className="btn-outline"
                onClick={() => generateStaffAttendanceReport({
                  list: monthlySummaryList,
                  isMonthly: true,
                  month: monthlyMonth
                })}
                disabled={monthlyLoading || !monthlySummaryList.length}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}
                title="Download Monthly Attendance Summary PDF for all staff members"
              >
                <FileDown size={16} /> Monthly Attendance PDF
              </button>
            </div>
          </div>

          {monthlyLoading ? (
            <div className="team-table-empty">
              Loading summary...
            </div>
          ) : monthlySummaryList.length === 0 ? (
            <div className="team-table-empty">
              No attendance data for this month.
            </div>
          ) : (
            <div className="team-table-responsive">
              <table className="team-table">
                <thead>
                  <tr>
                    <th>Staff Member</th>
                    <th>Role</th>
                    <th>Present</th>
                    <th>Half Days</th>
                    <th>Absent</th>
                    <th>Paid Leaves</th>
                    <th>Days Counted</th>
                    <th>Overtime</th>
                  </tr>
                </thead>
                <tbody>
                  {monthlySummaryList.map(item => {
                    const initial = item.member?.name ? item.member.name.trim().charAt(0).toUpperCase() : '?';
                    return (
                      <tr key={item.member?._id}>
                        <td className="team-card-header-cell" data-label="Staff Member">
                          <div className="team-member-cell">
                            <div className="team-avatar">
                              {initial}
                            </div>
                            <div className="team-member-meta">
                              <span className="team-member-name">{item.member?.name}</span>
                              <span className="team-member-sub">
                                <span className="team-tag-pill">{item.member?.employeeId}</span>
                              </span>
                            </div>
                          </div>
                        </td>
                        <td data-label="Role">
                          <span style={{ fontWeight: 600, color: '#334155' }}>{item.member?.role}</span>
                        </td>
                        <td data-label="Present Days"><span className="team-metric-pill success">{item.present}</span></td>
                        <td data-label="Half Days"><span className="team-metric-pill warning">{item.halfDay}</span></td>
                        <td data-label="Absent Days"><span className="team-metric-pill pending">{item.absent}</span></td>
                        <td data-label="Paid Leaves"><span className="team-metric-pill info">{item.paidLeave}</span></td>
                        <td data-label="Days Counted">
                          <span className="team-metric-pill neutral" style={{ color: '#dc2626', fontWeight: 700, fontSize: 14 }}>
                            {item.totalDayValue} days
                          </span>
                        </td>
                        <td data-label="Overtime">
                          {item.overtimeHours ? (
                            <span style={{ fontWeight: 600, color: '#334155' }}>{item.overtimeHours} hrs</span>
                          ) : (
                            <span style={{ color: '#94a3b8' }}>-</span>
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

      {/* Add / Edit Member Modal */}
      <AddEditMemberModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        member={editingMember}
        onSaved={() => {
          loadMembers();
          loadAttendance(selectedDate);
          if (onChanged) onChanged();
        }}
      />

      {/* Member Attendance Calendar Modal */}
      <MemberAttendanceCalendarModal
        isOpen={calendarModalOpen}
        onClose={() => setCalendarModalOpen(false)}
        member={selectedMemberForCalendar}
        onChanged={() => {
          loadAttendance(selectedDate);
          if (onChanged) onChanged();
        }}
      />

      {/* Quick Mark Attendance Popup Modal */}
      <MarkAttendanceModal
        isOpen={markModalOpen}
        onClose={() => setMarkModalOpen(false)}
        member={selectedMemberForMark}
        dateStr={markDateStr}
        initialStatus={initialStatusForMark}
        initialOT={initialOTForMark}
        initialNotes={initialNotesForMark}
        onSaved={handleMarkSaved}
      />

      {/* Confirm Mark All Present Modal */}
      <ConfirmMarkAllModal
        isOpen={confirmMarkAllOpen}
        onClose={() => setConfirmMarkAllOpen(false)}
        dateStr={fmtDate(selectedDate)}
        totalMembers={attendanceList.length}
        onConfirm={executeMarkAllPresent}
        loading={markingAll}
      />
    </div>
  );
};

export default TeamMemberTab;
