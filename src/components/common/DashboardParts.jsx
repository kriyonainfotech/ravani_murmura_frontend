import React from 'react';
import { Link } from 'react-router-dom';

// Building blocks shared by the main and packaging dashboards (styles in pages/Dashboard.css)
export const Kpi = ({ color, icon: Icon, label, value, unit, meta, to }) => {
  const body = (
    <>
      <span className="kpi-icon"><Icon size={18} /></span>
      <p className="kpi-label">{label}</p>
      <p className="kpi-value">{value}{unit && <span> {unit}</span>}</p>
      {meta && <p className="kpi-meta">{meta}</p>}
    </>
  );
  return to
    ? <Link to={to} className="kpi-card dash-kpi-link" style={{ '--kpi-color': color }}>{body}</Link>
    : <div className="kpi-card" style={{ '--kpi-color': color }}>{body}</div>;
};

export const Panel = ({ title, action, children, className = '' }) => (
  <section className={`card dash-panel ${className}`}>
    <div className="dash-panel-head">
      <h3 className="card-title">{title}</h3>
      {action}
    </div>
    <div className="dash-panel-body">{children}</div>
  </section>
);
