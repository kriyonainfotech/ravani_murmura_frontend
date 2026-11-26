import React from 'react';
import { LayoutDashboard, Settings, Activity, LogOut, ShoppingCart, Package, X, Inbox, Archive, Settings2, Truck, Receipt, ShieldAlert, Wallet, Boxes, Store, History, Users } from 'lucide-react';
import { useLocation, Link } from 'react-router-dom';
import logoImg from '../../assets/logo.png';
import './Sidebar.css';

const Sidebar = ({ onLogout, isOpen = true, onToggleSidebar }) => {
  const location = useLocation();
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const userRole = user.role || 'super_admin';

  const isActive = (path) => {
    return location.pathname === path ? 'active' : '';
  };

  return (
    <aside className={`sidebar ${isOpen ? '' : 'closed'}`}>
      {/* Logo Section */}
      <div className="sidebar-logo">
        <img src={logoImg} alt="RAVANI Logo" className="brand-logo-img" />
        {onToggleSidebar && (
          <button className="mobile-close-btn" onClick={onToggleSidebar}>
            <X size={20} />
          </button>
        )}
      </div>

      {/* Scrollable Menu Items */}
      <div className="sidebar-menu">
        {userRole !== 'packaging' && (
          <>
            {/* Overview */}
            <div className="menu-section-label">Overview</div>
            <Link to="/dashboard" className={`menu-item ${isActive('/dashboard')}`}>
              <LayoutDashboard className="menu-icon" />
              <span>Dashboard</span>
            </Link>
            <Link to="/master-tracking" className={`menu-item ${isActive('/master-tracking')}`}>
              <Activity className="menu-icon" />
              <span>Live Tracking</span>
            </Link>

            {/* Day-to-day operations */}
            <div className="menu-section-label">Operations</div>
            <Link to="/products" className={`menu-item ${isActive('/products')}`}>
              <Boxes className="menu-icon" />
              <span>Products</span>
            </Link>
            <Link to="/purchases" className={`menu-item ${isActive('/purchases')}`}>
              <ShoppingCart className="menu-icon" />
              <span>Purchase</span>
            </Link>
            <Link to="/stocks" className={`menu-item ${isActive('/stocks')}`}>
              <Package className="menu-icon" />
              <span>Stocks</span>
            </Link>
            {userRole === 'super_admin' && (
              // Raw material sent to packaging panels; the admin can receive it on their behalf
              <Link to="/packaging/requests" className={`menu-item ${isActive('/packaging/requests')}`}>
                <Inbox className="menu-icon" />
                <span>Packaging Receive</span>
              </Link>
            )}
            <Link to="/sales" className={`menu-item ${isActive('/sales')}`}>
              <Receipt className="menu-icon" />
              <span>Sales & Billing</span>
            </Link>
            {userRole === 'super_admin' && (
              <Link to="/waste-difference" className={`menu-item ${isActive('/waste-difference')}`}>
                <ShieldAlert className="menu-icon" />
                <span>Waste & Difference</span>
              </Link>
            )}

            {/* Money */}
            <div className="menu-section-label">Finance</div>
            <Link to="/finance" className={`menu-item ${isActive('/finance')}`}>
              <Wallet className="menu-icon" />
              <span>Payment & Finance</span>
            </Link>

            {/* Panel accounts and settings */}
            <div className="menu-section-label">Management</div>
            {userRole === 'super_admin' && (
              <Link to="/team" className={`menu-item ${isActive('/team')}`}>
                <Users className="menu-icon" />
                <span>Team & Payroll</span>
              </Link>
            )}
            <Link to="/drivers" className={`menu-item ${isActive('/drivers')}`}>
              <Truck className="menu-icon" />
              <span>Drivers & Transport</span>
            </Link>
            <Link to="/packaging-panels" className={`menu-item ${isActive('/packaging-panels')}`}>
              <Boxes className="menu-icon" />
              <span>Packaging Panels</span>
            </Link>
            {userRole === 'super_admin' && (
              <>
                <Link to="/stores" className={`menu-item ${isActive('/stores')}`}>
                  <Store className="menu-icon" />
                  <span>Stores Panels</span>
                </Link>
                <Link to="/audit-log" className={`menu-item ${isActive('/audit-log')}`}>
                  <History className="menu-icon" />
                  <span>Audit Log</span>
                </Link>
                <Link to="/settings" className={`menu-item ${isActive('/settings')}`}>
                  <Settings className="menu-icon" />
                  <span>Settings</span>
                </Link>
              </>
            )}
          </>
        )}

        {/* Packaging Link (only for packaging user) */}
        {userRole === 'packaging' && (
          <>
           
            <Link to="/packaging/dashboard" className={`menu-item ${isActive('/packaging/dashboard') || location.pathname === '/packaging' ? 'active' : ''}`}>
              <LayoutDashboard className="menu-icon" />
              <span>Dashboard</span>
            </Link>
            <Link to="/packaging/requests" className={`menu-item ${isActive('/packaging/requests')}`}>
              <Inbox className="menu-icon" />
              <span>Receive</span>
            </Link>
            <Link to="/packaging/machine" className={`menu-item ${isActive('/packaging/machine') ? 'active' : ''}`}>
              <Settings2 className="menu-icon" />
              <span>Machines</span>
            </Link>
            {/* Raw material and ready packets share one Stock page with a switch on top */}
            <Link to="/packaging/godown" className={`menu-item ${isActive('/packaging/godown') || isActive('/packaging/ready') ? 'active' : ''}`}>
              <Archive className="menu-icon" />
              <span>Stock</span>
            </Link>
            <Link to="/packaging/dispatch" className={`menu-item ${isActive('/packaging/dispatch') ? 'active' : ''}`}>
              <Truck className="menu-icon" />
              <span>Send</span>
            </Link>
            <Link to="/packaging/settings" className={`menu-item ${isActive('/packaging/settings') ? 'active' : ''}`}>
              <Settings className="menu-icon" />
              <span>Settings</span>
            </Link>
          </>
        )}
      </div>

      {/* Bottom Section */}
      <div className="sidebar-bottom">
        <button className="menu-item logout-btn" onClick={onLogout}>
          <LogOut className="menu-icon" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
