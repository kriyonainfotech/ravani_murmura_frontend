import React from 'react';
import { NavLink } from 'react-router-dom';

/** Godown (raw material) and Ready Stock are one "Stock" menu item — this switches between them. */
const StockSwitch = () => (
  <div className="tabs">
    <NavLink to="/packaging/godown" className={({ isActive }) => `tab ${isActive ? 'active' : ''}`}>Raw Material</NavLink>
    <NavLink to="/packaging/ready" className={({ isActive }) => `tab ${isActive ? 'active' : ''}`}>Ready Packets</NavLink>
  </div>
);

export default StockSwitch;
