import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Link, useSearchParams } from 'react-router-dom';
import {
  IndianRupee, Receipt, TrendingUp, TrendingDown, Wallet, Warehouse, PackageCheck, Store, ShoppingCart,
  Truck, Settings2, RefreshCw, AlertTriangle, ArrowRight, ArrowLeft, Package
} from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import WeekBarChart from '../components/common/WeekBarChart';
import { Kpi, Panel } from '../components/common/DashboardParts';
import { useCostingUnit, COSTING_UNITS } from '../context/CostingUnitContext';
import './Dashboard.css';

const money = (n) => (Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
const money2 = (n) => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Loss shown as −₹810.00 instead of ₹-810.00
const signed2 = (n) => `${Number(n) < 0 ? '−' : ''}₹${money2(Math.abs(Number(n) || 0))}`;
const fmtNum = (n) => (Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '-');

const Dashboard = () => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const userName = user.name || user.email?.split('@')[0] || 'User';
  // Super admin can open one store's dashboard from Stores Panels (?store=Name)
  const [searchParams] = useSearchParams();
  const viewStore = user.role === 'super_admin' || !user.role ? (searchParams.get('store') || '') : '';
  const isStore = user.role === 'store' || !!viewStore;
  const storeName = viewStore || (user.role === 'store' ? user.name || '' : '');

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pendingLoss, setPendingLoss] = useState(0);

  const { formatCost, getUnitLabel, getUnitName } = useCostingUnit();
  const [dashCostUnit, setDashCostUnit] = useState('theli');

  // Only the latest request may update the page (React dev mode fires the effect twice,
  // so an older failed request must not leave an error over freshly loaded data)
  const requestId = useRef(0);

  const fetchDashboard = async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError('');
    const q = isStore ? `?storeName=${encodeURIComponent(storeName)}` : '';
    const url = `${import.meta.env.VITE_API_URL}/dashboard${q}`;
    try {
      // One quick retry covers a server that is just restarting
      const res = await axios.get(url).catch(() => new Promise(r => setTimeout(r, 1500)).then(() => axios.get(url)));
      if (id !== requestId.current) return;
      setData(res.data);
      setError('');
      if (!isStore) {
        const pending = await axios.get(`${import.meta.env.VITE_API_URL}/loss/pending-count`).catch(() => null);
        if (id === requestId.current) setPendingLoss(pending ? pending.data.count : 0);
      }
    } catch (err) {
      if (id !== requestId.current) return;
      setError(err.response?.data?.message || 'Could not load the dashboard. Check that the backend server is running.');
    }
    if (id === requestId.current) setLoading(false);
  };

  useEffect(() => { fetchDashboard(); }, [storeName]);

  const todayStr = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
  const margin = data && data.month.amount > 0 ? (data.month.profit / data.month.amount) * 100 : 0;
  const weekTotal = data ? data.trend.reduce((a, t) => a + t.amount, 0) : 0;
  const topMax = data ? Math.max(...data.topProducts.map(p => p.amount), 0) : 0;

  return (
    <main className="page dash">
      <PageHeader
        title={isStore ? `${storeName} Dashboard` : 'Dashboard'}
        subtitle={viewStore ? `Store dashboard · viewing as ${userName} · ${todayStr}` : `Welcome back, ${userName} · ${todayStr}`}
      >
        {viewStore && <Link to="/stores" className="btn-outline"><ArrowLeft size={16} /> All Stores</Link>}
        <button type="button" className="btn-outline" onClick={fetchDashboard} disabled={loading}>
          <RefreshCw size={16} className={loading ? 'dash-spin' : ''} /> Refresh
        </button>
        <Link to="/sales" className="btn-primary"><Receipt size={16} /> {isStore ? 'New Sale' : 'Sales & Billing'}</Link>
      </PageHeader>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}
      {!isStore && pendingLoss > 0 && (
        <Link to="/waste-difference" className="alert alert-warning" style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8, textDecoration: 'none' }}>
          <AlertTriangle size={16} />
          <span><strong>{pendingLoss} waste / difference entr{pendingLoss === 1 ? 'y is' : 'ies are'}</strong> above the allowed limit and waiting for your approval.</span>
          <ArrowRight size={16} style={{ marginLeft: 'auto' }} />
        </Link>
      )}

      {!data ? (
        <div className="card card-body text-muted">{loading ? 'Loading dashboard...' : 'No data'}</div>
      ) : (
        <>
          {/* Headline numbers */}
          {(() => {
            const storePkts = data.storeStock.packets || 0;
            const storeKg = data.storeStock.weightKg || 0;
            const storeGrams = storeKg * 1000;
            const storeVal = data.storeStock.value || 0;

            let storeValDisplay = fmtNum(storePkts);
            let storeUnit = 'theli';
            let storeMeta = '';

            if (dashCostUnit === COSTING_UNITS.KG) {
              storeValDisplay = fmtNum(storeKg);
              storeUnit = 'KG';
              const rateKg = storeKg > 0 ? storeVal / storeKg : 0;
              storeMeta = `${fmtNum(storePkts)} theli · ₹${money2(rateKg)}/KG at cost`;
            } else if (dashCostUnit === COSTING_UNITS.GRAM) {
              storeValDisplay = fmtNum(storeGrams);
              storeUnit = 'g';
              const rateG = storeGrams > 0 ? storeVal / storeGrams : 0;
              storeMeta = `${fmtNum(storePkts)} theli · ₹${formatCost(rateG, 'gram')}/g at cost`;
            } else {
              const ratePkt = storePkts > 0 ? storeVal / storePkts : 0;
              storeMeta = `${fmtNum(storeKg)} KG · ₹${money2(ratePkt)}/theli at cost`;
            }

            const readyPkts = data.readyStock?.packets || 0;
            const readyKg = data.readyStock?.weightKg || 0;
            const readyGrams = readyKg * 1000;
            const readyVal = data.readyStock?.value || 0;

            let readyValDisplay = fmtNum(readyPkts);
            let readyUnit = 'theli';
            let readyMeta = '';

            if (dashCostUnit === COSTING_UNITS.KG) {
              readyValDisplay = fmtNum(readyKg);
              readyUnit = 'KG';
              const rateKg = readyKg > 0 ? readyVal / readyKg : 0;
              readyMeta = `${fmtNum(readyPkts)} theli · ₹${money2(rateKg)}/KG at cost`;
            } else if (dashCostUnit === COSTING_UNITS.GRAM) {
              readyValDisplay = fmtNum(readyGrams);
              readyUnit = 'g';
              const rateG = readyGrams > 0 ? readyVal / readyGrams : 0;
              readyMeta = `${fmtNum(readyPkts)} theli · ₹${formatCost(rateG, 'gram')}/g at cost`;
            } else {
              const ratePkt = readyPkts > 0 ? readyVal / readyPkts : 0;
              readyMeta = `${fmtNum(readyKg)} KG · ₹${money2(ratePkt)}/theli at cost`;
            }

            const rawKg = data.rawStock?.kg || 0;
            const rawVal = data.rawStock?.value || 0;
            let rawCostText = `₹${money(rawVal)}`;
            if (rawKg > 0) {
              const rawRateKg = rawVal / rawKg;
              if (dashCostUnit === COSTING_UNITS.GRAM) {
                rawCostText += ` (₹${formatCost(rawRateKg / 1000, 'gram')}/g)`;
              } else if (dashCostUnit === COSTING_UNITS.KG) {
                rawCostText += ` (₹${money2(rawRateKg)}/KG)`;
              }
            }

            return (
              <div className={`kpi-grid dash-kpis ${isStore ? 'cols-3' : 'cols-4'}`}>
                <Kpi color="var(--color-primary)" icon={IndianRupee} label="Today's Sales" value={`₹${money(data.today.amount)}`}
                  meta={`${data.today.bills} bill${data.today.bills !== 1 ? 's' : ''} · ${fmtNum(data.today.theli)} theli`} to="/sales" />
                <Kpi color="#2a78d6" icon={Receipt} label="This Month" value={`₹${money(data.month.amount)}`}
                  meta={`${data.month.bills} bill${data.month.bills !== 1 ? 's' : ''} · ${fmtNum(data.month.theli)} theli`} to="/sales" />
                <Kpi color={data.month.profit >= 0 ? 'var(--color-success)' : 'var(--color-danger)'} icon={data.month.profit >= 0 ? TrendingUp : TrendingDown}
                  label={data.month.profit >= 0 ? 'Month Profit' : 'Month Loss'} value={`₹${money(Math.abs(data.month.profit))}`}
                  meta={data.month.amount > 0 ? `${margin.toFixed(1)}% margin` : 'No sales yet this month'} />
                <Kpi color="var(--color-warning)" icon={Wallet} label="Udhar / Pending" value={`₹${money(data.unpaid.amount)}`}
                  meta={`${data.unpaid.bills} unpaid bill${data.unpaid.bills !== 1 ? 's' : ''}`} to="/sales" />
                <Kpi color="#7c5cd6" icon={Store} label={isStore ? 'Stock in Store' : 'Store Stock'} value={storeValDisplay} unit={storeUnit}
                  meta={storeMeta} to="/sales" />
                {isStore ? (
                  <Kpi color="#eb6834" icon={Truck} label="Incoming" value={data.incoming.count} unit={data.incoming.count === 1 ? 'dispatch' : 'dispatches'}
                    meta={data.incoming.count > 0 ? `${fmtNum(data.incoming.packets)} theli to receive` : 'Nothing on the way'} to="/sales" />
                ) : (
                  <>
                    <Kpi color="#0f9d8a" icon={Warehouse} label="Raw Stock" value={fmtNum(data.rawStock.kg)} unit="KG"
                      meta={`${rawCostText} · ${fmtNum(data.rawStock.withPackagingKg)} KG with packaging`} to="/stocks" />
                    <Kpi color="#eb6834" icon={PackageCheck} label={dashCostUnit === COSTING_UNITS.KG ? "Ready Stock (Godown)" : dashCostUnit === COSTING_UNITS.GRAM ? "Ready Stock (Godown)" : "Ready Theli (Godown)"} value={readyValDisplay} unit={readyUnit}
                      meta={readyMeta} />
                    <Kpi color="#64748b" icon={ShoppingCart} label="Pending Purchases" value={data.pendingPurchases.count}
                      meta={`₹${money(data.pendingPurchases.amount)} · ${data.activeRuns} machine${data.activeRuns !== 1 ? 's' : ''} running`} to="/purchases" />
                  </>
                )}
              </div>
            );
          })()}

          {/* Sales trend + best sellers */}
          <div className="dash-grid">
            <Panel
              title="Sales · last 7 days"
              className="dash-span-2"
              action={<span className="dash-head-meta">₹{money(weekTotal)} total</span>}
            >
              {weekTotal > 0
                ? <WeekBarChart trend={data.trend} label="Sales for the last 7 days" formatValue={v => `₹${money(v)}`} formatSub={t => `${t.bills} bill${t.bills !== 1 ? 's' : ''}`} />
                : <p className="dash-empty">No sales in the last 7 days.</p>}
            </Panel>

            <Panel title="Top products · this month">
              {data.topProducts.length === 0 ? (
                <p className="dash-empty">No products sold this month.</p>
              ) : (
                <ul className="dash-list">
                  {data.topProducts.map(p => (
                    <li key={`${p.productName}-${p.packetSizeGrams}`} className="dash-top">
                      <div className="dash-top-row">
                        <span className="fw-600">{p.productName} <span className="text-muted">{p.packetSizeGrams}g</span></span>
                        <span className="fw-600">₹{money(p.amount)}</span>
                      </div>
                      <span className="dash-meter"><span style={{ width: `${topMax > 0 ? (p.amount / topMax) * 100 : 0}%` }} /></span>
                      {(() => {
                        const grams = p.packetSizeGrams || 200;
                        const kg = (p.theli * grams) / 1000;
                        let qtyText = `${fmtNum(p.theli)} theli`;
                        let rateSub = '';
                        if (dashCostUnit === COSTING_UNITS.KG) {
                          qtyText = `${fmtNum(kg)} KG · ${fmtNum(p.theli)} theli`;
                          const profKg = kg > 0 ? p.profit / kg : 0;
                          rateSub = ` (₹${money2(Math.abs(profKg))}/KG)`;
                        } else if (dashCostUnit === COSTING_UNITS.GRAM) {
                          qtyText = `${fmtNum(p.theli * grams)} g · ${fmtNum(p.theli)} theli`;
                          const profG = (p.theli * grams) > 0 ? p.profit / (p.theli * grams) : 0;
                          rateSub = ` (₹${formatCost(Math.abs(profG), 'gram')}/g)`;
                        } else {
                          const profPkt = p.theli > 0 ? p.profit / p.theli : 0;
                          rateSub = ` (₹${money2(Math.abs(profPkt))}/theli)`;
                        }
                        return (
                          <div className="dash-top-row cell-sub">
                            <span>{qtyText}</span>
                            <span className={p.profit >= 0 ? 'text-success' : 'text-danger'}>
                              {p.profit >= 0 ? 'profit' : 'loss'} ₹{money(Math.abs(p.profit))}{rateSub}
                            </span>
                          </div>
                        );
                      })()}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          {/* Recent bills + side panels */}
          <div className="dash-grid">
            <Panel
              title="Recent sales"
              className="dash-span-2"
              action={<Link to="/sales" className="dash-link">View all <ArrowRight size={14} /></Link>}
            >
              {data.recentSales.length === 0 ? (
                <p className="dash-empty">No sales yet.</p>
              ) : (
                <div className="table-card dash-table">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Bill</th>
                        <th>Customer</th>
                        <th className="text-right">Theli</th>
                        <th className="text-right">Amount</th>
                        <th className="text-right">Profit</th>
                        <th>Payment</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recentSales.map(s => (
                        <tr key={s._id}>
                          <td data-label="Bill" className="cell-primary">
                            {s.saleId}
                            <span className="cell-sub" style={{ fontWeight: 400 }}>{fmtDate(s.saleDate)}</span>
                          </td>
                          <td data-label="Customer">{s.customerName}</td>
                          <td data-label="Theli" className="text-right">{fmtNum(s.theli)}</td>
                          <td data-label="Amount" className="text-right fw-600">₹{money2(s.amount)}</td>
                          <td data-label="Profit" className={`text-right ${s.profit >= 0 ? 'text-success' : 'text-danger'}`}>{signed2(s.profit)}</td>
                          <td data-label="Payment">
                            <span className={`badge ${s.paymentStatus === 'Paid' ? 'badge-success' : 'badge-warning'}`}>{s.paymentStatus}</span>
                            <span className="cell-sub">{s.paymentMode}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>

            <div className="dash-side">
              {isStore ? (
                <>
                  <Panel title="Stock in store">
                    {data.storeStock.products.length === 0 ? (
                      <p className="dash-empty">No ready stock in this store.</p>
                    ) : (
                      <ul className="dash-list">
                        {data.storeStock.products.map(p => (
                          <li key={`${p.productName}-${p.packetSizeGrams}`} className="dash-row">
                            <span className="dash-row-icon"><Package size={15} /></span>
                            <span className="dash-row-main">
                              <span className="fw-600">{p.productName} {p.packetSizeGrams}g</span>
                              <span className="cell-sub">{fmtNum(p.weightKg)} KG</span>
                            </span>
                            <span className={`badge ${p.packets <= 10 ? 'badge-warning' : 'badge-success'}`}>{fmtNum(p.packets)} theli</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Panel>
                  <Panel title="Incoming dispatches">
                    {data.incoming.list.length === 0 ? (
                      <p className="dash-empty">Nothing on the way.</p>
                    ) : (
                      <ul className="dash-list">
                        {data.incoming.list.map(d => (
                          <li key={d._id} className="dash-row">
                            <span className="dash-row-icon orange"><Truck size={15} /></span>
                            <span className="dash-row-main">
                              <span className="fw-600">{d.productType} {d.packetSizeGrams}g</span>
                              <span className="cell-sub">{d.dispatchId} · {fmtDate(d.dispatchedAt)}</span>
                            </span>
                            <span className="fw-600">{fmtNum(d.packets)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Panel>
                </>
              ) : (
                <>
                  <Panel title="Sales by store · this month">
                    {data.storeSales.length === 0 ? (
                      <p className="dash-empty">No sales this month.</p>
                    ) : (
                      <ul className="dash-list">
                        {data.storeSales.map(st => (
                          <li key={st.name} className="dash-row">
                            <span className="dash-row-icon">{st.name === 'Packaging Godown' ? <Warehouse size={15} /> : <Store size={15} />}</span>
                            <span className="dash-row-main">
                              <span className="fw-600">{st.name}</span>
                              <span className="cell-sub">{fmtNum(st.theli)} theli</span>
                            </span>
                            <span className="fw-600">₹{money(st.amount)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Panel>
                  <Panel title="Needs attention">
                    {data.rawStock.lowBatches.length === 0 && data.incoming.count === 0 && data.activeRuns === 0 ? (
                      <p className="dash-empty">All good — nothing needs attention.</p>
                    ) : (
                      <ul className="dash-list">
                        {data.rawStock.lowBatches.map(b => (
                          <li key={b.batchId} className="dash-row">
                            <span className="dash-row-icon warn"><AlertTriangle size={15} /></span>
                            <span className="dash-row-main">
                              <span className="fw-600">{b.batchId} low</span>
                              <span className="cell-sub">{b.productName} · {fmtNum(b.remainingQuantity)} of {fmtNum(b.purchasedQuantity)} KG left</span>
                            </span>
                          </li>
                        ))}
                        {data.incoming.count > 0 && (
                          <li className="dash-row">
                            <span className="dash-row-icon orange"><Truck size={15} /></span>
                            <span className="dash-row-main">
                              <span className="fw-600">{data.incoming.count} dispatch{data.incoming.count !== 1 ? 'es' : ''} not received</span>
                              <span className="cell-sub">{fmtNum(data.incoming.packets)} theli on the way to stores</span>
                            </span>
                          </li>
                        )}
                        {data.activeRuns > 0 && (
                          <li className="dash-row">
                            <span className="dash-row-icon"><Settings2 size={15} /></span>
                            <span className="dash-row-main">
                              <span className="fw-600">{data.activeRuns} machine run{data.activeRuns !== 1 ? 's' : ''} in progress</span>
                              <span className="cell-sub">running or paused in packaging</span>
                            </span>
                          </li>
                        )}
                      </ul>
                    )}
                  </Panel>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </main>
  );
};

export default Dashboard;
