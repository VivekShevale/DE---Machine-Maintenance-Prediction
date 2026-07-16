import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Wifi, WifiOff, Clock, ChevronRight, ShieldCheck } from 'lucide-react';
import { useLiveAlerts, useLiveMachines } from '../hooks/useLiveData';

const Alerts = () => {
  const navigate = useNavigate();
  const { alerts, isConnected, error, loading } = useLiveAlerts(100);
  const { machines } = useLiveMachines();

  const machinesAtRisk = machines.filter((m) => m.prediction === 'Failure').length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Alerts</h1>
          <p className="text-gray-600">Monitor and manage system alerts in real-time</p>
        </div>
        <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm ${isConnected ? 'text-green-700 bg-green-50' : 'text-red-700 bg-red-50'}`}>
          {isConnected ? <Wifi size={16} /> : <WifiOff size={16} />}
          {isConnected ? 'API Connected' : 'API Unreachable'}
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-3 bg-red-50 border border-red-200 text-red-800 rounded-lg p-4">
          <AlertTriangle size={20} className="mt-0.5" />
          <div>
            <p className="font-medium">Can't reach the backend API</p>
            <p className="text-sm">{error}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <p className="text-sm text-gray-500">Machines currently predicted to fail</p>
          <p className={`text-2xl font-bold ${machinesAtRisk > 0 ? 'text-red-600' : 'text-gray-900'}`}>{machinesAtRisk}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <p className="text-sm text-gray-500">Failure alerts logged (this session)</p>
          <p className="text-2xl font-bold text-gray-900">{alerts.length}</p>
        </div>
      </div>

      {loading && alerts.length === 0 && !error && (
        <p className="text-sm text-gray-500">Checking for alerts…</p>
      )}

      <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
        {alerts.length === 0 && !loading ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400">
            <ShieldCheck size={36} className="mb-3 text-green-400" />
            <p className="font-medium text-gray-600">No failure predictions yet</p>
            <p className="text-sm">This list fills in as the model predicts "Failure" for any machine's live reading.</p>
          </div>
        ) : (
          alerts.map((a, i) => (
            <div
              key={`${a.product_id}-${a.timestamp}-${i}`}
              className="flex items-center justify-between px-5 py-4 hover:bg-gray-50 cursor-pointer"
              onClick={() => navigate(`/machine/${a.product_id}`)}
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                  <AlertTriangle size={18} className="text-red-600" />
                </div>
                <div>
                  <p className="font-medium text-gray-900">
                    {a.product_id} predicted to fail
                    <span className="ml-2 text-xs font-normal text-gray-400">type {a.type}</span>
                  </p>
                  <p className="text-sm text-gray-500">
                    Torque {a.torque} Nm · Vibration {a.vibration_levels} · Rotational speed {a.rotational_speed} rpm
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-6">
                <div className="text-right">
                  <p className="text-sm font-semibold text-red-600">{(a.confidence * 100).toFixed(1)}% confidence</p>
                  <p className="text-xs text-gray-400 flex items-center gap-1 justify-end">
                    <Clock size={12} /> {new Date(a.timestamp).toLocaleTimeString()}
                  </p>
                </div>
                <ChevronRight size={16} className="text-gray-400" />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Alerts;
