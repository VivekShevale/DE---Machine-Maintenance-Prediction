/**
 * Thin client for the Predictive Maintenance backend.
 *
 * All "live" numbers shown in the UI must come through here — never from
 * Math.random() or hardcoded arrays. If a page needs a new field, add a
 * matching field to the backend's MachineReading (backend/api/schemas.py)
 * rather than fabricating it client-side.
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
    const err = new Error(detail);
    err.status = res.status;
    throw err;
  }

  return res.json();
}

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

/** Most recent "Failure" predictions across all machines, newest first. */
export function getAlerts(limit = 50) {
  return request(`/alerts?limit=${limit}`);
}

/** Backend liveness check. */
export function getHealth() {
  return request('/health');
}

export { API_BASE_URL };
