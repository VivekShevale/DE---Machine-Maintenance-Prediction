import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Clock,
  ChevronRight,
  ShieldCheck,
  Search,
  Check,
  Download,
} from 'lucide-react';
import { useLiveAlerts } from '../hooks/useLiveData';
import { acknowledgeAlert } from '../services/api';
import { useToast } from '../components/Toast';
import {
  LoadingSkeleton,
  EmptyState,
  ErrorBanner,
  ConnectionBadge,
  SeverityBadge,
} from '../components/States';
import { exportCSV } from '../utils/exportUtils';

const SEVERITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };

const Alerts = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const { alerts, isConnected, error, loading, refresh } = useLiveAlerts(200);

  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortKey, setSortKey] = useState('newest');
  const [busyId, setBusyId] = useState(null);

  const active = alerts.filter((a) => !a.acknowledged).length;
  const acknowledged = alerts.length - active;
  const critical = alerts.filter((a) => a.severity === 'critical' && !a.acknowledged).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = alerts.filter((a) => {
      const matchSearch =
        !q ||
        [a.machine_id, a.message, a.severity].filter(Boolean).some((v) => String(v).toLowerCase().includes(q));
      const matchSeverity = severityFilter === 'all' || a.severity === severityFilter;
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' ? !a.acknowledged : a.acknowledged);
      return matchSearch && matchSeverity && matchStatus;
    });
    list = [...list].sort((a, b) => {
      if (sortKey === 'severity')
        return (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9);
      if (sortKey === 'oldest') return new Date(a.timestamp) - new Date(b.timestamp);
      return new Date(b.timestamp) - new Date(a.timestamp);
    });
    return list;
  }, [alerts, search, severityFilter, statusFilter, sortKey]);

  const handleAck = async (alert) => {
    setBusyId(alert.id);
    try {
      await acknowledgeAlert(alert.id);
      toast.success(`Alert for ${alert.machine_id} acknowledged`);
      await refresh();
    } catch (err) {
      toast.error(err.message || 'Could not acknowledge alert');
    } finally {
      setBusyId(null);
    }
  };

  const handleExport = () => {
    try {
      exportCSV(
        filtered.map((a) => ({
          machine: a.machine_id,
          severity: a.severity,
          status: a.acknowledged ? 'acknowledged' : 'active',
          message: a.message,
          prediction: a.prediction,
          confidence: a.confidence != null ? `${(a.confidence * 100).toFixed(1)}%` : '',
          timestamp: new Date(a.timestamp).toLocaleString(),
        })),
        { filename: 'alerts' }
      );
      toast.success('Alerts exported to CSV');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Alerts</h1>
          <p className="text-gray-600">Monitor, acknowledge and manage machine alerts in real-time</p>
        </div>
        <div className="flex items-center gap-3">
          <ConnectionBadge connected={isConnected} />
          <button onClick={handleExport} className="mechanical-button-secondary flex items-center gap-2">
            <Download size={16} /> Export
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} />}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Stat label="Active alerts" value={active} color={active > 0 ? 'text-red-600' : 'text-gray-900'} />
        <Stat label="Critical (active)" value={critical} color={critical > 0 ? 'text-red-600' : 'text-gray-900'} />
        <Stat label="Acknowledged" value={acknowledged} />
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col lg:flex-row gap-3 lg:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by machine or message…"
            className="industrial-input w-full pl-10"
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)} className="industrial-input">
            <option value="all">All severities</option>
            {['critical', 'high', 'medium', 'low'].map((s) => (
              <option key={s} value={s}>
                {s[0].toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="industrial-input">
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="acknowledged">Acknowledged</option>
          </select>
          <select value={sortKey} onChange={(e) => setSortKey(e.target.value)} className="industrial-input">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="severity">By severity</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
        {loading && alerts.length === 0 ? (
          <div className="p-6">
            <LoadingSkeleton rows={4} />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title={alerts.length === 0 ? 'No alerts raised yet' : 'No alerts match your filters'}
            message={
              alerts.length === 0
                ? 'Alerts appear automatically when the model flags a machine at risk of failure.'
                : 'Try adjusting the filters above.'
            }
          />
        ) : (
          filtered.map((a) => (
            <div key={a.id} className="flex items-center justify-between px-5 py-4 hover:bg-gray-50 gap-4">
              <button
                onClick={() => navigate(`/machine/${a.machine_id}`)}
                className="flex items-center gap-4 min-w-0 text-left flex-1"
              >
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                    a.severity === 'critical' ? 'bg-red-100' : 'bg-amber-100'
                  }`}
                >
                  <AlertTriangle size={18} className={a.severity === 'critical' ? 'text-red-600' : 'text-amber-600'} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium text-gray-900">{a.machine_id}</p>
                    <SeverityBadge severity={a.severity} />
                    {a.acknowledged && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">Acknowledged</span>
                    )}
                  </div>
                  <p className="text-sm text-gray-500 truncate">{a.message}</p>
                </div>
              </button>
              <div className="flex items-center gap-4 shrink-0">
                <p className="text-xs text-gray-400 hidden sm:flex items-center gap-1">
                  <Clock size={12} /> {new Date(a.timestamp).toLocaleTimeString()}
                </p>
                {a.acknowledged ? (
                  <span className="text-green-600 flex items-center gap-1 text-sm">
                    <Check size={16} /> Done
                  </span>
                ) : (
                  <button
                    onClick={() => handleAck(a)}
                    disabled={busyId === a.id}
                    className="mechanical-button-secondary text-sm px-3 py-1.5 disabled:opacity-50"
                  >
                    {busyId === a.id ? '…' : 'Acknowledge'}
                  </button>
                )}
                <ChevronRight size={16} className="text-gray-400 hidden sm:block" />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

const Stat = ({ label, value, color = 'text-gray-900' }) => (
  <div className="bg-white rounded-xl border border-gray-200 p-5">
    <p className="text-sm text-gray-500">{label}</p>
    <p className={`text-2xl font-bold ${color}`}>{value}</p>
  </div>
);

export default Alerts;
