import React, { useEffect, useState } from 'react';
import {
  Settings as SettingsIcon,
  Bell,
  AlertTriangle,
  Save,
  RotateCw,
  Database,
  Cpu,
  CheckCircle,
} from 'lucide-react';
import { getSettings, updateSettings, getHealth } from '../services/api';
import { useToast } from '../components/Toast';
import { LoadingSkeleton, ErrorBanner } from '../components/States';

const TABS = [
  { id: 'general', label: 'General', icon: SettingsIcon },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'thresholds', label: 'Thresholds', icon: AlertTriangle },
];

const THRESHOLD_META = {
  air_temperature: { label: 'Air Temperature', unit: 'K', step: 1 },
  process_temperature: { label: 'Process Temperature', unit: 'K', step: 1 },
  rotational_speed: { label: 'Rotational Speed', unit: 'rpm', step: 10 },
  torque: { label: 'Torque', unit: 'Nm', step: 1 },
  vibration: { label: 'Vibration', unit: '', step: 0.005 },
};

const NOTIF_LABELS = {
  email_alerts: 'Email Alerts',
  push_notifications: 'Push Notifications',
  critical_alerts: 'Critical Alerts',
  weekly_reports: 'Weekly Reports',
  predictive_alerts: 'Predictive Alerts',
};

const Settings = () => {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState('general');
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [health, setHealth] = useState(null);

  useEffect(() => {
    getSettings()
      .then((data) => {
        setSettings(data);
        setError(null);
      })
      .catch((err) => setError(err.message || 'Could not load settings'))
      .finally(() => setLoading(false));
    getHealth().then(setHealth).catch(() => setHealth(null));
  }, []);

  const setSection = (section, key, value) => {
    setSettings((s) => ({ ...s, [section]: { ...s[section], [key]: value } }));
    setDirty(true);
  };

  const validate = () => {
    const g = settings.general;
    const n = settings.notifications;
    if (!g.system_name?.trim()) {
      toast.error('System name is required');
      return false;
    }
    if (!(Number(g.data_retention_days) > 0)) {
      toast.error('Data retention must be greater than 0 days');
      return false;
    }
    if (n.email_alerts && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(n.email_address || '')) {
      toast.error('Enter a valid email address for email alerts');
      return false;
    }
    const badThreshold = Object.entries(settings.thresholds).find(
      ([, v]) => Number.isNaN(Number(v)) || Number(v) < 0
    );
    if (badThreshold) {
      toast.error(`Invalid threshold value for ${badThreshold[0]}`);
      return false;
    }
    return true;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const saved = await updateSettings(settings);
      setSettings(saved);
      setDirty(false);
      toast.success('Settings saved');
    } catch (err) {
      toast.error(err.message || 'Could not save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    getSettings().then((data) => {
      setSettings(data);
      setDirty(false);
      toast.info('Reverted to last saved settings');
    });
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-gray-900">System Settings</h1>
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (error || !settings) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-gray-900">System Settings</h1>
        <ErrorBanner message={error} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">System Settings</h1>
          <p className="text-gray-600">Configure your predictive maintenance system</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={handleReset} disabled={!dirty || saving} className="mechanical-button-secondary flex items-center gap-2 disabled:opacity-50">
            <RotateCw size={16} /> Revert
          </button>
          <button onClick={handleSave} disabled={saving} className="mechanical-button flex items-center gap-2 disabled:opacity-50">
            <Save size={16} /> {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </div>

      {dirty && (
        <p className="text-sm text-amber-600 flex items-center gap-2">
          <AlertTriangle size={14} /> You have unsaved changes.
        </p>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 font-medium transition-colors ${
                activeTab === tab.id ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Icon size={18} /> {tab.label}
            </button>
          );
        })}
      </div>

      <div className="mechanical-card p-6 sm:p-8">
        {activeTab === 'general' && (
          <div className="space-y-6">
            <h2 className="text-xl font-bold text-gray-900">General Settings</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Field label="System Name">
                <input
                  value={settings.general.system_name}
                  onChange={(e) => setSection('general', 'system_name', e.target.value)}
                  className="industrial-input w-full"
                />
              </Field>
              <Field label="Time Zone">
                <select
                  value={settings.general.timezone}
                  onChange={(e) => setSection('general', 'timezone', e.target.value)}
                  className="industrial-input w-full"
                >
                  {['UTC', 'EST', 'PST', 'CET', 'IST'].map((tz) => (
                    <option key={tz}>{tz}</option>
                  ))}
                </select>
              </Field>
              <Field label="Data Retention (Days)">
                <input
                  type="number"
                  min="1"
                  value={settings.general.data_retention_days}
                  onChange={(e) => setSection('general', 'data_retention_days', Number(e.target.value))}
                  className="industrial-input w-full"
                />
              </Field>
              <Field label="Update Frequency">
                <select
                  value={settings.general.update_frequency}
                  onChange={(e) => setSection('general', 'update_frequency', e.target.value)}
                  className="industrial-input w-full"
                >
                  {['Real-time (3 seconds)', 'Fast (5 seconds)', 'Normal (30 seconds)', 'Slow (1 minute)'].map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="flex flex-wrap items-center gap-6">
              <Checkbox
                label="Enable automatic updates"
                checked={settings.general.auto_updates}
                onChange={(v) => setSection('general', 'auto_updates', v)}
              />
              <Checkbox
                label="Enable automatic data backup"
                checked={settings.general.auto_backup}
                onChange={(v) => setSection('general', 'auto_backup', v)}
              />
            </div>
          </div>
        )}

        {activeTab === 'notifications' && (
          <div className="space-y-6">
            <h2 className="text-xl font-bold text-gray-900">Notification Settings</h2>
            <div className="space-y-3">
              {Object.keys(NOTIF_LABELS).map((key) => (
                <div key={key} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <h4 className="font-medium text-gray-900">{NOTIF_LABELS[key]}</h4>
                  </div>
                  <Toggle checked={settings.notifications[key]} onChange={(v) => setSection('notifications', key, v)} />
                </div>
              ))}
            </div>
            <div className="border-t border-gray-200 pt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              <Field label="Email Address">
                <input
                  type="email"
                  value={settings.notifications.email_address}
                  onChange={(e) => setSection('notifications', 'email_address', e.target.value)}
                  className="industrial-input w-full"
                />
              </Field>
              <Field label="SMS Number (critical alerts)">
                <input
                  type="tel"
                  value={settings.notifications.sms_number}
                  onChange={(e) => setSection('notifications', 'sms_number', e.target.value)}
                  className="industrial-input w-full"
                  placeholder="+1 555 123 4567"
                />
              </Field>
            </div>
          </div>
        )}

        {activeTab === 'thresholds' && (
          <div className="space-y-6">
            <h2 className="text-xl font-bold text-gray-900">Alert Thresholds</h2>
            <p className="text-gray-600">Sensor levels used to flag machines for attention.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Object.entries(settings.thresholds).map(([key, value]) => {
                const meta = THRESHOLD_META[key] || { label: key, unit: '', step: 1 };
                return (
                  <div key={key} className="p-4 bg-gray-50 rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-medium text-gray-900">{meta.label}</h4>
                      <span className="text-sm text-gray-500">{meta.unit}</span>
                    </div>
                    <input
                      type="number"
                      step={meta.step}
                      min="0"
                      value={value}
                      onChange={(e) => setSection('thresholds', key, Number(e.target.value))}
                      className="industrial-input w-full"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Live system info (real values from the backend) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <InfoCard icon={Cpu} color="text-green-500" title="ML Model">
          <Row label="Model" value="Balanced Random Forest" />
          <Row label="Loaded" value={health?.model_loaded ? 'Yes' : 'No'} />
          <Row label="Status" value={health?.status || '—'} />
        </InfoCard>
        <InfoCard icon={Database} color="text-blue-500" title="Live Data">
          <Row label="Machines w/ data" value={health?.machines_with_data ?? '—'} />
          <Row label="Retention" value={`${settings.general.data_retention_days} days`} />
          <Row label="Backend" value={health ? 'Online' : 'Unreachable'} />
        </InfoCard>
        <InfoCard icon={CheckCircle} color="text-purple-500" title="Configuration">
          <Row label="System" value={settings.general.system_name} />
          <Row label="Timezone" value={settings.general.timezone} />
          <Row label="Updates" value={settings.general.update_frequency} />
        </InfoCard>
      </div>
    </div>
  );
};

const Field = ({ label, children }) => (
  <div>
    <label className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
    {children}
  </div>
);

const Checkbox = ({ label, checked, onChange }) => (
  <label className="flex items-center gap-2 cursor-pointer">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 text-blue-600 rounded" />
    <span className="text-sm text-gray-700">{label}</span>
  </label>
);

const Toggle = ({ checked, onChange }) => (
  <label className="relative inline-flex items-center cursor-pointer">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="sr-only peer" />
    <div className="w-11 h-6 bg-gray-300 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600" />
  </label>
);

const InfoCard = ({ icon: Icon, color, title, children }) => (
  <div className="mechanical-card p-6">
    <div className="flex items-center gap-3 mb-4">
      <Icon size={20} className={color} />
      <h3 className="font-medium text-gray-900">{title}</h3>
    </div>
    <div className="space-y-2">{children}</div>
  </div>
);

const Row = ({ label, value }) => (
  <div className="flex justify-between text-sm">
    <span className="text-gray-600">{label}</span>
    <span className="font-medium text-gray-900 truncate ml-2">{value}</span>
  </div>
);

export default Settings;
