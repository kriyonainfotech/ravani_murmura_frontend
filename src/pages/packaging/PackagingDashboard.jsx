import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import PackagingList from './PackagingList'; // existing component (Requests)
import GodownTab from './tabs/GodownTab';
import MachineTab from './tabs/MachineTab';
import ReadyStockTab from './tabs/ReadyStockTab';
import DispatchTab from './tabs/DispatchTab';
import PackagingSettings from './tabs/PackagingSettings';
import PackagingHome from './tabs/PackagingHome';

// Each tab renders its own <main className="page"> with PageHeader, so no wrapper here.
const PackagingDashboard = () => {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="dashboard" replace />} />
      <Route path="dashboard" element={<PackagingHome />} />
      <Route path="requests" element={<PackagingList embedded={true} />} />
      <Route path="godown" element={<GodownTab />} />
      <Route path="machine" element={<MachineTab />} />
      <Route path="ready" element={<ReadyStockTab />} />
      <Route path="dispatch" element={<DispatchTab />} />
      <Route path="settings" element={<PackagingSettings />} />
    </Routes>
  );
};

export default PackagingDashboard;
