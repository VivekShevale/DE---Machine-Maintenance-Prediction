import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Wrench,
  Clock,
  Download,
  Plus,
  Search,
  FileText,
  Lightbulb,
  Trash2,
  ChevronLeft,
  ChevronRight,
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
  ResponsiveContainer,
} from 'recharts';
import {
  getMaintenance,
  createMaintenance,
  deleteMaintenance,
  getRecommendations,
} from '../services/api';
import { useRegistryMachines } from '../hooks/useLiveData';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import { LoadingSkeleton, EmptyState, SeverityBadge } from '../components/States';
import {
  exportCSV,
  exportPDF,
  htmlKpis,
  htmlTable,
} from '../utils/exportUtils';

const TYPES = ['Preventive', 'Corrective', 'Predictive', 'Inspection'];
const STATUSES = ['scheduled', 'in-progress', 'completed', 'cancelled'];
const PAGE_SIZE = 8;

const TYPE_COLORS = { Preventive: '#3b82f6', Corrective: '#ef4444', Predictive: '#8b5cf6', Inspection: '#f59e0b' };
const STATUS_COLORS = { completed: '#22c55e', 'in-progress': '#3b82f6', scheduled: '#f59e0b', cancelled: '#ef4444' };

const STATUS_BADGE = {
  completed: 'bg-green-100 text-green-800',
  'in-progress': 'bg-blue-100 text-blue-800',
  scheduled: 'bg-amber-100 text-amber-800',
  cancelled: 'bg-red-100 text-red-800',
};
const TYPE_BADGE = {
  Preventive: 'text-blue-600 bg-blue-50',
  Corrective: 'text-red-600 bg-red-50',
  Predictive: 'text-purple-600 bg-purple-50',
  Inspection: 'text-amber-600 bg-amber-50',
};

const EMPTY_FORM = {
  machine_id: '',
  type: 'Preventive',
  component: '',
  description: '',
  technician: '',
  status: 'scheduled',
  date: new Date().toISOString().slice(0, 10),
  duration_hours: 1,
  cost: 0,
  notes: '',
};

function MaintenanceFormModal({ open, onClose, onSubmit, machines, saving }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (open) {
      setForm({ ...EMPTY_FORM, machine_id: machines[0]?.id || '' });
      setErrors({});
    }
  }, [open, machines]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = () => {
    const next = {};
    if (!form.machine_id) next.machine_id = 'Select a machine';
    if (!form.description.trim()) next.description = 'Describe the work';
    if (Number(form.duration_hours) < 0) next.duration_hours = 'Invalid';
    if (Number(form.cost) < 0) next.cost = 'Invalid';
    setErrors(next);
    if (Object.keys(next).length) return;
    const machine = machines.find((m) => m.id === form.machine_id);
    onSubmit({
      ...form,
      machine_name: machine?.name || form.machine_id,
      duration_hours: Number(form.duration_hours) || 0,
      cost: Number(form.cost) || 0,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Log Maintenance"
      footer={
        <>
          <button onClick={onClose} className="mechanical-button-secondary px-4" disabled={saving}>
            Cancel
          </button>
          <button onClick={submit} disabled={saving} className="mechanical-button px-4 disabled:opacity-50">
            {saving ? 'Saving…' : 'Save Record'}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Machine *</label>
          <select value={form.machine_id} onChange={set('machine_id')} className="industrial-input w-full">
            <option value="">Select machine…</option>
            {machines.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.id})
              </option>
            ))}
          </select>
          {errors.machine_id && <p className="text-xs text-red-600 mt-1">{errors.machine_id}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
          <select value={form.type} onChange={set('type')} className="industrial-input w-full">
            {TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Component</label>
          <input value={form.component} onChange={set('component')} className="industrial-input w-full" placeholder="e.g. Spindle Bearing" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Technician</label>
          <input value={form.technician} onChange={set('technician')} className="industrial-input w-full" placeholder="e.g. J. Smith" />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">Description *</label>
          <input value={form.description} onChange={set('description')} className="industrial-input w-full" placeholder="What was done / needs doing" />
          {errors.description && <p className="text-xs text-red-600 mt-1">{errors.description}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
          <select value={form.status} onChange={set('status')} className="industrial-input w-full">
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.replace('-', ' ')}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
          <input type="date" value={form.date} onChange={set('date')} className="industrial-input w-full" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Duration (hours)</label>
          <input type="number" step="0.5" value={form.duration_hours} onChange={set('duration_hours')} className="industrial-input w-full" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Cost ($)</label>
          <input type="number" step="1" value={form.cost} onChange={set('cost')} className="industrial-input w-full" />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
          <textarea value={form.notes} onChange={set('notes')} rows={2} className="industrial-input w-full resize-none" />
        </div>
      </div>
    </Modal>
  );
}

const MaintenanceHistory = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const { machines } = useRegistryMachines();

  const [records, setRecords] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [machineFilter, setMachineFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    try {
      const [recs, recos] = await Promise.all([getMaintenance(), getRecommendations().catch(() => [])]);
      setRecords(recs);
      setRecommendations(recos);
      setError(null);
    } catch (err) {
      setError(err.message || 'Could not load maintenance records');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (searchParams.get('action') === 'new') {
      setFormOpen(true);
      searchParams.delete('action');
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      const matchStatus = statusFilter === 'all' || r.status === statusFilter;
      const matchType = typeFilter === 'all' || r.type === typeFilter;
      const matchMachine = machineFilter === 'all' || r.machine_id === machineFilter;
      const matchSearch =
        !q ||
        [r.machine_name, r.component, r.description, r.technician]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q));
      return matchStatus && matchType && matchMachine && matchSearch;
    });
  }, [records, statusFilter, typeFilter, machineFilter, search]);

  useEffect(() => setPage(1), [statusFilter, typeFilter, machineFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const kpis = useMemo(() => {
    const completed = records.filter((r) => r.status === 'completed');
    const upcoming = records.filter((r) => r.status === 'scheduled' || r.status === 'in-progress');
    const totalCost = records.reduce((s, r) => s + (Number(r.cost) || 0), 0);
    const downtime = records
      .filter((r) => r.type === 'Corrective')
      .reduce((s, r) => s + (Number(r.duration_hours) || 0), 0);
    return {
      total: records.length,
      completed: completed.length,
      upcoming: upcoming.length,
      totalCost,
      downtime,
    };
  }, [records]);

  const typeChart = useMemo(() => {
    const counts = {};
    records.forEach((r) => {
      counts[r.type] = (counts[r.type] || 0) + 1;
    });
    return TYPES.map((t) => ({ name: t, count: counts[t] || 0 }));
  }, [records]);

  const statusChart = useMemo(() => {
    const counts = {};
    records.forEach((r) => {
      counts[r.status] = (counts[r.status] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [records]);

  const handleCreate = async (data) => {
    setSaving(true);
    try {
      await createMaintenance(data);
      toast.success('Maintenance record added');
      setFormOpen(false);
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not add record');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMaintenance(deleteTarget.id);
      toast.success('Record deleted');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error(err.message || 'Could not delete record');
    }
  };

  const exportColumns = [
    { key: 'date', label: 'Date' },
    { key: 'machine_name', label: 'Machine' },
    { key: 'type', label: 'Type' },
    { key: 'component', label: 'Component' },
    { key: 'description', label: 'Description' },
    { key: 'technician', label: 'Technician' },
    { key: 'status', label: 'Status' },
    { key: 'duration_hours', label: 'Duration (h)' },
    { key: 'cost', label: 'Cost ($)' },
  ];

  const handleExportCSV = () => {
    try {
      exportCSV(filtered, { filename: 'maintenance_history', columns: exportColumns });
      toast.success('Exported maintenance history to CSV');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleExportPDF = () => {
    try {
      exportPDF({
        title: 'Maintenance Report',
        subtitle: `${filtered.length} records`,
        bodyHtml:
          htmlKpis([
            { label: 'Total Records', value: kpis.total },
            { label: 'Completed', value: kpis.completed },
            { label: 'Upcoming', value: kpis.upcoming },
            { label: 'Total Cost', value: `$${kpis.totalCost.toLocaleString()}` },
            { label: 'Corrective Downtime', value: `${kpis.downtime}h` },
          ]) +
          '<h2>Records</h2>' +
          htmlTable(filtered, exportColumns),
      });
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Maintenance History</h1>
          <p className="text-gray-600">Track, log and analyze maintenance activities</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={handleExportCSV} className="mechanical-button-secondary flex items-center gap-2">
            <Download size={16} /> CSV
          </button>
          <button onClick={handleExportPDF} className="mechanical-button-secondary flex items-center gap-2">
            <FileText size={16} /> PDF
          </button>
          <button onClick={() => setFormOpen(true)} className="mechanical-button flex items-center gap-2">
            <Plus size={16} /> Log Maintenance
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Kpi label="Total Records" value={kpis.total} />
        <Kpi label="Completed" value={kpis.completed} />
        <Kpi label="Upcoming" value={kpis.upcoming} />
        <Kpi label="Total Cost" value={`$${kpis.totalCost.toLocaleString()}`} />
        <Kpi label="Corrective Downtime" value={`${kpis.downtime}h`} />
      </div>

      {/* Recommendations (live, generated from model output) */}
      {recommendations.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Lightbulb size={18} className="text-amber-500" />
            <h3 className="text-lg font-semibold text-gray-900">Live Maintenance Recommendations</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {recommendations.slice(0, 6).map((r) => (
              <div key={r.machine_id} className="flex items-center justify-between p-3 rounded-lg bg-gray-50">
                <div className="min-w-0">
                  <p className="font-medium text-gray-900 text-sm">{r.machine_id}</p>
                  <p className="text-xs text-gray-600 truncate">{r.recommendation}</p>
                </div>
                <SeverityBadge severity={r.severity} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Charts */}
      {records.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Records by Type</h3>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={typeChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="name" stroke="#6b7280" tick={{ fontSize: 12 }} />
                <YAxis stroke="#6b7280" allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {typeChart.map((entry) => (
                    <Cell key={entry.name} fill={TYPE_COLORS[entry.name] || '#3b82f6'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Records by Status</h3>
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={statusChart} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={95} label>
                  {statusChart.map((entry) => (
                    <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || '#9ca3af'} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col lg:flex-row gap-3 lg:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search description, component, technician…"
            className="industrial-input w-full pl-10"
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <select value={machineFilter} onChange={(e) => setMachineFilter(e.target.value)} className="industrial-input">
            <option value="all">All machines</option>
            {machines.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="industrial-input">
            <option value="all">All types</option>
            {TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="industrial-input">
            <option value="all">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.replace('-', ' ')}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {loading && records.length === 0 ? (
          <div className="p-6">
            <LoadingSkeleton rows={5} />
          </div>
        ) : error ? (
          <EmptyState icon={Wrench} title="Couldn't load records" message={error} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Wrench}
            title={records.length === 0 ? 'No maintenance logged yet' : 'No records match your filters'}
            message={
              records.length === 0
                ? 'Log your first maintenance activity to build the history.'
                : 'Try adjusting the filters above.'
            }
            action={
              records.length === 0 && (
                <button onClick={() => setFormOpen(true)} className="mechanical-button flex items-center gap-2">
                  <Plus size={16} /> Log Maintenance
                </button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-left">
                <tr>
                  <th className="px-5 py-3 font-medium">Machine</th>
                  <th className="px-5 py-3 font-medium">Type</th>
                  <th className="px-5 py-3 font-medium">Component</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium">Duration</th>
                  <th className="px-5 py-3 font-medium">Cost</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {pageItems.map((r) => (
                  <tr key={r.id} className="border-t border-gray-100 hover:bg-gray-50">
                    <td className="px-5 py-3">
                      <p className="font-medium text-gray-900">{r.machine_name || r.machine_id}</p>
                      <p className="text-xs text-gray-500">{r.description}</p>
                    </td>
                    <td className="px-5 py-3">
                      <span className={`text-xs px-2.5 py-1 rounded-full ${TYPE_BADGE[r.type] || 'bg-gray-50 text-gray-600'}`}>
                        {r.type}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-gray-700">
                      {r.component || '—'}
                      {r.technician && <p className="text-xs text-gray-500">By {r.technician}</p>}
                    </td>
                    <td className="px-5 py-3">
                      <span className={`inline-flex px-3 py-1 rounded-full text-xs font-medium ${STATUS_BADGE[r.status] || 'bg-gray-100 text-gray-700'}`}>
                        {r.status.replace('-', ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-gray-600">{r.date}</td>
                    <td className="px-5 py-3 text-gray-600">
                      <span className="inline-flex items-center gap-1">
                        <Clock size={13} className="text-gray-400" />
                        {r.duration_hours}h
                      </span>
                    </td>
                    <td className="px-5 py-3 font-medium text-gray-900">${Number(r.cost).toLocaleString()}</td>
                    <td className="px-5 py-3">
                      <button
                        onClick={() => setDeleteTarget(r)}
                        className="p-1.5 text-gray-400 hover:text-red-600"
                        title="Delete record"
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100">
            <p className="text-sm text-gray-500">
              {filtered.length} record{filtered.length !== 1 ? 's' : ''}
            </p>
            <div className="flex items-center gap-2">
              <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={currentPage === 1} className="mechanical-button-secondary p-2 disabled:opacity-40">
                <ChevronLeft size={16} />
              </button>
              <span className="text-sm text-gray-600">
                {currentPage} / {totalPages}
              </span>
              <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="mechanical-button-secondary p-2 disabled:opacity-40">
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      <MaintenanceFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSubmit={handleCreate}
        machines={machines}
        saving={saving}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete record?"
        confirmLabel="Delete"
        message={`Delete the ${deleteTarget?.type} record for "${deleteTarget?.machine_name}"?`}
      />
    </div>
  );
};

const Kpi = ({ label, value }) => (
  <div className="bg-white rounded-xl border border-gray-200 p-5">
    <p className="text-sm text-gray-500">{label}</p>
    <p className="text-2xl font-bold text-gray-900">{value}</p>
  </div>
);

export default MaintenanceHistory;
