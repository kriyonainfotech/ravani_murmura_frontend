const fs = require('fs');
let code = fs.readFileSync('src/pages/packaging/tabs/MachineTab.jsx', 'utf8');

// 1. Add states
code = code.replace(
  'const [activeRuns, setActiveRuns] = useState([]);',
  'const [activeRuns, setActiveRuns] = useState([]);\n  const [historyRuns, setHistoryRuns] = useState([]);\n  const [showInfoModal, setShowInfoModal] = useState(false);\n  const [infoRun, setInfoRun] = useState(null);'
);

// 2. Add fetch function
const fetchHistoryFunc = `
  const fetchHistoryRuns = async () => {
    try {
      const res = await axios.get(\`\${import.meta.env.VITE_API_URL}/machine/history\`);
      setHistoryRuns(res.data);
    } catch (err) {
      console.error(err);
    }
  };
`;

code = code.replace(
  'const fetchActiveRuns = async () => {',
  fetchHistoryFunc + '\n  const fetchActiveRuns = async () => {'
);

// 3. Update useEffect
code = code.replace(
  'fetchActiveRuns();\n    fetchGodownStock();',
  'fetchActiveRuns();\n    fetchHistoryRuns();\n    fetchGodownStock();'
);

// 4. Update complete handler to fetch history
code = code.replace(
  'fetchActiveRuns();\n      fetchGodownStock();',
  'fetchActiveRuns();\n      fetchHistoryRuns();\n      fetchGodownStock();'
);

// 5. Add History Table and Modal JSX
const historyTable = `
      <h3 style={{ marginTop: '40px', color: 'var(--color-primary)' }}>Machine Run History</h3>
      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Run ID</th>
              <th>Batch ID</th>
              <th>Status</th>
              <th>Operator</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {historyRuns.map(run => (
              <tr key={run._id}>
                <td>{run.runId}</td>
                <td>{run.stockBatchId}</td>
                <td>
                  <span style={{ padding: '4px 8px', borderRadius: '4px', color: 'white', backgroundColor: run.status === 'COMPLETED' ? '#2ecc71' : '#e74c3c' }}>
                    {run.status}
                  </span>
                </td>
                <td>{run.operatorName}</td>
                <td>
                  <button onClick={() => { setInfoRun(run); setShowInfoModal(true); }} className="btn-secondary" style={{ padding: '4px 8px', fontSize: '12px' }}>Info</button>
                </td>
              </tr>
            ))}
            {historyRuns.length === 0 && (
              <tr><td colSpan="5" style={{ textAlign: 'center' }}>No history found.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {showInfoModal && infoRun && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: 'white', padding: '20px', borderRadius: '8px', width: '500px', maxHeight: '90vh', overflowY: 'auto' }}>
            <h3 style={{ marginTop: 0 }}>Run Details: {infoRun.runId}</h3>
            <p><strong>Machine Number:</strong> {infoRun.machineNumber}</p>
            <p><strong>Raw Batch:</strong> {infoRun.stockBatchId} ({infoRun.productName})</p>
            <p><strong>Status:</strong> {infoRun.status}</p>
            <p><strong>Operator:</strong> {infoRun.operatorName}</p>
            <hr />
            <p><strong>Planned Raw:</strong> {infoRun.plannedRawQuantity} KG</p>
            <p><strong>Total Rolls Mounted:</strong> {infoRun.mountedRolls ? infoRun.mountedRolls.length : 0}</p>
            <hr />
            {infoRun.status === 'COMPLETED' && (
              <>
                <p><strong>Actual Raw Consumed:</strong> {infoRun.actualRawConsumed} KG</p>
                <p><strong>Actual Rolls Consumed:</strong> {infoRun.actualRollsConsumed}</p>
                <p><strong>Ready Product:</strong> {infoRun.readyProductType} ({infoRun.packetSizeGrams}g)</p>
                <p><strong>Ready Weight:</strong> {infoRun.readyWeightKg} KG</p>
                <p><strong>Total Packets:</strong> {infoRun.totalReadyPackets}</p>
                <p><strong>Wastage:</strong> {infoRun.wastageWeightKg} KG ({infoRun.wastageReason})</p>
              </>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button onClick={() => setShowInfoModal(false)} className="btn-secondary">Close</button>
            </div>
          </div>
        </div>
      )}
`;

// Insert it right before {showStartModal && (
code = code.replace(
  '{showStartModal && (',
  historyTable + '\n\n      {showStartModal && ('
);

fs.writeFileSync('src/pages/packaging/tabs/MachineTab.jsx', code);
console.log('Success');
