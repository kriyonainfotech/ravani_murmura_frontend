import React from 'react';

const fmtDate = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
const dayLabel = (key) => new Date(`${key}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short' });

// One bar per day ({ date: 'YYYY-MM-DD', amount, bills }). Single series, so no legend;
// the value shows in a tooltip on hover / tap. Styles live in pages/Dashboard.css.
const WeekBarChart = ({ trend, formatValue, formatSub, label = 'Values' }) => {
  const max = Math.max(...trend.map(t => t.amount), 0);
  const todayKey = trend.length ? trend[trend.length - 1].date : '';
  return (
    <div className="dash-chart" role="img" aria-label={`${label}: ${trend.map(t => `${dayLabel(t.date)} ${formatValue(t.amount)}`).join(', ')}`}>
      {trend.map(t => {
        const pct = max > 0 ? Math.max(t.amount > 0 ? 3 : 0, (t.amount / max) * 100) : 0;
        return (
          <div key={t.date} className={`dash-bar-col ${t.date === todayKey ? 'today' : ''}`} tabIndex={0}>
            <div className="dash-bar-track">
              <span className="dash-tip">
                <strong>{formatValue(t.amount)}</strong>
                <small>{formatSub(t)} · {fmtDate(t.date)}</small>
              </span>
              <span className="dash-bar" style={{ height: `${pct}%` }} />
            </div>
            <span className="dash-bar-label">{t.date === todayKey ? 'Today' : dayLabel(t.date)}</span>
          </div>
        );
      })}
    </div>
  );
};

export default WeekBarChart;
