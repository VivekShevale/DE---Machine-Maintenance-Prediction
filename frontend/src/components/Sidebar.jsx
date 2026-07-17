import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  HardDrive,
  Activity,
  AlertTriangle,
  Wrench,
  History,
  BarChart3,
  Cpu,
  Shield,
  FileText,
  Plus,
  X,
} from 'lucide-react';
import { useLiveMachines } from '../hooks/useLiveData';
import { healthScore, healthStatus } from '../utils/recommendations';

const NAV_ITEMS = [
  { path: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { path: '/machines', icon: HardDrive, label: 'Machines' },
  { path: '/sensors', icon: Activity, label: 'Sensor Data' },
  { path: '/predictions', icon: BarChart3, label: 'Predictions' },
  { path: '/alerts', icon: AlertTriangle, label: 'Alerts' },
  { path: '/maintenance-history', icon: History, label: 'Maintenance' },
  { path: '/reports', icon: FileText, label: 'Reports' },
  { path: '/settings', icon: Shield, label: 'Settings' },
];

const STATUS_COLOR = {
  healthy: 'bg-green-500',
  warning: 'bg-amber-500',
  critical: 'bg-red-500',
  unknown: 'bg-gray-400',
};

const SidebarContent = ({ onNavigate }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { machines, isConnected } = useLiveMachines();

  const go = (path) => {
    navigate(path);
    onNavigate?.();
  };

  return (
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
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            location.pathname === item.path ||
            (item.path === '/dashboard' && location.pathname === '/');
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={onNavigate}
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
          {machines.map((machine) => {
            const status = healthStatus(machine);
            const score = healthScore(machine);
            return (
              <button
                key={machine.product_id}
                onClick={() => go(`/machine/${machine.product_id}`)}
                className="flex items-center justify-between px-4 py-2 hover:bg-gray-50 rounded-lg cursor-pointer w-full text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-2 h-2 rounded-full shrink-0 ${STATUS_COLOR[status]}`} />
                  <span className="text-sm text-gray-700 truncate">{machine.product_id}</span>
                </div>
                <span
                  className={`text-xs font-medium px-2 py-1 rounded shrink-0 ${
                    score > 80
                      ? 'bg-green-100 text-green-800'
                      : score > 60
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-red-100 text-red-800'
                  }`}
                >
                  {score}%
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Actions — every action routes to a real, working workflow */}
      <div className="mt-8">
        <h3 className="text-sm font-semibold text-gray-900 mb-4 px-4">Quick Actions</h3>
        <div className="space-y-2">
          <button
            onClick={() => go('/machines?action=new')}
            className="flex items-center gap-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-lg w-full"
          >
            <Plus size={18} />
            <span className="text-sm font-medium">Add Machine</span>
          </button>
          <button
            onClick={() => go('/maintenance-history?action=new')}
            className="flex items-center gap-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-lg w-full"
          >
            <Wrench size={18} />
            <span className="text-sm font-medium">Log Maintenance</span>
          </button>
          <button
            onClick={() => go('/reports')}
            className="flex items-center gap-3 px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-lg w-full"
          >
            <FileText size={18} />
            <span className="text-sm font-medium">Generate Report</span>
          </button>
        </div>
      </div>

      {/* Backend / Simulator connection status */}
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
          {isConnected
            ? `${machines.length} machine(s) reporting`
            : 'Check backend / simulator are running'}
        </p>
      </div>
    </div>
  );
};

const Sidebar = ({ mobileOpen, onClose }) => (
  <>
    {/* Desktop: fixed, full viewport height, only its own content scrolls */}
    <aside className="hidden lg:block fixed inset-y-0 left-0 w-64 border-r border-gray-200 bg-white overflow-y-auto z-30">
      <SidebarContent />
    </aside>

    {/* Mobile/tablet: slide-in drawer */}
    {mobileOpen && (
      <div className="lg:hidden fixed inset-0 z-50">
        <div className="absolute inset-0 bg-black/40" onClick={onClose} />
        <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-white overflow-y-auto shadow-xl">
          <div className="flex justify-end p-3">
            <button
              onClick={onClose}
              className="p-2 text-gray-500 hover:text-gray-900 rounded-lg hover:bg-gray-100"
              aria-label="Close menu"
            >
              <X size={20} />
            </button>
          </div>
          <SidebarContent onNavigate={onClose} />
        </aside>
      </div>
    )}
  </>
);

export default Sidebar;
