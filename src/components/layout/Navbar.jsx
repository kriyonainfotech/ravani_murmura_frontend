import React from 'react';
import { Menu } from 'lucide-react';
import './Navbar.css';

const roleLabels = {
  super_admin: 'Super Admin',
  store: 'Store',
  packaging: 'Packaging',
};

const Navbar = ({ onToggleSidebar }) => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const userName = user.name || user.email?.split('@')[0] || 'User';
  const userRole = roleLabels[user.role] || 'Super Admin';
  const initials = userName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  return (
    <header className="navbar">
      <div className="navbar-left">
        {onToggleSidebar && (
          <button className="icon-btn navbar-toggle" onClick={onToggleSidebar} aria-label="Toggle sidebar">
            <Menu size={20} />
          </button>
        )}
      </div>

      <div className="navbar-right">
        <div className="profile-menu">
          <div className="profile-info">
            <span className="profile-name">{userName}</span>
            <span className="profile-role">{userRole}</span>
          </div>
          <div className="avatar">{initials || 'U'}</div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
