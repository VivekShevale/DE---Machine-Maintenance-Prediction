/**
 * Client-side mirror of backend/api/analytics.py.
 *
 * Pages that only hold live readings (Dashboard, MachineDetails, Predictions)
 * use these helpers so health/recommendation labels are consistent everywhere,
 * without an extra round-trip. The backend remains the source of truth for the
 * failure decision itself — these only derive presentation from it.
 */

const PROCESS_TEMP_HIGH = 313.0;
const TORQUE_HIGH = 55.0;
const VIBRATION_HIGH = 0.045;
const ROT_SPEED_HIGH = 1750.0;
const LUBE_INTERVAL_HOURS = 2200.0;
const DESIGN_LIFE_HOURS = 5000.0;

export function healthScore(reading) {
  if (!reading) return null;
  const confidence = Number(reading.confidence) || 0;
  if (reading.prediction === 'Failure') {
    return Math.max(0, Math.min(100, Math.round((1 - confidence) * 100)));
  }
  return Math.max(0, Math.min(100, Math.round(confidence * 100)));
}

export function healthStatus(reading) {
  if (!reading) return 'unknown';
  if (reading.prediction === 'Failure') return 'critical';
  return healthScore(reading) < 70 ? 'warning' : 'healthy';
}

export function estimateRul(reading) {
  if (!reading) return null;
  const hours = Number(reading.operational_hours) || 0;
  const remaining = Math.max(0, DESIGN_LIFE_HOURS - hours);
  return Math.round(remaining * (healthScore(reading) / 100));
}

export function recommend(reading) {
  if (!reading) return { recommendation: 'No live data yet', severity: 'unknown', priority: 5 };

  const confidence = Number(reading.confidence) || 0;
  const processTemp = Number(reading.process_temperature) || 0;
  const torque = Number(reading.torque) || 0;
  const vibration = Number(reading.vibration_levels) || 0;
  const rotSpeed = Number(reading.rotational_speed) || 0;
  const hours = Number(reading.operational_hours) || 0;

  if (reading.prediction === 'Failure') {
    if (confidence >= 0.85) {
      return { recommendation: 'Immediate Shutdown Recommended', severity: 'critical', priority: 1 };
    }
    let rec = 'Preventive Maintenance Recommended';
    if (vibration >= VIBRATION_HIGH) rec = 'Inspect Bearings';
    else if (torque >= TORQUE_HIGH) rec = 'Replace Tool';
    else if (processTemp >= PROCESS_TEMP_HIGH) rec = 'Check Cooling System';
    return { recommendation: rec, severity: 'high', priority: 2 };
  }

  if (vibration >= VIBRATION_HIGH) return { recommendation: 'Inspect Bearings', severity: 'medium', priority: 3 };
  if (processTemp >= PROCESS_TEMP_HIGH) return { recommendation: 'Check Cooling System', severity: 'medium', priority: 3 };
  if (torque >= TORQUE_HIGH || rotSpeed >= ROT_SPEED_HIGH)
    return { recommendation: 'Preventive Maintenance Recommended', severity: 'low', priority: 4 };
  if (hours >= LUBE_INTERVAL_HOURS) return { recommendation: 'Lubricate Components', severity: 'low', priority: 4 };

  return { recommendation: 'Continue Normal Operation', severity: 'info', priority: 5 };
}

export function healthBucketCounts(machines) {
  const counts = { healthy: 0, warning: 0, critical: 0 };
  machines.forEach((m) => {
    counts[healthStatus(m)] = (counts[healthStatus(m)] || 0) + 1;
  });
  return counts;
}
