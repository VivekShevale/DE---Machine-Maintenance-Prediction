import React, { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Download,
  Printer,
  Building2,
  HeartPulse,
  BarChart3,
  Wrench,
  Activity,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { useLiveMachines, useLiveAlerts, useMachineHistory } from '../hooks/useLiveData';
import { getMaintenance } from '../services/api';
import { useToast } from '../components/Toast';
import { EmptyState, ConnectionBadge } from '../components/States';
import {
  healthScore,
  healthStatus,
  estimateRul,
  recommend,
  healthBucketCounts,
} from '../utils/recommendations';
import { exportCSV, exportPDF, htmlKpis, htmlTable } from '../utils/exportUtils';

const REPORT_TYPES = [
  { id: 'fleet', label: 'Fleet Overview', icon: Building2 },
  { id: 'health', label: 'Machine Health', icon: HeartPulse },
  { id: 'prediction', label: 'Prediction', icon: BarChart3 },
  { id: 'maintenance', label: 'Maintenance', icon: Wrench },
  { id: 'sensor', label: 'Sensor', icon: Activity },
];

const HEALTH_COLORS = { healthy: '#22c55e', warning: '#f59e0b', critical: '#ef4444' };

const failureProbability = (m) =>
  m.prediction === 'Failure' ? Number(m.confidence) : 1 - Number(m.confidence);

const SENSORS = [
  { key: 'air_temperature', label: 'Air Temp (K)' },
  { key: 'process_temperature', label: 'Process Temp (K)' },
  { key: 'rotational_speed', label: 'Rotational Speed (rpm)' },
  { key: 'torque', label: 'Torque (Nm)' },
  { key: 'vibration_levels', label: 'Vibration' },
];

const Reports = () => {
  const toast = useToast();
  const { machines, isConnected } = useLiveMachines();
  const { alerts } = useLiveAlerts(200);
  const [reportType, setReportType] = useState('fleet');
  const [selectedMachine, setSelectedMachine] = useState('');
  const [maintenance, setMaintenance] = useState([]);

  const { history } = useMachineHistory(
    reportType === 'sensor' || reportType === 'health' ? selectedMachine : null,
    60
  );

  useEffect(() => {
    getMaintenance().then(setMaintenance).catch(() => setMaintenance([]));
  }, [reportType]);

  useEffect(() => {
    if (!selectedMachine && machines.length > 0) setSelectedMachine(machines[0].product_id);
  }, [machines, selectedMachine]);

  const buckets = useMemo(() => healthBucketCounts(machines), [machines]);
  const avgHealth = machines.length
    ? Math.round(machines.reduce((s, m) => s + healthScore(m), 0) / machines.length)
    : 0;
  const current = machines.find((m) => m.product_id === selectedMachine);
  const machineAlerts = alerts.filter((a) => a.machine_id === selectedMachine && !a.acknowledged);

  // -------------------------------------------------------------------------
  // Export helpers per report
  // -------------------------------------------------------------------------
  const buildFleetRows = () =>
    machines.map((m) => ({
      machine: m.product_id,
      status: healthStatus(m),
      prediction: m.prediction,
      health_score: healthScore(m),
      failure_probability: `${(failureProbability(m) * 100).toFixed(1)}%`,
      recommendation: recommend(m).recommendation,
      last_updated: new Date(m.timestamp).toLocaleString(),
    }));

  const buildPredictionRows = () =>
    machines.map((m) => ({
      machine: m.product_id,
      type: m.type,
      prediction: m.prediction,
      confidence: `${(m.confidence * 100).toFixed(1)}%`,
      failure_probability: `${(failureProbability(m) * 100).toFixed(1)}%`,
      timestamp: new Date(m.timestamp).toLocaleString(),
    }));

  const buildSensorRows = () =>
    history.map((r) => ({
      time: new Date(r.timestamp).toLocaleString(),
      air_temperature: r.air_temperature,
      process_temperature: r.process_temperature,
      rotational_speed: r.rotational_speed,
      torque: r.torque,
      vibration_levels: r.vibration_levels,
    }));

  const noData = machines.length === 0;

  const doExportCSV = () => {
    try {
      if (reportType === 'fleet') exportCSV(buildFleetRows(), { filename: 'fleet_report' });
      else if (reportType === 'prediction') exportCSV(buildPredictionRows(), { filename: 'prediction_report' });
      else if (reportType === 'maintenance') exportCSV(maintenance, { filename: 'maintenance_report' });
      else if (reportType === 'sensor') exportCSV(buildSensorRows(), { filename: `sensor_report_${selectedMachine}` });
      else if (reportType === 'health') {
        if (!current) throw new Error('No live data for the selected machine yet.');
        exportCSV(
          [
            { metric: 'Health Score', value: healthScore(current) },
            { metric: 'Status', value: healthStatus(current) },
            { metric: 'Prediction', value: current.prediction },
            { metric: 'Failure Probability', value: `${(failureProbability(current) * 100).toFixed(1)}%` },
            { metric: 'Confidence', value: `${(current.confidence * 100).toFixed(1)}%` },
            { metric: 'Remaining Useful Life (hrs)', value: estimateRul(current) },
            { metric: 'Active Alerts', value: machineAlerts.length },
            { metric: 'Recommendation', value: recommend(current).recommendation },
            ...SENSORS.map((s) => ({ metric: s.label, value: current[s.key] })),
          ],
          { filename: `machine_health_${selectedMachine}` }
        );
      }
      toast.success('Report exported to CSV');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const doExportPDF = () => {
    try {
      let title = '';
      let subtitle = '';
      let body = '';

      if (reportType === 'fleet') {
        title = 'Fleet Report';
        subtitle = `${machines.length} machines`;
        body =
          htmlKpis([
            { label: 'Total Machines', value: machines.length },
            { label: 'Healthy', value: buckets.healthy },
            { label: 'Warning', value: buckets.warning },
            { label: 'Critical', value: buckets.critical },
            { label: 'Avg Health', value: `${avgHealth}%` },
          ]) +
          '<h2>Machines</h2>' +
          htmlTable(buildFleetRows(), [
            { key: 'machine', label: 'Machine' },
            { key: 'status', label: 'Status' },
            { key: 'prediction', label: 'Prediction' },
            { key: 'health_score', label: 'Health' },
            { key: 'failure_probability', label: 'Failure Prob.' },
            { key: 'recommendation', label: 'Recommendation' },
          ]);
      } else if (reportType === 'prediction') {
        title = 'Prediction Report';
        const failures = machines.filter((m) => m.prediction === 'Failure').length;
        subtitle = 'Model: Fine-tuned Balanced Random Forest';
        body =
          htmlKpis([
            { label: 'Machines', value: machines.length },
            { label: 'Predicted Failures', value: failures },
            {
              label: 'Avg Confidence',
              value: `${machines.length ? ((machines.reduce((s, m) => s + m.confidence, 0) / machines.length) * 100).toFixed(1) : 0}%`,
            },
          ]) +
          '<h2>Predictions</h2>' +
          htmlTable(buildPredictionRows(), [
            { key: 'machine', label: 'Machine' },
            { key: 'type', label: 'Type' },
            { key: 'prediction', label: 'Prediction' },
            { key: 'confidence', label: 'Confidence' },
            { key: 'failure_probability', label: 'Failure Prob.' },
            { key: 'timestamp', label: 'Timestamp' },
          ]);
      } else if (reportType === 'maintenance') {
        title = 'Maintenance Report';
        const cost = maintenance.reduce((s, r) => s + (Number(r.cost) || 0), 0);
        subtitle = `${maintenance.length} records`;
        body =
          htmlKpis([
            { label: 'Records', value: maintenance.length },
            { label: 'Completed', value: maintenance.filter((r) => r.status === 'completed').length },
            { label: 'Upcoming', value: maintenance.filter((r) => ['scheduled', 'in-progress'].includes(r.status)).length },
            { label: 'Total Cost', value: `$${cost.toLocaleString()}` },
          ]) +
          '<h2>Records</h2>' +
          htmlTable(maintenance, [
            { key: 'date', label: 'Date' },
            { key: 'machine_name', label: 'Machine' },
            { key: 'type', label: 'Type' },
            { key: 'component', label: 'Component' },
            { key: 'status', label: 'Status' },
            { key: 'cost', label: 'Cost ($)' },
          ]);
      } else if (reportType === 'sensor') {
        title = `Sensor Report — ${selectedMachine}`;
        subtitle = `${history.length} readings`;
        body =
          '<h2>Sensor Statistics</h2>' +
          htmlTable(sensorStats, [
            { key: 'label', label: 'Sensor' },
            { key: 'min', label: 'Min' },
            { key: 'avg', label: 'Avg' },
            { key: 'max', label: 'Max' },
          ]) +
          '<h2>Recent Readings</h2>' +
          htmlTable(buildSensorRows().slice(-25), [
            { key: 'time', label: 'Time' },
            ...SENSORS.map((s) => ({ key: s.key, label: s.label })),
          ]);
      } else if (reportType === 'health') {
        if (!current) throw new Error('No live data for the selected machine yet.');
        title = `Machine Health Report — ${selectedMachine}`;
        subtitle = recommend(current).recommendation;
        body = htmlKpis([
          { label: 'Health Score', value: `${healthScore(current)}%` },
          { label: 'Status', value: healthStatus(current) },
          { label: 'Prediction', value: current.prediction },
          { label: 'Failure Probability', value: `${(failureProbability(current) * 100).toFixed(1)}%` },
          { label: 'RUL (hrs)', value: estimateRul(current) },
          { label: 'Active Alerts', value: machineAlerts.length },
        ]) +
          '<h2>Current Sensor Values</h2>' +
          htmlTable(
            SENSORS.map((s) => ({ sensor: s.label, value: current[s.key] })),
            [
              { key: 'sensor', label: 'Sensor' },
              { key: 'value', label: 'Value' },
            ]
          );
      }

      exportPDF({ title, subtitle, bodyHtml: body });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const sensorStats = useMemo(() => {
    return SENSORS.map((s) => {
      const vals = history.map((r) => Number(r[s.key])).filter((v) => !Number.isNaN(v));
      if (vals.length === 0) return { label: s.label, min: '—', avg: '—', max: '—' };
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
      return { label: s.label, min: min.toFixed(2), avg: avg.toFixed(2), max: max.toFixed(2) };
    });
  }, [history]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Reports &amp; Analytics</h1>
          <p className="text-gray-600">Generate live reports for machines or the whole fleet</p>
        </div>
        <div className="flex items-center gap-3">
          <ConnectionBadge connected={isConnected} />
          <button onClick={doExportCSV} className="mechanical-button-secondary flex items-center gap-2">
            <Download size={16} /> CSV
          </button>
          <button onClick={doExportPDF} className="mechanical-button flex items-center gap-2">
            <Printer size={16} /> PDF / Print
          </button>
        </div>
      </div>

      {/* Report type selector */}
      <div className="flex flex-wrap gap-2">
        {REPORT_TYPES.map((r) => {
          const Icon = r.icon;
          return (
            <button
              key={r.id}
              onClick={() => setReportType(r.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
                reportType === r.id
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
              }`}
            >
              <Icon size={16} /> {r.label}
            </button>
          );
        })}
      </div>

      {/* Machine filter (for per-machine reports) */}
      {(reportType === 'health' || reportType === 'sensor') && (
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-600">Machine:</span>
          <select
            value={selectedMachine}
            onChange={(e) => setSelectedMachine(e.target.value)}
            className="industrial-input"
          >
            {machines.map((m) => (
              <option key={m.product_id} value={m.product_id}>
                {m.product_id}
              </option>
            ))}
          </select>
        </div>
      )}

      {noData ? (
        <div className="bg-white rounded-xl border border-gray-200">
          <EmptyState
            icon={FileText}
            title="No live data yet"
            message="Start the backend and simulator so reports can be generated from real machine readings."
          />
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          {reportType === 'fleet' && <FleetReport machines={machines} buckets={buckets} avgHealth={avgHealth} />}
          {reportType === 'prediction' && <PredictionReport machines={machines} />}
          {reportType === 'maintenance' && <MaintenanceReport maintenance={maintenance} />}
          {reportType === 'sensor' && (
            <SensorReport machine={selectedMachine} history={history} stats={sensorStats} />
          )}
          {reportType === 'health' && (
            <HealthReport machine={current} alerts={machineAlerts} history={history} />
          )}
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Report bodies
// ---------------------------------------------------------------------------
const Kpi = ({ label, value, color = 'text-gray-900' }) => (
  <div className="bg-gray-50 rounded-lg p-4">
    <p className="text-sm text-gray-600">{label}</p>
    <p className={`text-2xl font-bold ${color}`}>{value}</p>
  </div>
);

const FleetReport = ({ machines, buckets, avgHealth }) => {
  const pie = [
    { name: 'Healthy', value: buckets.healthy, color: HEALTH_COLORS.healthy },
    { name: 'Warning', value: buckets.warning, color: HEALTH_COLORS.warning },
    { name: 'Critical', value: buckets.critical, color: HEALTH_COLORS.critical },
  ];
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Kpi label="Total Machines" value={machines.length} />
        <Kpi label="Healthy" value={buckets.healthy} color="text-green-600" />
        <Kpi label="Warning" value={buckets.warning} color="text-amber-600" />
        <Kpi label="Critical" value={buckets.critical} color="text-red-600" />
        <Kpi label="Avg Health" value={`${avgHealth}%`} />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <h3 className="font-semibold text-gray-900 mb-3">Health Distribution</h3>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={pie} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
                {pie.map((e) => (
                  <Cell key={e.name} fill={e.color} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div>
          <h3 className="font-semibold text-gray-900 mb-3">Health Score by Machine</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={machines.map((m) => ({ name: m.product_id, health: healthScore(m) }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 100]} />
              <Tooltip />
              <Bar dataKey="health" fill="#4f46e5" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      <ReportTable
        rows={machines}
        columns={[
          { key: 'product_id', label: 'Machine' },
          { key: '_status', label: 'Status', render: (m) => healthStatus(m) },
          { key: 'prediction', label: 'Prediction' },
          { key: '_health', label: 'Health', render: (m) => `${healthScore(m)}%` },
          { key: '_rec', label: 'Recommendation', render: (m) => recommend(m).recommendation },
        ]}
      />
    </div>
  );
};

const PredictionReport = ({ machines }) => {
  const failures = machines.filter((m) => m.prediction === 'Failure').length;
  const avgConf = machines.length
    ? (machines.reduce((s, m) => s + m.confidence, 0) / machines.length) * 100
    : 0;
  const confBuckets = [
    { name: '<60%', value: machines.filter((m) => m.confidence < 0.6).length },
    { name: '60–80%', value: machines.filter((m) => m.confidence >= 0.6 && m.confidence < 0.8).length },
    { name: '80–90%', value: machines.filter((m) => m.confidence >= 0.8 && m.confidence < 0.9).length },
    { name: '≥90%', value: machines.filter((m) => m.confidence >= 0.9).length },
  ];
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Kpi label="Machines" value={machines.length} />
        <Kpi label="Predicted Failures" value={failures} color="text-red-600" />
        <Kpi label="Avg Confidence" value={`${avgConf.toFixed(1)}%`} />
        <Kpi label="Model" value="BRF" />
      </div>
      <div>
        <h3 className="font-semibold text-gray-900 mb-3">Confidence Distribution</h3>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={confBuckets}>
            <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
            <XAxis dataKey="name" />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="value" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="text-sm text-gray-500">
        Model summary: Fine-tuned Balanced Random Forest classifier. Predictions and confidence are
        generated live by the backend for every incoming reading.
      </p>
      <ReportTable
        rows={machines}
        columns={[
          { key: 'product_id', label: 'Machine' },
          { key: 'type', label: 'Type' },
          { key: 'prediction', label: 'Prediction' },
          { key: '_conf', label: 'Confidence', render: (m) => `${(m.confidence * 100).toFixed(1)}%` },
          { key: '_fp', label: 'Failure Prob.', render: (m) => `${(failureProbability(m) * 100).toFixed(1)}%` },
        ]}
      />
    </div>
  );
};

const MaintenanceReport = ({ maintenance }) => {
  const cost = maintenance.reduce((s, r) => s + (Number(r.cost) || 0), 0);
  if (maintenance.length === 0)
    return <EmptyState icon={Wrench} title="No maintenance records" message="Log maintenance to populate this report." />;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Kpi label="Records" value={maintenance.length} />
        <Kpi label="Completed" value={maintenance.filter((r) => r.status === 'completed').length} color="text-green-600" />
        <Kpi label="Upcoming" value={maintenance.filter((r) => ['scheduled', 'in-progress'].includes(r.status)).length} color="text-amber-600" />
        <Kpi label="Total Cost" value={`$${cost.toLocaleString()}`} />
      </div>
      <ReportTable
        rows={maintenance.slice(0, 25)}
        columns={[
          { key: 'date', label: 'Date' },
          { key: 'machine_name', label: 'Machine' },
          { key: 'type', label: 'Type' },
          { key: 'component', label: 'Component' },
          { key: 'status', label: 'Status' },
          { key: '_cost', label: 'Cost', render: (r) => `$${Number(r.cost).toLocaleString()}` },
        ]}
      />
    </div>
  );
};

const SensorReport = ({ machine, history, stats }) => {
  const chartData = history.map((r) => ({
    time: new Date(r.timestamp).toLocaleTimeString(),
    air_temperature: r.air_temperature,
    process_temperature: r.process_temperature,
    torque: r.torque,
  }));
  return (
    <div className="space-y-6">
      <h3 className="font-semibold text-gray-900">Sensor statistics — {machine}</h3>
      <ReportTable
        rows={stats}
        columns={[
          { key: 'label', label: 'Sensor' },
          { key: 'min', label: 'Min' },
          { key: 'avg', label: 'Avg' },
          { key: 'max', label: 'Max' },
        ]}
      />
      {chartData.length > 1 ? (
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
            <XAxis dataKey="time" tick={{ fontSize: 11 }} />
            <YAxis />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey="air_temperature" name="Air Temp" stroke="#f87171" dot={false} />
            <Line type="monotone" dataKey="process_temperature" name="Process Temp" stroke="#fb923c" dot={false} />
            <Line type="monotone" dataKey="torque" name="Torque" stroke="#34d399" dot={false} />
          </LineChart>
        </ResponsiveContainer>
      ) : (
        <p className="text-sm text-gray-400 py-8 text-center">Collecting history for {machine}…</p>
      )}
    </div>
  );
};

const HealthReport = ({ machine, alerts, history }) => {
  if (!machine)
    return <EmptyState icon={HeartPulse} title="No live data" message="This machine hasn't reported a reading yet." />;
  const chartData = history.map((r) => ({
    time: new Date(r.timestamp).toLocaleTimeString(),
    torque: r.torque,
    vibration: r.vibration_levels,
  }));
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Kpi label="Health Score" value={`${healthScore(machine)}%`} />
        <Kpi label="Prediction" value={machine.prediction} color={machine.prediction === 'Failure' ? 'text-red-600' : 'text-green-600'} />
        <Kpi label="Failure Prob." value={`${(failureProbability(machine) * 100).toFixed(1)}%`} />
        <Kpi label="RUL (hrs)" value={estimateRul(machine)} />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 bg-blue-50 rounded-lg">
          <p className="text-sm text-gray-600">Recommendation</p>
          <p className="text-lg font-semibold text-gray-900">{recommend(machine).recommendation}</p>
        </div>
        <div className="p-4 bg-amber-50 rounded-lg">
          <p className="text-sm text-gray-600">Active Alerts</p>
          <p className="text-lg font-semibold text-gray-900">{alerts.length}</p>
        </div>
      </div>
      <ReportTable
        rows={SENSORS.map((s) => ({ sensor: s.label, value: machine[s.key] }))}
        columns={[
          { key: 'sensor', label: 'Sensor' },
          { key: 'value', label: 'Current Value' },
        ]}
      />
      {chartData.length > 1 && (
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
            <XAxis dataKey="time" tick={{ fontSize: 11 }} />
            <YAxis />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey="torque" name="Torque" stroke="#34d399" dot={false} />
            <Line type="monotone" dataKey="vibration" name="Vibration" stroke="#a78bfa" dot={false} />
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  );
};

const ReportTable = ({ rows, columns }) => (
  <div className="overflow-x-auto border border-gray-100 rounded-lg">
    <table className="w-full text-sm">
      <thead className="bg-gray-50 text-gray-500 text-left">
        <tr>
          {columns.map((c) => (
            <th key={c.key} className="px-4 py-2.5 font-medium">
              {c.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i} className="border-t border-gray-100">
            {columns.map((c) => (
              <td key={c.key} className="px-4 py-2.5 text-gray-700">
                {c.render ? c.render(row) : row[c.key]}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export default Reports;
