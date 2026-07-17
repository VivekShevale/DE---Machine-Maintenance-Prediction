import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  TrendingUp,
  CheckCircle,
  ChevronRight,
  Download,
  FileText,
  Sparkles,
} from 'lucide-react';
import { useLiveMachines, useMachineHistory } from '../hooks/useLiveData';
import { predict } from '../services/api';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';
import {
  LoadingSkeleton,
  EmptyState,
  ErrorBanner,
  ConnectionBadge,
} from '../components/States';
import { exportCSV, exportPDF, htmlKpis, htmlTable } from '../utils/exportUtils';

const FILTERS = ['All', 'Failure', 'No Failure'];

const failureProbability = (m) =>
  m.prediction === 'Failure' ? Number(m.confidence) : 1 - Number(m.confidence);

const MANUAL_DEFAULT = {
  product_id: '',
  type: 'L',
  air_temperature: 300,
  process_temperature: 310,
  rotational_speed: 1500,
  torque: 40,
  vibration_levels: 0.03,
  operational_hours: 1000,
};

const MANUAL_FIELDS = [
  { key: 'air_temperature', label: 'Air Temperature (K)', step: 0.1 },
  { key: 'process_temperature', label: 'Process Temperature (K)', step: 0.1 },
  { key: 'rotational_speed', label: 'Rotational Speed (rpm)', step: 1 },
  { key: 'torque', label: 'Torque (Nm)', step: 0.1 },
  { key: 'vibration_levels', label: 'Vibration Levels', step: 0.001 },
  { key: 'operational_hours', label: 'Operational Hours', step: 1 },
];

function ManualPredictionModal({ open, onClose }) {
  const toast = useToast();
  const [form, setForm] = useState(MANUAL_DEFAULT);
  const [result, setResult] = useState(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(MANUAL_DEFAULT);
      setResult(null);
    }
  }, [open]);

  const set = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: key === 'product_id' || key === 'type' ? e.target.value : Number(e.target.value) }));

  const run = async () => {
    if (!form.product_id.trim()) {
      toast.error('Enter a machine / product ID');
      return;
    }
    setRunning(true);
    try {
      const payload = {
        'Product ID': form.product_id.trim(),
        type: form.type,
        'Air temperature K': form.air_temperature,
        'Process temperature K': form.process_temperature,
        'Rotational speed rpm': form.rotational_speed,
        'Torque Nm': form.torque,
        'Vibration Levels': form.vibration_levels,
        'Operational Hours': form.operational_hours,
      };
      const res = await predict(payload);
      setResult(res);
      toast.success('Prediction complete');
    } catch (err) {
      toast.error(err.message || 'Prediction failed');
    } finally {
      setRunning(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Manual Prediction"
      footer={
        <>
          <button onClick={onClose} className="mechanical-button-secondary px-4">
            Close
          </button>
          <button onClick={run} disabled={running} className="mechanical-button flex items-center gap-2 px-4 disabled:opacity-50">
            <Sparkles size={16} /> {running ? 'Running…' : 'Run Prediction'}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Machine / Product ID</label>
          <input value={form.product_id} onChange={set('product_id')} className="industrial-input w-full" placeholder="e.g. M1 or TEST-1" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Quality Type</label>
          <select value={form.type} onChange={set('type')} className="industrial-input w-full">
            {['L', 'M', 'H'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        {MANUAL_FIELDS.map((f) => (
          <div key={f.key}>
            <label className="block text-sm font-medium text-gray-700 mb-1">{f.label}</label>
            <input type="number" step={f.step} value={form[f.key]} onChange={set(f.key)} className="industrial-input w-full" />
          </div>
        ))}
      </div>

      {result && (
        <div className={`mt-5 rounded-lg border p-4 ${result.prediction === 'Failure' ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'}`}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Prediction</p>
              <p className={`text-2xl font-bold ${result.prediction === 'Failure' ? 'text-red-700' : 'text-green-700'}`}>
                {result.prediction}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-600">Confidence</p>
              <p className="text-2xl font-bold text-gray-900">{(result.confidence * 100).toFixed(1)}%</p>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

const Predictions = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const { machines, isConnected, error, loading } = useLiveMachines();
  const [filter, setFilter] = useState('All');
  const [manualOpen, setManualOpen] = useState(false);
  const [historyMachine, setHistoryMachine] = useState('');

  const { history } = useMachineHistory(historyMachine || null, 100);

  useEffect(() => {
    if (!historyMachine && machines.length > 0) setHistoryMachine(machines[0].product_id);
  }, [machines, historyMachine]);

  const filtered = machines.filter((m) => filter === 'All' || m.prediction === filter);
  const failureCount = machines.filter((m) => m.prediction === 'Failure').length;
  const avgConfidence = machines.length
    ? machines.reduce((sum, m) => sum + m.confidence, 0) / machines.length
    : 0;

  const liveRows = useMemo(
    () =>
      machines.map((m) => ({
        machine: m.product_id,
        type: m.type,
        prediction: m.prediction,
        confidence: `${(m.confidence * 100).toFixed(1)}%`,
        failure_probability: `${(failureProbability(m) * 100).toFixed(1)}%`,
        torque: m.torque,
        vibration: m.vibration_levels,
        timestamp: new Date(m.timestamp).toLocaleString(),
      })),
    [machines]
  );

  const historyRows = useMemo(
    () =>
      history
        .slice()
        .reverse()
        .map((r) => ({
          timestamp: new Date(r.timestamp).toLocaleString(),
          prediction: r.prediction,
          confidence: `${(r.confidence * 100).toFixed(1)}%`,
          air_temperature: r.air_temperature,
          process_temperature: r.process_temperature,
          rotational_speed: r.rotational_speed,
          torque: r.torque,
          vibration_levels: r.vibration_levels,
        })),
    [history]
  );

  const exportLiveCSV = () => {
    try {
      exportCSV(liveRows, { filename: 'predictions' });
      toast.success('Predictions exported to CSV');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const exportLivePDF = () => {
    try {
      exportPDF({
        title: 'Prediction Report',
        subtitle: 'Fine-tuned Balanced Random Forest',
        bodyHtml:
          htmlKpis([
            { label: 'Machines', value: machines.length },
            { label: 'Predicted Failures', value: failureCount },
            { label: 'Avg Confidence', value: `${(avgConfidence * 100).toFixed(1)}%` },
          ]) +
          '<h2>Live Predictions</h2>' +
          htmlTable(liveRows, [
            { key: 'machine', label: 'Machine' },
            { key: 'type', label: 'Type' },
            { key: 'prediction', label: 'Prediction' },
            { key: 'confidence', label: 'Confidence' },
            { key: 'failure_probability', label: 'Failure Prob.' },
            { key: 'timestamp', label: 'Timestamp' },
          ]),
      });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const exportHistoryCSV = () => {
    try {
      exportCSV(historyRows, { filename: `prediction_history_${historyMachine}` });
      toast.success('Prediction history exported');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Predictions</h1>
          <p className="text-gray-600">Live model output for every machine, plus manual what-if predictions</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <ConnectionBadge connected={isConnected} />
          <button onClick={() => setManualOpen(true)} className="mechanical-button flex items-center gap-2">
            <Sparkles size={16} /> Manual Prediction
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} />}

      {loading && machines.length === 0 && !error ? (
        <LoadingSkeleton rows={4} />
      ) : machines.length === 0 && !error ? (
        <div className="bg-white rounded-xl border border-gray-200">
          <EmptyState
            icon={TrendingUp}
            title="No predictions yet"
            message="Predictions appear as the simulator streams readings. You can also run a manual prediction above."
          />
        </div>
      ) : (
        machines.length > 0 && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <SummaryStat label="Machines reporting" value={machines.length} />
              <SummaryStat label="Predicted failures" value={failureCount} color={failureCount > 0 ? 'text-red-600' : 'text-gray-900'} />
              <SummaryStat label="Average confidence" value={`${(avgConfidence * 100).toFixed(1)}%`} />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2">
                {FILTERS.map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium border ${
                      filter === f ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button onClick={exportLiveCSV} className="mechanical-button-secondary flex items-center gap-2">
                  <Download size={16} /> CSV
                </button>
                <button onClick={exportLivePDF} className="mechanical-button-secondary flex items-center gap-2">
                  <FileText size={16} /> PDF
                </button>
              </div>
            </div>

            {/* Live predictions table */}
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-500 text-left">
                    <tr>
                      <th className="px-5 py-3 font-medium">Machine</th>
                      <th className="px-5 py-3 font-medium">Type</th>
                      <th className="px-5 py-3 font-medium">Prediction</th>
                      <th className="px-5 py-3 font-medium">Confidence</th>
                      <th className="px-5 py-3 font-medium">Failure Prob.</th>
                      <th className="px-5 py-3 font-medium">Torque</th>
                      <th className="px-5 py-3 font-medium">Vibration</th>
                      <th className="px-5 py-3 font-medium">Updated</th>
                      <th className="px-5 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((m) => (
                      <tr key={m.product_id} className="border-t border-gray-100 hover:bg-gray-50 cursor-pointer" onClick={() => navigate(`/machine/${m.product_id}`)}>
                        <td className="px-5 py-3 font-medium text-gray-900">{m.product_id}</td>
                        <td className="px-5 py-3 text-gray-600">{m.type}</td>
                        <td className="px-5 py-3">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${m.prediction === 'Failure' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                            {m.prediction === 'Failure' ? <TrendingUp size={12} /> : <CheckCircle size={12} />}
                            {m.prediction}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-20 bg-gray-100 rounded-full h-2">
                              <div className={`h-2 rounded-full ${m.prediction === 'Failure' ? 'bg-red-500' : 'bg-green-500'}`} style={{ width: `${(m.confidence * 100).toFixed(0)}%` }} />
                            </div>
                            <span className="text-gray-600">{(m.confidence * 100).toFixed(1)}%</span>
                          </div>
                        </td>
                        <td className="px-5 py-3 text-gray-600">{(failureProbability(m) * 100).toFixed(1)}%</td>
                        <td className="px-5 py-3 text-gray-600">{m.torque}</td>
                        <td className="px-5 py-3 text-gray-600">{m.vibration_levels}</td>
                        <td className="px-5 py-3 text-gray-500">{new Date(m.timestamp).toLocaleTimeString()}</td>
                        <td className="px-5 py-3 text-gray-400">
                          <ChevronRight size={16} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {filtered.length === 0 && <p className="text-center text-sm text-gray-400 py-10">No machines match this filter right now.</p>}
            </div>

            {/* Prediction history */}
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Prediction History</h3>
                <div className="flex items-center gap-2">
                  <select value={historyMachine} onChange={(e) => setHistoryMachine(e.target.value)} className="industrial-input">
                    {machines.map((m) => (
                      <option key={m.product_id} value={m.product_id}>
                        {m.product_id}
                      </option>
                    ))}
                  </select>
                  <button onClick={exportHistoryCSV} className="mechanical-button-secondary flex items-center gap-2">
                    <Download size={16} /> CSV
                  </button>
                </div>
              </div>
              {historyRows.length === 0 ? (
                <p className="text-sm text-gray-400 py-8 text-center">Collecting history for {historyMachine}…</p>
              ) : (
                <div className="overflow-x-auto max-h-96 overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-gray-500 text-left sticky top-0">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">Timestamp</th>
                        <th className="px-4 py-2.5 font-medium">Prediction</th>
                        <th className="px-4 py-2.5 font-medium">Confidence</th>
                        <th className="px-4 py-2.5 font-medium">Torque</th>
                        <th className="px-4 py-2.5 font-medium">Vibration</th>
                      </tr>
                    </thead>
                    <tbody>
                      {historyRows.map((r, i) => (
                        <tr key={i} className="border-t border-gray-100">
                          <td className="px-4 py-2.5 text-gray-600">{r.timestamp}</td>
                          <td className="px-4 py-2.5">
                            <span className={`text-xs font-medium ${r.prediction === 'Failure' ? 'text-red-600' : 'text-green-600'}`}>{r.prediction}</span>
                          </td>
                          <td className="px-4 py-2.5 text-gray-600">{r.confidence}</td>
                          <td className="px-4 py-2.5 text-gray-600">{r.torque}</td>
                          <td className="px-4 py-2.5 text-gray-600">{r.vibration_levels}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )
      )}

      <ManualPredictionModal open={manualOpen} onClose={() => setManualOpen(false)} />
    </div>
  );
};

const SummaryStat = ({ label, value, color = 'text-gray-900' }) => (
  <div className="bg-white rounded-xl border border-gray-200 p-5">
    <p className="text-sm text-gray-500">{label}</p>
    <p className={`text-2xl font-bold ${color}`}>{value}</p>
  </div>
);

export default Predictions;
