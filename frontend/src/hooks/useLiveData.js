import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getMachines,
  getMachineHistory,
  getAlerts,
  getRegistryMachines,
} from '../services/api';

// Matches the simulator's own loop interval (other/simulator/simulator.py
// sleeps 3s between rounds), so we're never polling faster than new data
// can actually arrive.
const POLL_INTERVAL_MS = 3000;

/**
 * Polls GET /machines and keeps the latest reading + prediction for every
 * machine the simulator has reported, in state. This is the single source
 * of truth for "live" data across the app — Dashboard, SensorData,
 * Predictions, MachineDetails, and Alerts all derive from this instead of
 * generating their own numbers.
 */
export function useLiveMachines() {
  const [machines, setMachines] = useState([]);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const timerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    async function poll() {
      try {
        const data = await getMachines();
        if (cancelled) return;
        setMachines(data);
        setIsConnected(true);
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setIsConnected(false);
        setError(err.message || 'Could not reach the backend API');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    poll();
    timerRef.current = setInterval(poll, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(timerRef.current);
    };
  }, []);

  return { machines, isConnected, error, loading };
}

/**
 * Polls the history endpoint for a single machine, for trend charts.
 * Pass null/undefined machineId to skip fetching (e.g. while the user
 * hasn't picked a machine yet).
 */
export function useMachineHistory(machineId, limit = 50) {
  const [history, setHistory] = useState([]);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!machineId) {
      setHistory([]);
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);

    async function poll() {
      try {
        const data = await getMachineHistory(machineId, limit);
        if (cancelled) return;
        setHistory(data);
        setIsConnected(true);
        setError(null);
      } catch (err) {
        if (cancelled) return;
        // 404 just means no data yet for this machine - not a connection error
        if (err.status !== 404) setIsConnected(false);
        setHistory([]);
        setError(err.message || 'Could not reach the backend API');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    poll();
    const timer = setInterval(poll, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [machineId, limit]);

  return { history, isConnected, error, loading };
}

/**
 * Polls the machine registry (metadata + connectivity + merged live health).
 * Returns a `refresh` callback so pages can re-fetch immediately after a
 * create/update/delete instead of waiting for the next poll.
 */
export function useRegistryMachines() {
  const [machines, setMachines] = useState([]);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const cancelledRef = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const data = await getRegistryMachines();
      if (cancelledRef.current) return;
      setMachines(data);
      setIsConnected(true);
      setError(null);
    } catch (err) {
      if (cancelledRef.current) return;
      setIsConnected(false);
      setError(err.message || 'Could not reach the backend API');
    } finally {
      if (!cancelledRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    cancelledRef.current = false;
    refresh();
    const timer = setInterval(refresh, POLL_INTERVAL_MS);
    return () => {
      cancelledRef.current = true;
      clearInterval(timer);
    };
  }, [refresh]);

  return { machines, isConnected, error, loading, refresh };
}

/** Polls for the most recent structured alerts across all machines. */
export function useLiveAlerts(limit = 200) {
  const [alerts, setAlerts] = useState([]);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const cancelledRef = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const data = await getAlerts(limit);
      if (cancelledRef.current) return;
      setAlerts(data);
      setIsConnected(true);
      setError(null);
    } catch (err) {
      if (cancelledRef.current) return;
      setIsConnected(false);
      setError(err.message || 'Could not reach the backend API');
    } finally {
      if (!cancelledRef.current) setLoading(false);
    }
  }, [limit]);

  useEffect(() => {
    cancelledRef.current = false;
    refresh();
    const timer = setInterval(refresh, POLL_INTERVAL_MS);
    return () => {
      cancelledRef.current = true;
      clearInterval(timer);
    };
  }, [refresh]);

  return { alerts, isConnected, error, loading, refresh };
}
