import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Thermometer,
  Gauge,
  RotateCw,
  Zap,
  Clock,
  AlertTriangle,
  Wifi,
  WifiOff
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

// The real sensors the simulator + trained model actually use. Anything not
// in this list (voltage, current, pressure, etc.) simply doesn't exist in
// our data pipeline, so it can't be shown as "live" without being fabricated.
const SENSORS = [
  { key: 'air_temperature', label: 'Air Temperature', unit: 'K', icon: Thermometer, color: '#f87171' },
  { key: 'process_temperature', label: 'Process Temperature', unit: 'K', icon: Thermometer, color: '#fb923c' },
  { key: 'rotational_speed', label: 'Rotational Speed', unit: 'rpm', icon: RotateCw, color: '#60a5fa' },
  { key: 'torque', label: 'Torque', unit: 'Nm', icon: Gauge, color: '#34d399' },
  { key: 'vibration_levels', label: 'Vibration', unit: '', icon: Activity, color: '#a78bfa' },
  { key: 'operational_hours', label: 'Operational Hours', unit: 'hrs', icon: Clock, color: '#fbbf24' },
];

const SensorData = () => {
  const { machines, isConnected, error, loading } = useLiveMachines();
  const [selectedMachine, setSelectedMachine] = useState(null);
  const [isLive, setIsLive] = useState(true);

  useEffect(() => {
    if (!selectedMachine && machines.length > 0) {
      setSelectedMachine(machines[0].product_id);
    }
  }, [machines, selectedMachine]);

  const { history } = useMachineHistory(isLive ? selectedMachine : null, 40);

  const current = useMemo(
    () => machines.find((m) => m.product_id === selectedMachine),
    [machines, selectedMachine]
  );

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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Sensor Data</h1>
          <p className="text-gray-600">Live readings streamed from the machine simulator, via the backend model API</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsLive(!isLive)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border ${
              isLive ? 'bg-green-50 text-green-700 border-green-200' : 'bg-gray-50 text-gray-600 border-gray-200'
            }`}
          >
            <div className={`w-2 h-2 rounded-full ${isLive ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`} />
            {isLive ? 'Live' : 'Paused'}
          </button>
          <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm ${isConnected ? 'text-green-700 bg-green-50' : 'text-red-700 bg-red-50'}`}>
            {isConnected ? <Wifi size={16} /> : <WifiOff size={16} />}
            {isConnected ? 'API Connected' : 'API Unreachable'}
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-3 bg-red-50 border border-red-200 text-red-800 rounded-lg p-4">
          <AlertTriangle size={20} className="mt-0.5" />
          <div>
            <p className="font-medium">Can't reach the backend API</p>
            <p className="text-sm">{error}. Make sure the backend (backend/main.py) and the simulator (simulator/simulator.py) are running.</p>
          </div>
        </div>
      )}

      {loading && machines.length === 0 && !error && (
        <div className="text-gray-500 text-sm">Waiting for the first reading from the simulator…</div>
      )}

      {machines.length > 0 && (
        <>
          {/* Machine selector */}
          <div className="flex flex-wrap gap-2">
            {machines.map((m) => (
              <button
                key={m.product_id}
                onClick={() => setSelectedMachine(m.product_id)}
                className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
                  selectedMachine === m.product_id
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                }`}
              >
                {m.product_id}
                <span className={`ml-2 inline-block w-2 h-2 rounded-full ${m.prediction === 'Failure' ? 'bg-red-400' : 'bg-green-400'}`} />
              </button>
            ))}
          </div>

          {current && (
            <>
              {/* Current readings */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {SENSORS.map((s) => {
                  const Icon = s.icon;
                  return (
                    <div key={s.key} className="bg-white rounded-xl border border-gray-200 p-5">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm text-gray-500">{s.label}</span>
                        <Icon size={18} style={{ color: s.color }} />
                      </div>
                      <p className="text-2xl font-bold text-gray-900">
                        {current[s.key]} <span className="text-sm font-normal text-gray-400">{s.unit}</span>
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Prediction summary */}
              <div className={`rounded-xl border p-5 flex items-center justify-between ${
                current.prediction === 'Failure' ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'
              }`}>
                <div>
                  <p className="text-sm text-gray-600">Model prediction for {current.product_id} (type {current.type})</p>
                  <p className={`text-xl font-bold ${current.prediction === 'Failure' ? 'text-red-700' : 'text-green-700'}`}>
                    {current.prediction}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-600">Confidence</p>
                  <p className="text-xl font-bold text-gray-900">{(current.confidence * 100).toFixed(1)}%</p>
                </div>
                <div className="text-right hidden sm:block">
                  <p className="text-sm text-gray-600">Last updated</p>
                  <p className="text-sm font-medium text-gray-900">{new Date(current.timestamp).toLocaleTimeString()}</p>
                </div>
              </div>

              {/* Trend chart */}
              <div className="bg-white rounded-xl border border-gray-200 p-5">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  Recent trend — {current.product_id} {isLive ? '(live)' : '(paused)'}
                </h3>
                {chartData.length > 1 ? (
                  <ResponsiveContainer width="100%" height={320}>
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
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-gray-400 py-16 text-center">
                    Collecting history for this machine — the chart fills in as the simulator sends more readings.
                  </p>
                )}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
};

export default SensorData;
