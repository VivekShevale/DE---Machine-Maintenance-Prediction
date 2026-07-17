import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Eye,
  Download,
  Plug,
  PlugZap,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  HardDrive,
} from 'lucide-react';
import { useRegistryMachines } from '../hooks/useLiveData';
import {
  createMachine,
  updateMachine,
  deleteMachine,
  setConnectivity,
} from '../services/api';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import {
  LoadingSkeleton,
  EmptyState,
  ErrorBanner,
  ConnectionBadge,
} from '../components/States';
import { exportCSV } from '../utils/exportUtils';

const STATUS_OPTIONS = ['operational', 'idle', 'maintenance', 'offline'];
const QUALITY_OPTIONS = ['L', 'M', 'H'];
const PAGE_SIZE = 6;

const EMPTY_FORM = {
  id: '',
  name: '',
  machine_type: '',
  quality_type: 'L',
  manufacturer: '',
  model_number: '',
  installation_date: '',
  plant: '',
  department: '',
  status: 'operational',
  description: '',
  operational_hours: 0,
};

// ---------------------------------------------------------------------------
// Add / Edit form modal
// ---------------------------------------------------------------------------
function MachineFormModal({ open, onClose, onSubmit, initial, saving }) {
  const isEdit = Boolean(initial?.id);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (open) {
      setForm(initial ? { ...EMPTY_FORM, ...initial } : EMPTY_FORM);
      setErrors({});
    }
  }, [open, initial]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const validate = () => {
    const next = {};
    if (!isEdit) {
      if (!form.id.trim()) next.id = 'Machine ID is required';
      else if (!/^[A-Za-z0-9_-]+$/.test(form.id.trim()))
        next.id = 'Use letters, numbers, - or _ only';
    }
    if (!form.name.trim()) next.name = 'Machine name is required';
    if (!QUALITY_OPTIONS.includes(form.quality_type)) next.quality_type = 'Pick L, M or H';
    if (form.operational_hours < 0) next.operational_hours = 'Cannot be negative';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = () => {
    if (!validate()) return;
    onSubmit({
      ...form,
      id: form.id.trim(),
      operational_hours: Number(form.operational_hours) || 0,
    });
  };

  const field = (label, key, opts = {}) => (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {opts.type === 'select' ? (
        <select value={form[key]} onChange={set(key)} className="industrial-input w-full">
          {opts.options.map((o) => (
            <option key={o} value={o}>
              {opts.labels?.[o] || o}
            </option>
          ))}
        </select>
      ) : opts.type === 'textarea' ? (
        <textarea
          value={form[key]}
          onChange={set(key)}
          rows={2}
          className="industrial-input w-full resize-none"
          placeholder={opts.placeholder}
        />
      ) : (
        <input
          type={opts.type || 'text'}
          value={form[key]}
          onChange={set(key)}
          disabled={opts.disabled}
          placeholder={opts.placeholder}
          className="industrial-input w-full disabled:opacity-60 disabled:cursor-not-allowed"
        />
      )}
      {errors[key] && <p className="text-xs text-red-600 mt-1">{errors[key]}</p>}
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={isEdit ? `Edit ${initial?.name || initial?.id}` : 'Add New Machine'}
      footer={
        <>
          <button onClick={onClose} className="mechanical-button-secondary px-4" disabled={saving}>
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={saving}
            className="mechanical-button flex items-center gap-2 px-4 disabled:opacity-50"
          >
            {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Add Machine'}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {field('Machine ID *', 'id', { disabled: isEdit, placeholder: 'e.g. M5' })}
        {field('Machine Name *', 'name', { placeholder: 'e.g. CNC Mill 5' })}
        {field('Machine Type', 'machine_type', { placeholder: 'e.g. CNC Mill' })}
        {field('Quality Type * (model input)', 'quality_type', {
          type: 'select',
          options: QUALITY_OPTIONS,
          labels: { L: 'L — Low', M: 'M — Medium', H: 'H — High' },
        })}
        {field('Manufacturer', 'manufacturer', { placeholder: 'e.g. Haas' })}
        {field('Model Number', 'model_number', { placeholder: 'e.g. VF-2' })}
        {field('Installation Date', 'installation_date', { type: 'date' })}
        {field('Operating Status', 'status', {
          type: 'select',
          options: STATUS_OPTIONS,
          labels: Object.fromEntries(STATUS_OPTIONS.map((s) => [s, s[0].toUpperCase() + s.slice(1)])),
        })}
        {field('Plant / Factory', 'plant', { placeholder: 'e.g. Plant A' })}
        {field('Department', 'department', { placeholder: 'e.g. Machining' })}
        {field('Operational Hours', 'operational_hours', { type: 'number' })}
        <div className="sm:col-span-2">
          {field('Description', 'description', {
            type: 'textarea',
            placeholder: 'Optional notes about this machine',
          })}
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------
const Machines = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const { machines, isConnected, error, loading, refresh } = useRegistryMachines();

  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortKey, setSortKey] = useState('name');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [busyId, setBusyId] = useState(null);

  // Open the Add modal when arriving via the "Add Machine" quick action.
  useEffect(() => {
    if (searchParams.get('action') === 'new') {
      setEditing(null);
      setFormOpen(true);
      searchParams.delete('action');
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = machines.filter((m) => {
      const matchesSearch =
        !q ||
        [m.id, m.name, m.manufacturer, m.plant, m.department, m.machine_type]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q));
      const matchesStatus = statusFilter === 'all' || m.status === statusFilter;
      return matchesSearch && matchesStatus;
    });

    list = [...list].sort((a, b) => {
      if (sortKey === 'health')
        return (b.health_score ?? -1) - (a.health_score ?? -1);
      if (sortKey === 'status') return (a.status || '').localeCompare(b.status || '');
      if (sortKey === 'id') return a.id.localeCompare(b.id);
      return (a.name || '').localeCompare(b.name || '');
    });
    return list;
  }, [machines, search, statusFilter, sortKey]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => setPage(1), [search, statusFilter, sortKey]);

  // ---- CRUD handlers -------------------------------------------------------
  const handleSubmit = async (data) => {
    setSaving(true);
    try {
      if (editing) {
        await updateMachine(editing.id, data);
        toast.success(`Machine "${data.name}" updated`);
      } else {
        await createMachine(data);
        toast.success(`Machine "${data.name}" added`);
      }
      setFormOpen(false);
      setEditing(null);
      await refresh();
    } catch (err) {
      toast.error(err.message || 'Could not save machine');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteMachine(deleteTarget.id);
      toast.success(`Machine "${deleteTarget.name}" removed`);
      setDeleteTarget(null);
      await refresh();
    } catch (err) {
      toast.error(err.message || 'Could not delete machine');
    } finally {
      setDeleting(false);
    }
  };

  const toggleConnectivity = async (machine, patch, message) => {
    setBusyId(machine.id);
    try {
      await setConnectivity(machine.id, patch);
      toast.success(message);
      await refresh();
    } catch (err) {
      toast.error(err.message || 'Could not update connectivity');
    } finally {
      setBusyId(null);
    }
  };

  const handleExport = () => {
    try {
      exportCSV(
        filtered.map((m) => ({
          id: m.id,
          name: m.name,
          type: m.machine_type,
          quality_type: m.quality_type,
          manufacturer: m.manufacturer,
          model_number: m.model_number,
          plant: m.plant,
          department: m.department,
          status: m.status,
          connected: m.connected,
          monitoring: m.monitoring,
          health_score: m.health_score ?? '',
          prediction: m.prediction ?? '',
          installation_date: m.installation_date,
          operational_hours: m.operational_hours,
        })),
        { filename: 'machines' }
      );
      toast.success('Machines exported to CSV');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Machine Management</h1>
          <p className="text-gray-600">Add, edit, remove and connect machines to the live simulator</p>
        </div>
        <div className="flex items-center gap-3">
          <ConnectionBadge connected={isConnected} />
          <button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            className="mechanical-button flex items-center gap-2"
          >
            <Plus size={16} /> Add Machine
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} />}

      {/* Controls */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, ID, plant, manufacturer…"
            className="industrial-input w-full pl-10"
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="industrial-input"
          >
            <option value="all">All statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s[0].toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
          <select
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value)}
            className="industrial-input"
          >
            <option value="name">Sort: Name</option>
            <option value="id">Sort: ID</option>
            <option value="status">Sort: Status</option>
            <option value="health">Sort: Health</option>
          </select>
          <button
            onClick={handleExport}
            className="mechanical-button-secondary flex items-center gap-2"
          >
            <Download size={16} /> Export
          </button>
        </div>
      </div>

      {/* List */}
      {loading && machines.length === 0 ? (
        <LoadingSkeleton rows={4} />
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200">
          <EmptyState
            icon={HardDrive}
            title={machines.length === 0 ? 'No machines yet' : 'No machines match your filters'}
            message={
              machines.length === 0
                ? 'Add your first machine to start streaming telemetry and predictions.'
                : 'Try adjusting your search or filters.'
            }
            action={
              machines.length === 0 && (
                <button
                  onClick={() => {
                    setEditing(null);
                    setFormOpen(true);
                  }}
                  className="mechanical-button flex items-center gap-2"
                >
                  <Plus size={16} /> Add Machine
                </button>
              )
            }
          />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {pageItems.map((m) => (
              <MachineCard
                key={m.id}
                machine={m}
                busy={busyId === m.id}
                onView={() => navigate(`/machine/${m.id}`)}
                onEdit={() => {
                  setEditing(m);
                  setFormOpen(true);
                }}
                onDelete={() => setDeleteTarget(m)}
                onToggleConnected={() =>
                  toggleConnectivity(
                    m,
                    { connected: !m.connected },
                    m.connected ? `${m.id} disconnected` : `${m.id} connected`
                  )
                }
                onToggleMonitoring={() =>
                  toggleConnectivity(
                    m,
                    { monitoring: !m.monitoring },
                    m.monitoring ? `Monitoring stopped for ${m.id}` : `Monitoring started for ${m.id}`
                  )
                }
              />
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-500">
                Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                {Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length}
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="mechanical-button-secondary p-2 disabled:opacity-40"
                >
                  <ChevronLeft size={16} />
                </button>
                <span className="text-sm text-gray-600">
                  Page {currentPage} / {totalPages}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="mechanical-button-secondary p-2 disabled:opacity-40"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      <MachineFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSubmit={handleSubmit}
        initial={editing}
        saving={saving}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete machine?"
        confirmLabel="Delete"
        message={`This permanently removes "${deleteTarget?.name || deleteTarget?.id}" and its cached live data. This cannot be undone.`}
      />
    </div>
  );
};

const STATUS_BADGE = {
  operational: 'bg-green-100 text-green-700',
  idle: 'bg-gray-100 text-gray-600',
  maintenance: 'bg-amber-100 text-amber-700',
  offline: 'bg-red-100 text-red-700',
};

const MachineCard = ({
  machine,
  busy,
  onView,
  onEdit,
  onDelete,
  onToggleConnected,
  onToggleMonitoring,
}) => (
  <div className="bg-white rounded-xl border border-gray-200 p-5 flex flex-col">
    <div className="flex items-start justify-between mb-3">
      <div className="min-w-0">
        <h3 className="font-semibold text-gray-900 truncate">{machine.name}</h3>
        <p className="text-xs text-gray-500">
          {machine.id} · {machine.machine_type || 'Machine'} · Type {machine.quality_type}
        </p>
      </div>
      <span
        className={`text-xs px-2 py-1 rounded-full capitalize shrink-0 ${
          STATUS_BADGE[machine.status] || 'bg-gray-100 text-gray-600'
        }`}
      >
        {machine.status}
      </span>
    </div>

    <div className="grid grid-cols-2 gap-2 text-xs text-gray-600 mb-4">
      <span className="truncate">🏭 {machine.plant || '—'}</span>
      <span className="truncate">🔧 {machine.department || '—'}</span>
      <span className="truncate">🏷 {machine.manufacturer || '—'}</span>
      <span className="truncate">⏱ {Math.round(machine.operational_hours || 0)} hrs</span>
    </div>

    <div className="flex items-center gap-2 mb-4">
      {machine.has_live_data ? (
        <>
          <span
            className={`text-xs font-medium px-2 py-1 rounded ${
              machine.prediction === 'Failure'
                ? 'bg-red-100 text-red-700'
                : 'bg-green-100 text-green-700'
            }`}
          >
            {machine.prediction}
          </span>
          <span className="text-xs text-gray-500">Health {machine.health_score}%</span>
        </>
      ) : (
        <span className="text-xs text-gray-400">No live data yet</span>
      )}
    </div>

    {/* Connectivity controls */}
    <div className="flex items-center gap-2 mb-4">
      <button
        onClick={onToggleConnected}
        disabled={busy}
        className={`flex-1 flex items-center justify-center gap-1 text-xs font-medium px-2 py-2 rounded-lg border disabled:opacity-50 ${
          machine.connected
            ? 'border-green-200 bg-green-50 text-green-700'
            : 'border-gray-200 bg-gray-50 text-gray-600'
        }`}
        title={machine.connected ? 'Disconnect simulator' : 'Connect simulator'}
      >
        {machine.connected ? <PlugZap size={14} /> : <Plug size={14} />}
        {machine.connected ? 'Connected' : 'Connect'}
      </button>
      <button
        onClick={onToggleMonitoring}
        disabled={busy || !machine.connected}
        className={`flex-1 flex items-center justify-center gap-1 text-xs font-medium px-2 py-2 rounded-lg border disabled:opacity-40 ${
          machine.monitoring
            ? 'border-blue-200 bg-blue-50 text-blue-700'
            : 'border-gray-200 bg-gray-50 text-gray-600'
        }`}
        title={machine.monitoring ? 'Stop monitoring' : 'Start monitoring'}
      >
        {machine.monitoring ? <Pause size={14} /> : <Play size={14} />}
        {machine.monitoring ? 'Monitoring' : 'Monitor'}
      </button>
    </div>

    <div className="flex items-center gap-2 mt-auto pt-3 border-t border-gray-100">
      <button
        onClick={onView}
        className="flex-1 mechanical-button-secondary flex items-center justify-center gap-1 text-sm"
      >
        <Eye size={14} /> View
      </button>
      <button onClick={onEdit} className="p-2 text-gray-500 hover:text-blue-600" title="Edit">
        <Edit2 size={16} />
      </button>
      <button onClick={onDelete} className="p-2 text-gray-500 hover:text-red-600" title="Delete">
        <Trash2 size={16} />
      </button>
    </div>
  </div>
);

export default Machines;
