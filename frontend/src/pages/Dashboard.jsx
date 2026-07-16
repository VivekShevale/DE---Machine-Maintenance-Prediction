import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  HardDrive,
  Thermometer,
  AlertTriangle,
  TrendingUp,
  Wifi,
  WifiOff,
  ChevronRight
} from 'lucide-react';
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import { useLiveMachines, useLiveAlerts } from '../hooks/useLiveData';

const Dashboard = () => {
  const navigate = useNavigate();
  const { machines, isConnected, error, loading } = useLiveMachines();
  const { alerts } = useLiveAlerts(5);

  const stats = useMemo(() => {
    if (machines.length === 0) return null;
    const avgAirTemp = machines.reduce((s, m) => s + m.air_temperature, 0) / machines.length;
    const avgConfidence = machines.reduce((s, m) => s + m.confidence, 0) / machines.length;
    const failures = machines.filter((m) => m.prediction === 'Failure').length;
    return { avgAirTemp, avgConfidence, failures };
  }, [machines]);

  const sensorBarData = machines.map((m) => ({
    name: m.product_id,
    'Air Temp (K)': m.air_temperature,
    'Process Temp (K)': m.process_temperature,
  }));

  const predictionPieData = useMemo(() => {
    const failures = machines.filter((m) => m.prediction === 'Failure').length;
    const ok = machines.length - failures;
    return [
      { name: 'No Failure', value: ok, color: '#34d399' },
      { name: 'Failure', value: failures, color: '#f87171' },
    ];
  }, [machines]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600">Real-time monitoring and predictive analytics</p>
        </div>
        <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm ${isConnected ? 'text-green-700 bg-green-50' : 'text-red-700 bg-red-50'}`}>
          {isConnected ? <Wifi size={16} /> : <WifiOff size={16} />}
          <span className="text-sm text-gray-600">{isConnected ? 'Live Data' : 'Disconnected'}</span>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-3 bg-red-50 border border-red-200 text-red-800 rounded-lg p-4">
          <AlertTriangle size={20} className="mt-0.5" />
          <div>
            <p className="font-medium">Can't reach the backend API</p>
            <p className="text-sm">
              {error}. Start the backend (`uvicorn main:app` in backend/) and the simulator
              (other/simulator) so live readings start flowing in.
            </p>
          </div>
        </div>
      )}

      {loading && machines.length === 0 && !error && (
        <p className="text-sm text-gray-500">Waiting for the first reading from the simulator…</p>
      )}

      {stats && (
        <>
          {/* Stat cards - all computed from real live machine data, not hardcoded */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              icon={HardDrive}
              title="Machines Reporting"
              value={machines.length}
              color="text-blue-600"
              bg="bg-blue-100"
            />
            <StatCard
              icon={Thermometer}
              title="Avg Air Temperature"
              value={`${stats.avgAirTemp.toFixed(1)} K`}
              color="text-red-600"
              bg="bg-red-100"
            />
            <StatCard
              icon={AlertTriangle}
              title="Predicted Failures"
              value={stats.failures}
              color="text-amber-600"
              bg="bg-amber-100"
            />
            <StatCard
              icon={TrendingUp}
              title="Avg Model Confidence"
              value={`${(stats.avgConfidence * 100).toFixed(1)}%`}
              color="text-purple-600"
              bg="bg-purple-100"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Machine health list */}
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Machine Status</h3>
                <span className="text-sm text-gray-600 flex items-center gap-2">
                  Real-time
                  <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`} />
                </span>
              </div>
              <div className="space-y-3">
                {machines.map((m) => (
                  <button
                    key={m.product_id}
                    onClick={() => navigate(`/machine/${m.product_id}`)}
                    className="w-full flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 text-left"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-2.5 h-2.5 rounded-full ${m.prediction === 'Failure' ? 'bg-red-500' : 'bg-green-500'}`} />
                      <div>
                        <p className="font-medium text-gray-900">{m.product_id}</p>
                        <p className="text-xs text-gray-500">
                          {m.air_temperature} K · {m.rotational_speed} rpm · {m.torque} Nm
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`text-xs font-medium px-2 py-1 rounded ${
                        m.prediction === 'Failure' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
                      }`}>
                        {m.prediction}
                      </span>
                      <ChevronRight size={16} className="text-gray-400" />
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Prediction distribution */}
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Prediction Distribution</h3>
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={predictionPieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {predictionPieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Temperature comparison across machines */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Temperature by Machine (latest reading)</h3>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={sensorBarData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} domain={['dataMin - 5', 'dataMax + 5']} />
                <Tooltip />
                <Legend />
                <Bar dataKey="Air Temp (K)" fill="#f87171" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Process Temp (K)" fill="#fb923c" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Recent alerts */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Recent Failure Alerts</h3>
              <button onClick={() => navigate('/alerts')} className="text-sm text-blue-600 hover:underline">
                View all
              </button>
            </div>
            {alerts.length === 0 ? (
              <p className="text-sm text-gray-400 py-6 text-center">No failure predictions logged yet.</p>
            ) : (
              <div className="space-y-2">
                {alerts.map((a, i) => (
                  <div key={`${a.product_id}-${a.timestamp}-${i}`} className="flex items-center justify-between p-3 rounded-lg bg-red-50">
                    <div className="flex items-center gap-3">
                      <AlertTriangle size={16} className="text-red-600" />
                      <span className="text-sm font-medium text-gray-900">{a.product_id}</span>
                      <span className="text-xs text-gray-500">{(a.confidence * 100).toFixed(1)}% confidence</span>
                    </div>
                    <span className="text-xs text-gray-400">{new Date(a.timestamp).toLocaleTimeString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

const StatCard = ({ icon: Icon, title, value, color, bg }) => (
  <div className="bg-white rounded-xl border border-gray-200 p-5">
    <div className="flex items-center justify-between mb-3">
      <div className={`w-10 h-10 rounded-lg ${bg} flex items-center justify-center`}>
        <Icon size={20} className={color} />
      </div>
    </div>
    <p className="text-sm text-gray-500">{title}</p>
    <p className="text-2xl font-bold text-gray-900">{value}</p>
  </div>
);

export default Dashboard;
