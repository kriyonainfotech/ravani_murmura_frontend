import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import {
  Inbox, Warehouse, Disc3, Settings2, PackageCheck, Truck, AlertTriangle, RefreshCw, ArrowRight, Package, Play, Pause
} from 'lucide-react';
import PageHeader from '../../../components/common/PageHeader';
import WeekBarChart from '../../../components/common/WeekBarChart';
import { Kpi, Panel } from '../../../components/common/DashboardParts';
import { useCostingUnit, COSTING_UNITS } from '../../../context/CostingUnitContext';
import '../../Dashboard.css';

const fmtNum = (n) => (Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '-');
const fmtTime = (d) => (d ? new Date(d).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '');

// Packaging panel home: what is arriving, what is on the machines, what was packed and sent out
const PackagingHome = () => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const userName = user.name || user.email?.split('@')[0] || 'User';
  const isPanel = user.role === 'packaging';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pkgCostUnit, setPkgCostUnit] = useState('theli');
  const { convertCost, formatCost, getUnitLabel, getUnitName } = useCostingUnit();

  const fetchDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const q = isPanel && user.id ? `?panelId=${user.id}` : '';
      const res = await axios.get(`${import.meta.env.VITE_API_URL}/dashboard/packaging${q}`);
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load the dashboard');
    }
    setLoading(false);
  };

  useEffect(() => { fetchDashboard(); }, []);

  const todayStr = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
  const weekTotal = data ? data.trend.reduce((a, t) => a + t.amount, 0) : 0;
  const readyMax = data ? Math.max(...data.ready.products.map(p => p.packets), 0) : 0;
  const attention = data ? data.incoming.count + data.godown.noRolls.length + data.machines.paused : 0;

  // Next jobs, in the order the work happens, each with one button
  const todo = [];
  if (data) {
    if (data.incoming.count > 0) {
      todo.push({ key: 'receive', icon: Inbox, color: 'orange', text: `${data.incoming.count} ${data.incoming.count !== 1 ? 'deliveries' : 'delivery'} to receive`, sub: `${fmtNum(data.incoming.kg)} KG · ${fmtNum(data.incoming.rolls)} rolls`, to: '/packaging/requests', btn: 'Receive' });
    }
    const running = data.machines.board.filter(m => m.run);
    if (running.length > 0) {
      todo.push({ key: 'finish', icon: Settings2, color: 'orange', text: `${running.length} machine${running.length !== 1 ? 's' : ''} running`, sub: 'Finish when packing is done', to: '/packaging/machine', btn: 'Finish' });
    }
    const idle = data.machines.board.filter(m => m.isActive && !m.run).length;
    const freeKg = Number(data.godown.rawKg) || 0; // already excludes what is loaded on machines
    if (idle > 0 && freeKg > 0) {
      todo.push({ key: 'start', icon: Play, color: '', text: `${idle} machine${idle !== 1 ? 's' : ''} free`, sub: `${fmtNum(freeKg)} KG raw material waiting`, to: '/packaging/machine', btn: 'Start' });
    }
    if (data.ready.packets > 0 || data.ready.weightKg > 0) {
      const readyTxt = pkgCostUnit === COSTING_UNITS.KG
        ? `${fmtNum(data.ready.weightKg)} KG ready`
        : pkgCostUnit === COSTING_UNITS.GRAM
        ? `${fmtNum(data.ready.weightKg * 1000)} GM ready`
        : `${fmtNum(data.ready.packets)} theli ready`;
      todo.push({ key: 'send', icon: Truck, color: '', text: readyTxt, sub: 'Send to a store', to: '/packaging/dispatch', btn: 'Send' });
    }
  }

  return (
    <main className="page dash">
      <PageHeader title={isPanel ? `${userName} Dashboard` : 'Packaging Dashboard'} subtitle={`Welcome back, ${userName} · ${todayStr}`}>
        <button type="button" className="btn-outline" onClick={fetchDashboard} disabled={loading}>
          <RefreshCw size={16} className={loading ? 'dash-spin' : ''} /> Refresh
        </button>
        <Link to="/packaging/machine" className="btn-primary"><Settings2 size={16} /> Machines</Link>
      </PageHeader>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      {!data ? (
        <div className="card card-body text-muted">{loading ? 'Loading dashboard...' : 'No data'}</div>
      ) : (
        <>
          <div className="todo-card">
            <p className="todo-title">To do now</p>
            {todo.length === 0 ? (
              <p className="dash-empty" style={{ margin: 0 }}>Nothing to do right now.</p>
            ) : (
              <ul className="todo-list">
                {todo.map(t => (
                  <li key={t.key} className="todo-row">
                    <span className={`dash-row-icon ${t.color}`}><t.icon size={16} /></span>
                    <span className="dash-row-main">
                      <span className="fw-600">{t.text}</span>
                      <span className="cell-sub">{t.sub}</span>
                    </span>
                    <Link to={t.to} className="btn-primary btn-sm">{t.btn} <ArrowRight size={14} /></Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {(() => {
            const todayTheli = data.today.theli || 0;
            const todayKg = data.today.readyKg || 0;
            const readyTheli = data.ready.packets || 0;
            const readyKg = data.ready.weightKg || 0;

            let todayVal = fmtNum(todayTheli);
            let todayUnit = 'theli';
            let readyVal = fmtNum(readyTheli);
            let readyUnit = 'theli';

            if (pkgCostUnit === COSTING_UNITS.KG) {
              todayVal = fmtNum(todayKg);
              todayUnit = 'KG';
              readyVal = fmtNum(readyKg);
              readyUnit = 'KG';
            } else if (pkgCostUnit === COSTING_UNITS.GRAM) {
              todayVal = fmtNum(todayKg * 1000);
              todayUnit = 'g';
              readyVal = fmtNum(readyKg * 1000);
              readyUnit = 'g';
            }

            return (
              <div className="kpi-grid dash-kpis cols-4">
                <Kpi color="#eb6834" icon={Inbox} label="Requests to Receive" value={data.incoming.count}
                  meta={data.incoming.count > 0 ? `${fmtNum(data.incoming.kg)} KG · ${fmtNum(data.incoming.rolls)} rolls on the way` : 'Nothing on the way'} to="/packaging/requests" />
                <Kpi color="#0f9d8a" icon={Warehouse} label="Raw in Godown" value={fmtNum(data.godown.rawKg)} unit="KG"
                  meta={`${fmtNum(data.godown.inMachineKg)} KG loaded on machines`} to="/packaging/godown" />
                <Kpi color="#2a78d6" icon={Disc3} label="Rolls in Godown" value={fmtNum(data.godown.rolls)}
                  meta={`${data.godown.batches} batch${data.godown.batches !== 1 ? 'es' : ''} in godown`} to="/packaging/godown" />
                <Kpi color="var(--color-warning)" icon={Settings2} label="Machines Running" value={data.machines.running} unit={`/ ${data.machines.total}`}
                  meta={data.machines.paused > 0 ? `${data.machines.paused} paused` : 'none paused'} to="/packaging/machine" />
                <Kpi color="var(--color-primary)" icon={Package} label="Packed Today" value={todayVal} unit={todayUnit}
                  meta={`${fmtNum(data.today.readyKg)} KG · ${data.today.runs} run${data.today.runs !== 1 ? 's' : ''}`} />
                <Kpi color="var(--color-success)" icon={PackageCheck} label="Ready Stock" value={readyVal} unit={readyUnit}
                  meta={`${fmtNum(data.ready.weightKg)} KG ready to dispatch`} to="/packaging/ready" />
                <Kpi color="#7c5cd6" icon={Truck} label="Dispatched Today" value={fmtNum(data.dispatch.todayPackets)} unit="theli"
                  meta={`${data.dispatch.todayCount} challan${data.dispatch.todayCount !== 1 ? 's' : ''}`} to="/packaging/dispatch" />
                <Kpi color={data.month.wastagePct > 5 ? 'var(--color-danger)' : '#64748b'} icon={AlertTriangle} label="Wastage · Month" value={fmtNum(data.month.wastageKg)} unit="KG"
                  meta={data.month.rawKg > 0 ? `${fmtNum(data.month.wastagePct)}% of ${fmtNum(data.month.rawKg)} KG raw used` : 'No runs this month'} />
              </div>
            );
          })()}

          <div className="dash-grid">
            <Panel title="Packed · last 7 days" className="dash-span-2" action={<span className="dash-head-meta">{fmtNum(weekTotal)} theli</span>}>
              {weekTotal > 0
                ? <WeekBarChart trend={data.trend} label="Theli packed in the last 7 days" formatValue={v => `${fmtNum(v)} theli`} formatSub={t => `${t.bills} run${t.bills !== 1 ? 's' : ''}`} />
                : <p className="dash-empty">Nothing packed in the last 7 days.</p>}
            </Panel>

            <Panel title="Machines now" action={<Link to="/packaging/machine" className="dash-link">Open <ArrowRight size={14} /></Link>}>
              {data.machines.board.length === 0 ? (
                <p className="dash-empty">No machines set up yet.</p>
              ) : (
                <ul className="dash-list">
                  {data.machines.board.map(m => {
                    const paused = m.run?.status === 'PAUSED';
                    return (
                      <li key={m.code} className="dash-row">
                        <span className={`dash-row-icon ${m.run ? (paused ? '' : 'orange') : ''}`}>
                          {m.run ? (paused ? <Pause size={15} /> : <Play size={15} />) : <Settings2 size={15} />}
                        </span>
                        <span className="dash-row-main">
                          <span className="fw-600">{m.name}</span>
                          <span className="cell-sub">
                            {!m.isActive ? 'Turned off'
                              : m.run ? `${m.run.stockBatchId} · ${fmtNum(m.run.plannedRawQuantity)} KG · roll ${m.run.rolls} · since ${fmtTime(m.run.startTime)}`
                              : 'Idle'}
                          </span>
                        </span>
                        <span className={`badge ${!m.isActive ? 'badge-neutral' : m.run ? (paused ? 'badge-info' : 'badge-warning') : 'badge-neutral'}`}>
                          {!m.isActive ? 'Off' : m.run ? (paused ? 'Paused' : 'Running') : 'Idle'}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          </div>

          <div className="dash-grid">
            <Panel title="Recent dispatches" className="dash-span-2" action={<Link to="/packaging/dispatch" className="dash-link">View all <ArrowRight size={14} /></Link>}>
              {data.dispatch.recent.length === 0 ? (
                <p className="dash-empty">No dispatches in the last 7 days.</p>
              ) : (
                <div className="table-card dash-table">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Challan</th>
                        <th>Product</th>
                        <th>Store</th>
                        <th className="text-right">Theli</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.dispatch.recent.map(d => (
                        <tr key={d._id}>
                          <td data-label="Challan" className="cell-primary">
                            {d.dispatchId}
                            <span className="cell-sub" style={{ fontWeight: 400 }}>{fmtDate(d.dispatchedAt)}</span>
                          </td>
                          <td data-label="Product">{d.productType} {d.packetSizeGrams}g</td>
                          <td data-label="Store">{d.destinationStore}</td>
                          <td data-label="Theli" className="text-right fw-600">{fmtNum(d.packets)}</td>
                          <td data-label="Status">
                            <span className={`badge ${d.received ? 'badge-success' : 'badge-warning'}`}>{d.received ? 'Received' : 'On the way'}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>

            <div className="dash-side">
              <Panel title="Ready stock">
                {data.ready.products.length === 0 ? (
                  <p className="dash-empty">No ready theli in stock.</p>
                ) : (
                  <ul className="dash-list">
                    {data.ready.products.map(p => (
                      <li key={`${p.productName}-${p.packetSizeGrams}`} className="dash-top">
                        <div className="dash-top-row">
                          <span className="fw-600">{p.productName} <span className="text-muted">{p.packetSizeGrams}g</span></span>
                          <span className="fw-600">{fmtNum(p.packets)} theli</span>
                        </div>
                        <span className="dash-meter"><span style={{ width: `${readyMax > 0 ? (p.packets / readyMax) * 100 : 0}%` }} /></span>
                        <div className="dash-top-row cell-sub"><span>{fmtNum(p.weightKg)} KG</span></div>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>

              <Panel title="Needs attention">
                {attention === 0 ? (
                  <p className="dash-empty">All good — nothing needs attention.</p>
                ) : (
                  <ul className="dash-list">
                    {data.incoming.list.map(r => (
                      <li key={r._id} className="dash-row">
                        <span className="dash-row-icon orange"><Inbox size={15} /></span>
                        <span className="dash-row-main">
                          <span className="fw-600">Receive {r.stockBatchId}</span>
                          <span className="cell-sub">{r.productName} · {fmtNum(r.sentQuantity)} KG · {fmtNum(r.packagingRollQuantity)} rolls · sent {fmtDate(r.dispatchedAt)}</span>
                        </span>
                      </li>
                    ))}
                    {data.godown.noRolls.map(b => (
                      <li key={b.batchId} className="dash-row">
                        <span className="dash-row-icon warn"><Disc3 size={15} /></span>
                        <span className="dash-row-main">
                          <span className="fw-600">{b.batchId} has no rolls</span>
                          <span className="cell-sub">{fmtNum(b.rawKg)} KG raw waiting · ask for rolls</span>
                        </span>
                      </li>
                    ))}
                    {data.machines.paused > 0 && (
                      <li className="dash-row">
                        <span className="dash-row-icon"><Pause size={15} /></span>
                        <span className="dash-row-main">
                          <span className="fw-600">{data.machines.paused} machine{data.machines.paused !== 1 ? 's' : ''} paused</span>
                          <span className="cell-sub">resume or complete the run</span>
                        </span>
                      </li>
                    )}
                  </ul>
                )}
              </Panel>
            </div>
          </div>
        </>
      )}
    </main>
  );
};

export default PackagingHome;
