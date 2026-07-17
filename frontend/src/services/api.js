/**
 * Thin client for the Predictive Maintenance backend.
 *
 * All "live" numbers shown in the UI must come through here — never from
 * Math.random() or hardcoded arrays. If a page needs a new field, add a
 * matching field to the backend rather than fabricating it client-side.
 *
 * Base URL is configurable via VITE_API_URL (see .env.example) so the same
 * build works against localhost in dev and a deployed API in production.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch {
      // response wasn't JSON, fall back to statusText
    }
    const err = new Error(typeof detail === 'string' ? detail : 'Request failed');
    err.status = res.status;
    throw err;
  }

  if (res.status === 204) return null;
  return res.json();
}

const post = (path, body) =>
  request(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined });
const put = (path, body) =>
  request(path, { method: 'PUT', body: JSON.stringify(body) });
const del = (path) => request(path, { method: 'DELETE' });

// ---------------------------------------------------------------------------
// Live readings (existing endpoints — unchanged contract)
// ---------------------------------------------------------------------------

/** Latest reading + prediction for every machine the simulator has reported. */
export function getMachines() {
  return request('/machines');
}

/** Latest reading + prediction for a single machine. */
export function getMachine(machineId) {
  return request(`/machines/${encodeURIComponent(machineId)}`);
}

/** Recent readings for one machine, oldest first — for trend charts. */
export function getMachineHistory(machineId, limit = 50) {
  return request(`/machines/${encodeURIComponent(machineId)}/history?limit=${limit}`);
}

/** Backend liveness check. */
export function getHealth() {
  return request('/health');
}

/** Run a one-off (manual) prediction through the trained model. */
export function predict(reading) {
  return post('/predict', reading);
}

// ---------------------------------------------------------------------------
// Machine registry (management CRUD + connectivity)
// ---------------------------------------------------------------------------
export function getRegistryMachines() {
  return request('/api/machines');
}

export function getRegistryMachine(id) {
  return request(`/api/machines/${encodeURIComponent(id)}`);
}

export function createMachine(data) {
  return post('/api/machines', data);
}

export function updateMachine(id, data) {
  return put(`/api/machines/${encodeURIComponent(id)}`, data);
}

export function deleteMachine(id) {
  return del(`/api/machines/${encodeURIComponent(id)}`);
}

export function setConnectivity(id, data) {
  return post(`/api/machines/${encodeURIComponent(id)}/connectivity`, data);
}

// ---------------------------------------------------------------------------
// Alerts
// ---------------------------------------------------------------------------
/** Structured, acknowledgeable alerts (newest first). */
export function getAlerts(limit = 200) {
  return request(`/api/alerts?limit=${limit}`);
}

export function acknowledgeAlert(alertId) {
  return post(`/api/alerts/${encodeURIComponent(alertId)}/acknowledge`);
}

// ---------------------------------------------------------------------------
// Maintenance
// ---------------------------------------------------------------------------
export function getMaintenance() {
  return request('/api/maintenance');
}

export function createMaintenance(data) {
  return post('/api/maintenance', data);
}

export function updateMaintenance(id, data) {
  return put(`/api/maintenance/${encodeURIComponent(id)}`, data);
}

export function deleteMaintenance(id) {
  return del(`/api/maintenance/${encodeURIComponent(id)}`);
}

export function getRecommendations() {
  return request('/api/maintenance/recommendations');
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
export function getSettings() {
  return request('/api/settings');
}

export function updateSettings(data) {
  return put('/api/settings', data);
}

export { API_BASE_URL };
