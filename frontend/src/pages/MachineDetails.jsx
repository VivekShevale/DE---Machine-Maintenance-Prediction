import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Thermometer,
  RotateCw,
  Gauge,
  Activity,
  Clock,
  HeartPulse,
  ShieldAlert,
  Timer,
  Lightbulb,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { useLiveMachines, useMachineHistory, useLiveAlerts } from '../hooks/useLiveData';
import { getRegistryMachine } from '../services/api';
import { ConnectionBadge, EmptyState, SeverityBadge } from '../components/States';
import { healthScore, healthStatus, estimateRul, recommend } from '../utils/recommendations';

const HEALTH_COLORS = { healthy: '#22c55e', warning: '#f59e0b', critical: '#ef4444', unknown: '#9ca3af' };

const MachineDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { machines, isConnected } = useLiveMachines();
  const { history, loading: historyLoading } = useMachineHistory(id, 60);
  const { alerts } = useLiveAlerts(200);
  const [meta, setMeta] = useState(null);

  useEffect(() => {
    getRegistryMachine(id).then(setMeta).catch(() => setMeta(null));
  }, [id]);

  const machine = useMemo(() => machines.find((m) => m.product_id === id), [machines, id]);
  const activeAlerts = alerts.filter((a) => a.machine_id === id && !a.acknowledged);
  const failureProb = machine
    ? machine.prediction === 'Failure'
      ? machine.confidence
      : 1 - machine.confidence
    : 0;
  const rec = machine ? recommend(machine) : null;

  const chartData = useMemo(
    () =>
      history.map((r) => ({
        time: new Date(r.timestamp).toLocaleTimeString(),
        air_temperature: r.air_temperature,
        process_temperature: r.process_temperature,
        rotational_speed: r.rotational_speed,
        torque: r.torque,
        vibration_levels: r.vibration_levels,
      })),
    [history]
  );

  return (
    <div className="space-y-6">
      <button onClick={() => navigate('/machines')} className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900">
        <ArrowLeft size={16} /> Back to Machines
      </button>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{meta?.name || id}</h1>
          <p className="text-gray-600 text-sm">
            {id}
            {meta && (
              <>
                {' · '}
                {meta.machine_type || 'Machine'} · {meta.plant || '—'} · {meta.department || '—'}
              </>
            )}
          </p>
        </div>
        <ConnectionBadge connected={isConnected} />
      </div>

      {!machine ? (
        <div className="bg-white rounded-xl border border-gray-200">
          <EmptyState
            icon={HeartPulse}
            title={`No live data yet for "${id}"`}
            message="This machine hasn't reported a reading. Make sure it's connected and monitored on the Machines page, and that the simulator is running."
          />
        </div>
      ) : (
        <>
          {/* Health summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <SummaryCard
              icon={HeartPulse}
              label="Health Score"
              value={`${healthScore(machine)}%`}
              accent={HEALTH_COLORS[healthStatus(machine)]}
              sub={healthStatus(machine)}
            />
            <SummaryCard
              icon={ShieldAlert}
              label="Prediction"
              value={machine.prediction}
              accent={machine.prediction === 'Failure' ? '#ef4444' : '#22c55e'}
              sub={`${(machine.confidence * 100).toFixed(1)}% confidence`}
            />
            <SummaryCard
              icon={Activity}
              label="Failure Probability"
              value={`${(failureProb * 100).toFixed(1)}%`}
              accent="#f59e0b"
              sub={`${activeAlerts.length} active alert(s)`}
            />
            <SummaryCard
              icon={Timer}
              label="Remaining Useful Life"
              value={`${estimateRul(machine)} hrs`}
              accent="#6366f1"
              sub="estimated"
            />
          </div>

          {/* Recommendation banner */}
          <div
            className={`rounded-xl border p-5 flex items-center gap-4 ${
              machine.prediction === 'Failure' ? 'bg-red-50 border-red-200' : 'bg-blue-50 border-blue-200'
            }`}
          >
            <Lightbulb size={22} className={machine.prediction === 'Failure' ? 'text-red-600' : 'text-blue-600'} />
            <div className="flex-1">
              <p className="text-sm text-gray-600">Maintenance recommendation</p>
              <p className="text-lg font-semibold text-gray-900">{rec.recommendation}</p>
            </div>
            <SeverityBadge severity={rec.severity} />
          </div>

          {/* Active alerts */}
          {activeAlerts.length > 0 && (
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h3 className="text-lg font-semibold text-gray-900 mb-3">Active Alerts</h3>
              <div className="space-y-2">
                {activeAlerts.map((a) => (
                  <div key={a.id} className="flex items-center justify-between p-3 rounded-lg bg-gray-50">
                    <span className="text-sm text-gray-700">{a.message}</span>
                    <SeverityBadge severity={a.severity} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Current sensor values */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <Stat icon={Thermometer} label="Air Temperature" value={`${machine.air_temperature} K`} color="#f87171" />
            <Stat icon={Thermometer} label="Process Temperature" value={`${machine.process_temperature} K`} color="#fb923c" />
            <Stat icon={RotateCw} label="Rotational Speed" value={`${machine.rotational_speed} rpm`} color="#60a5fa" />
            <Stat icon={Gauge} label="Torque" value={`${machine.torque} Nm`} color="#34d399" />
            <Stat icon={Activity} label="Vibration" value={machine.vibration_levels} color="#a78bfa" />
            <Stat icon={Clock} label="Operational Hours" value={`${machine.operational_hours} hrs`} color="#fbbf24" />
          </div>

          {/* History chart */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Sensor history &amp; trends</h3>
            {chartData.length > 1 ? (
              <ResponsiveContainer width="100%" height={340}>
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="time" tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Line yAxisId="left" type="monotone" dataKey="air_temperature" name="Air Temp (K)" stroke="#f87171" dot={false} />
                  <Line yAxisId="left" type="monotone" dataKey="process_temperature" name="Process Temp (K)" stroke="#fb923c" dot={false} />
                  <Line yAxisId="right" type="monotone" dataKey="rotational_speed" name="RPM" stroke="#60a5fa" dot={false} />
                  <Line yAxisId="right" type="monotone" dataKey="torque" name="Torque (Nm)" stroke="#34d399" dot={false} />
                  <Line yAxisId="left" type="monotone" dataKey="vibration_levels" name="Vibration" stroke="#a78bfa" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-gray-400 py-16 text-center">
                {historyLoading ? 'Loading history…' : 'Collecting history — chart fills in as more readings arrive.'}
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
};

const SummaryCard = ({ icon: Icon, label, value, accent, sub }) => (
  <div className="bg-white rounded-xl border border-gray-200 p-5">
    <div className="flex items-center justify-between mb-2">
      <span className="text-sm text-gray-500">{label}</span>
      <Icon size={18} style={{ color: accent }} />
    </div>
    <p className="text-xl font-bold text-gray-900">{value}</p>
    {sub && <p className="text-xs text-gray-400 mt-1 capitalize">{sub}</p>}
  </div>
);

const Stat = ({ icon: Icon, label, value, color }) => (
  <div className="bg-white rounded-xl border border-gray-200 p-5">
    <div className="flex items-center justify-between mb-2">
      <span className="text-sm text-gray-500">{label}</span>
      <Icon size={18} style={{ color }} />
    </div>
    <p className="text-xl font-bold text-gray-900">{value}</p>
  </div>
);

export default MachineDetails;
