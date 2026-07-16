import React, { useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Thermometer,
  RotateCw,
  Gauge,
  Activity,
  Clock,
  Wifi,
  WifiOff,
  AlertTriangle
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import { useLiveMachines, useMachineHistory } from '../hooks/useLiveData';

const MachineDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { machines, isConnected } = useLiveMachines();
  const { history, loading: historyLoading } = useMachineHistory(id, 60);

  const machine = useMemo(() => machines.find((m) => m.product_id === id), [machines, id]);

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
      <button
        onClick={() => navigate('/dashboard')}
        className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900"
      >
        <ArrowLeft size={16} /> Back to Dashboard
      </button>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{id}</h1>
          <p className="text-gray-600 flex items-center gap-2">
            <span className="text-sm text-gray-600">Live Monitoring</span>
            <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`} />
          </p>
        </div>
        <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm ${isConnected ? 'text-green-700 bg-green-50' : 'text-red-700 bg-red-50'}`}>
          {isConnected ? <Wifi size={16} /> : <WifiOff size={16} />}
          {isConnected ? 'API Connected' : 'API Unreachable'}
        </div>
      </div>

      {!machine && (
        <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg p-4">
          <AlertTriangle size={20} className="mt-0.5" />
          <div>
            <p className="font-medium">No live data yet for "{id}"</p>
            <p className="text-sm">
              Either the simulator hasn't sent a reading for this machine ID yet, or it doesn't exist.
              Known machine IDs come from the simulator's MACHINES list (currently M1–M4).
            </p>
          </div>
        </div>
      )}

      {machine && (
        <>
          <div className={`rounded-xl border p-5 flex flex-wrap items-center justify-between gap-4 ${
            machine.prediction === 'Failure' ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'
          }`}>
            <div>
              <p className="text-sm text-gray-600">Model prediction (type {machine.type})</p>
              <p className={`text-2xl font-bold ${machine.prediction === 'Failure' ? 'text-red-700' : 'text-green-700'}`}>
                {machine.prediction}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Confidence</p>
              <p className="text-2xl font-bold text-gray-900">{(machine.confidence * 100).toFixed(1)}%</p>
            </div>
            <div>
              <p className="text-sm text-gray-600 flex items-center gap-1"><Clock size={14} /> Last reading</p>
              <p className="text-sm font-medium text-gray-900">{new Date(machine.timestamp).toLocaleString()}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <Stat icon={Thermometer} label="Air Temperature" value={`${machine.air_temperature} K`} color="#f87171" />
            <Stat icon={Thermometer} label="Process Temperature" value={`${machine.process_temperature} K`} color="#fb923c" />
            <Stat icon={RotateCw} label="Rotational Speed" value={`${machine.rotational_speed} rpm`} color="#60a5fa" />
            <Stat icon={Gauge} label="Torque" value={`${machine.torque} Nm`} color="#34d399" />
            <Stat icon={Activity} label="Vibration" value={machine.vibration_levels} color="#a78bfa" />
            <Stat icon={Clock} label="Operational Hours" value={`${machine.operational_hours} hrs`} color="#fbbf24" />
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Sensor history</h3>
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
