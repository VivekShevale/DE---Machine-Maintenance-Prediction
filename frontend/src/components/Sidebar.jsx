import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Activity,
  AlertTriangle,
  Wrench,
  History,
  BarChart3,
  Cpu,
  Shield,
  Users,
  FileText
} from 'lucide-react';
import { useLiveMachines } from '../hooks/useLiveData';

const Sidebar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { machines, isConnected } = useLiveMachines();

  const navItems = [
    { path: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { path: '/sensors', icon: Activity, label: 'Sensor Data' },
    { path: '/predictions', icon: BarChart3, label: 'Predictions' },
    { path: '/alerts', icon: AlertTriangle, label: 'Alerts' },
    { path: '/maintenance-history', icon: History, label: 'History' },
    { path: '/settings', icon: Shield, label: 'Settings' },
  ];

  // Derive a simple status + health score from the real prediction/confidence
  // coming from the backend, instead of hardcoded machine records.
  const machineStatus = (m) => {
    if (m.prediction === 'Failure') return 'critical';
    if (m.confidence < 0.6) return 'warning';
    return 'healthy';
  };
  const machineHealth = (m) =>
    m.prediction === 'Failure'
      ? Math.round((1 - m.confidence) * 100)
      : Math.round(m.confidence * 100);

  const getStatusColor = (status) => {
    switch(status) {
      case 'healthy': return 'bg-green-500';
      case 'warning': return 'bg-amber-500';
      case 'critical': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  const handleMachineClick = (machine) => {
    navigate(`/machine/${machine.product_id}`);
  };

  const handleNewMaintenance = () => {
    navigate('/maintenance/new');
  };

  const handleAssignTeam = () => {
    navigate('/teams/assign');
  };

  const handleGenerateReport = () => {
    navigate('/reports/generate');
  };

  return (
    <aside className="hidden lg:flex flex-col w-64 border-r border-gray-200 bg-white">
      <div className="p-6">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-blue-600 to-blue-700 flex items-center justify-center">
            <Cpu size={24} className="text-white" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900">Factory Floor</h2>
            <p className="text-xs text-gray-500">
              {isConnected ? `${machines.length} Machines Reporting` : 'Connecting…'}
            </p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                  isActive
                    ? 'bg-gradient-to-r from-blue-50 to-blue-100 text-blue-700 border-r-2 border-blue-600'
                    : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                <Icon size={20} />
                <span className="font-medium">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Machine Status */}
        <div className="mt-8">
          <h3 className="text-sm font-semibold text-gray-900 mb-4 px-4">Machine Status</h3>
          <div className="space-y-2">
            {machines.length === 0 && (
              <p className="px-4 text-xs text-gray-400">Waiting for simulator data…</p>
            )}
            {machines.map((machine) => (
              <button
                key={machine.product_id}
                onClick={() => handleMachineClick(machine)}
                className="flex items-center justify-between px-4 py-2 hover:bg-gray-50 rounded-lg cursor-pointer w-full text-left"
              >
                <div className="flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full ${getStatusColor(machineStatus(machine))}`} />
                  <span className="text-sm text-gray-700 truncate">{machine.product_id}</span>
                </div>
                <span className={`text-xs font-medium px-2 py-1 rounded ${
                  machineHealth(machine) > 80 ? 'bg-green-100 text-green-800' :
                  machineHealth(machine) > 60 ? 'bg-amber-100 text-amber-800' :
                  'bg-red-100 text-red-800'
                }`}>
                  {machineHealth(machine)}%
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="mt-8">
          <h3 className="text-sm font-semibold text-gray-900 mb-4 px-4">Quick Actions</h3>
          <div className="space-y-2">
            <button 
              onClick={handleNewMaintenance}
              className="flex items-center gap-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-lg w-full"
            >
              <Wrench size={18} />
              <span className="text-sm font-medium">New Maintenance</span>
            </button>
            <button 
              onClick={handleAssignTeam}
              className="flex items-center gap-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-lg w-full"
            >
              <Users size={18} />
              <span className="text-sm font-medium">Assign Team</span>
            </button>
            <button 
              onClick={handleGenerateReport}
              className="flex items-center gap-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-lg w-full"
            >
              <FileText size={18} />
              <span className="text-sm font-medium">Generate Report</span>
            </button>
          </div>
        </div>

        {/* Backend Connection Status */}
        <div className="mt-8 p-4 bg-gradient-to-r from-gray-900 to-gray-800 rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-300">Simulator Feed</span>
            <span className={`text-sm font-bold ${isConnected ? 'text-green-400' : 'text-red-400'}`}>
              {isConnected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
          <div className="w-full bg-gray-700 rounded-full h-2">
            <div
              className={`h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}
              style={{ width: isConnected ? '100%' : '10%' }}
            />
          </div>
          <p className="text-xs text-gray-400 mt-2">
            {isConnected ? `${machines.length} machine(s) reporting` : 'Check backend / simulator are running'}
          </p>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;