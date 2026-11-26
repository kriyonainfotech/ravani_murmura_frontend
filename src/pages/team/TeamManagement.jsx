import React, { useState } from 'react';
import { Users, Wallet, DollarSign, FileText } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import TeamMemberTab from './TeamMemberTab';
import AdvanceTab from './AdvanceTab';
import PayrollTab from './PayrollTab';
import { MonthlyStatementModal } from './MonthlyStatementModal';
import './TeamManagement.css';

const TABS = [
  {
    key: 'team',
    title: 'Staff & Attendance',
    subtitle: 'Daily attendance & team directory',
    icon: Users
  },
  {
    key: 'advance',
    title: 'Advance Management',
    subtitle: 'Advance entries & balance tracking',
    icon: Wallet
  },
  {
    key: 'payroll',
    title: 'Salary & Payroll',
    subtitle: 'Monthly salary, deductions & pending balance',
    icon: DollarSign
  }
];

const TeamManagement = () => {
  const [activeTab, setActiveTab] = useState('team');
  const [refreshKey, setRefreshKey] = useState(0);
  const [reportModalOpen, setReportModalOpen] = useState(false);

  const handleChanged = () => {
    setRefreshKey(k => k + 1);
  };

  return (
    <main className="page team-page">
      <PageHeader
        title="Team & Payroll Management"
        subtitle="Manage factory staff, record daily attendance, track staff advances, and calculate monthly salary with pending balance"
      >
        <button
          type="button"
          className="btn-outline"
          onClick={() => setReportModalOpen(true)}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}
        >
          <FileText size={16} /> Advance & Salary Report
        </button>
      </PageHeader>

      {/* 3 Slide Tabs */}
      <div className="team-slide-nav">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              className={`team-slide-tab ${isActive ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.key)}
            >
              <div className="team-tab-icon-box">
                <Icon size={20} />
              </div>
              <div className="team-tab-titles">
                <span className="team-tab-title">{tab.title}</span>
                <span className="team-tab-sub">{tab.subtitle}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      {activeTab === 'team' && (
        <TeamMemberTab refreshKey={refreshKey} onChanged={handleChanged} />
      )}
      {activeTab === 'advance' && (
        <AdvanceTab refreshKey={refreshKey} onChanged={handleChanged} onOpenReport={() => setReportModalOpen(true)} />
      )}
      {activeTab === 'payroll' && (
        <PayrollTab refreshKey={refreshKey} onChanged={handleChanged} onOpenReport={() => setReportModalOpen(true)} />
      )}

      {/* Monthly Statement & Advance Report Modal */}
      <MonthlyStatementModal
        isOpen={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        refreshKey={refreshKey}
      />
    </main>
  );
};

export default TeamManagement;
