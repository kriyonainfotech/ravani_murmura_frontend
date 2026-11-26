import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import './App.css';
import { CostingUnitProvider } from './context/CostingUnitContext';

// Layout
import MainLayout from './components/layout/MainLayout';

// Pages
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import MasterTracking from './pages/MasterTracking';
import ProductList from './pages/product/ProductList';
import PurchaseList from './pages/purchase/PurchaseList';
import StockList from './pages/stock/StockList';
import StoreList from './pages/store/StoreList';
import StoreLogin from './pages/StoreLogin';
import StoreDashboard from './pages/StoreDashboard';
import PackagingList from './pages/packaging/PackagingList';
import PackagingDashboard from './pages/packaging/PackagingDashboard';
import PackagingPanelList from './pages/packaging/PackagingPanelList';
import PackagingLogin from './pages/PackagingLogin';
import Settings from './pages/Settings';
import SaleList from './pages/sale/SaleList';
import PaymentFinance from './pages/finance/PaymentFinance';
import WasteDifference from './pages/loss/WasteDifference';
import AuditLog from './pages/AuditLog';
import TeamManagement from './pages/team/TeamManagement';
import DriverManagement from './pages/driver/DriverManagement';

// Protected Route Component
const ProtectedRoute = ({ children, allowedRoles }) => {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  const location = useLocation();

  if (!token || !user) {
    // Packaging pages send to the packaging login, not the admin one
    return <Navigate to={location.pathname.startsWith('/packaging/') || location.pathname === '/packaging' ? '/packaging-login' : '/login'} replace />;
  }
  
  const userRole = user.role || 'super_admin';
  
  if (allowedRoles && !allowedRoles.includes(userRole)) {
    if (userRole === 'super_admin') return <Navigate to="/dashboard" replace />;
    if (userRole === 'store') return <Navigate to="/store-dashboard" replace />;
    if (userRole === 'packaging') return <Navigate to="/packaging" replace />;
    return <Navigate to="/login" replace />;
  }

  return children;
};

function App() {
  return (
    <CostingUnitProvider>
      <Router>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        
        <Route path="/login" element={<Login />} />
        <Route path="/store-login" element={<StoreLogin />} />
        <Route path="/packaging-login" element={<PackagingLogin />} />
        {/* Easy-to-type aliases for the packaging and store panels */}
        <Route path="/packaging-panel" element={<Navigate to="/packaging" replace />} />
        <Route path="/store-panel" element={<Navigate to="/store-dashboard" replace />} />
        
        {/* Routes wrapped with MainLayout */}
        <Route element={<MainLayout />}>
          <Route 
            path="/dashboard" 
            element={
              <ProtectedRoute allowedRoles={['super_admin', 'store']}>
                <Dashboard />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/master-tracking" 
            element={
              <ProtectedRoute allowedRoles={['super_admin', 'store']}>
                <MasterTracking />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/products" 
            element={
              <ProtectedRoute allowedRoles={['super_admin', 'store']}>
                <ProductList />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/purchases" 
            element={
              <ProtectedRoute allowedRoles={['super_admin', 'store']}>
                <PurchaseList />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/stocks" 
            element={
              <ProtectedRoute allowedRoles={['super_admin', 'store']}>
                <StockList />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/sales" 
            element={
              <ProtectedRoute allowedRoles={['super_admin', 'store']}>
                <SaleList />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/finance" 
            element={
              <ProtectedRoute allowedRoles={['super_admin', 'store']}>
                <PaymentFinance />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/packaging/*" 
            element={
              <ProtectedRoute allowedRoles={['packaging', 'super_admin']}>
                <PackagingDashboard />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/packaging-panels" 
            element={
              <ProtectedRoute allowedRoles={['super_admin', 'store']}>
                <PackagingPanelList />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/team" 
            element={
              <ProtectedRoute allowedRoles={['super_admin']}>
                <TeamManagement />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/drivers" 
            element={
              <ProtectedRoute allowedRoles={['super_admin', 'store']}>
                <DriverManagement />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/settings" 
            element={
              <ProtectedRoute allowedRoles={['super_admin']}>
                <Settings />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/waste-difference" 
            element={
              <ProtectedRoute allowedRoles={['super_admin']}>
                <WasteDifference />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/audit-log" 
            element={
              <ProtectedRoute allowedRoles={['super_admin']}>
                <AuditLog />
              </ProtectedRoute>
            } 
          />

          <Route 
            path="/stores" 
            element={
              <ProtectedRoute allowedRoles={['super_admin']}>
                <StoreList />
              </ProtectedRoute>
            } 
          />
        </Route>

        <Route 
          path="/store-dashboard" 
          element={<Navigate to="/dashboard" replace />} 
        />
        
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Router>
    </CostingUnitProvider>
  );
}

export default App;
