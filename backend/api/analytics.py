"""
Derived analytics shared by the API: health score, maintenance
recommendation, severity and a (heuristic) remaining-useful-life estimate.

These are computed from the *real* model prediction + the live sensor values
recorded by /predict, so every number the UI shows can be traced back to an
actual reading rather than being fabricated in the browser.
"""

from __future__ import annotations

# Rough sensor "attention" thresholds. These are deliberately conservative and
# only used to pick a human-readable recommendation / severity — the failure
# decision itself always comes from the trained model, never from these.
_PROCESS_TEMP_HIGH = 313.0  # K
_TORQUE_HIGH = 55.0  # Nm
_VIBRATION_HIGH = 0.045  # normalised sensor units
_ROT_SPEED_HIGH = 1750.0  # rpm
_LUBE_INTERVAL_HOURS = 2200.0  # hrs of runtime before lubrication is advised

# Assumed design life used for the RUL heuristic (see estimate_rul). Documented
# as an assumption in the CHANGELOG — there is no ground-truth RUL in the data.
_DESIGN_LIFE_HOURS = 5000.0


def health_score(reading: dict) -> int:
    """0-100 health score derived from the model output.

    A confident "No Failure" is healthy; a confident "Failure" is unhealthy.
    Mirrors the logic the sidebar already used, centralised here so every page
    agrees on the number.
    """
    confidence = float(reading.get("confidence", 0.0))
    if reading.get("prediction") == "Failure":
        return max(0, min(100, round((1.0 - confidence) * 100)))
    return max(0, min(100, round(confidence * 100)))


def health_status(reading: dict) -> str:
    """Coarse health bucket: healthy / warning / critical."""
    if reading.get("prediction") == "Failure":
        return "critical"
    score = health_score(reading)
    if score < 70:
        return "warning"
    return "healthy"


def estimate_rul(reading: dict) -> int:
    """Heuristic remaining-useful-life estimate, in operating hours.

    ASSUMPTION: the dataset has no true RUL label, so this is a transparent
    heuristic — design life minus hours run, scaled by current health — purely
    to give the UI a meaningful, live-reacting number. Not a trained estimate.
    """
    hours = float(reading.get("operational_hours", 0.0))
    remaining = max(0.0, _DESIGN_LIFE_HOURS - hours)
    scaled = remaining * (health_score(reading) / 100.0)
    return int(round(scaled))


def recommend(reading: dict) -> dict:
    """Return {recommendation, severity, priority} for a single reading.

    severity: info | low | medium | high | critical
    priority: 1 (highest) .. 5 (lowest) — handy for sorting.
    """
    prediction = reading.get("prediction")
    confidence = float(reading.get("confidence", 0.0))
    process_temp = float(reading.get("process_temperature", 0.0))
    torque = float(reading.get("torque", 0.0))
    vibration = float(reading.get("vibration_levels", 0.0))
    rot_speed = float(reading.get("rotational_speed", 0.0))
    hours = float(reading.get("operational_hours", 0.0))

    if prediction == "Failure":
        if confidence >= 0.85:
            return {
                "recommendation": "Immediate Shutdown Recommended",
                "severity": "critical",
                "priority": 1,
            }
        # High-confidence-ish failure: point at the most anomalous sensor.
        if vibration >= _VIBRATION_HIGH:
            rec = "Inspect Bearings"
        elif torque >= _TORQUE_HIGH:
            rec = "Replace Tool"
        elif process_temp >= _PROCESS_TEMP_HIGH:
            rec = "Check Cooling System"
        else:
            rec = "Preventive Maintenance Recommended"
        return {"recommendation": rec, "severity": "high", "priority": 2}

    # No failure predicted, but surface early-warning advice from sensors.
    if vibration >= _VIBRATION_HIGH:
        return {"recommendation": "Inspect Bearings", "severity": "medium", "priority": 3}
    if process_temp >= _PROCESS_TEMP_HIGH:
        return {"recommendation": "Check Cooling System", "severity": "medium", "priority": 3}
    if torque >= _TORQUE_HIGH or rot_speed >= _ROT_SPEED_HIGH:
        return {"recommendation": "Preventive Maintenance Recommended", "severity": "low", "priority": 4}
    if hours >= _LUBE_INTERVAL_HOURS:
        return {"recommendation": "Lubricate Components", "severity": "low", "priority": 4}

    return {"recommendation": "Continue Normal Operation", "severity": "info", "priority": 5}


def alert_severity(reading: dict) -> str:
    """Severity for an alert raised from a reading."""
    if reading.get("prediction") == "Failure":
        return "critical" if float(reading.get("confidence", 0)) >= 0.85 else "high"
    return recommend(reading)["severity"]


def enrich(reading: dict) -> dict:
    """Attach derived fields to a copy of a stored reading for the frontend."""
    rec = recommend(reading)
    enriched = dict(reading)
    enriched["health_score"] = health_score(reading)
    enriched["health_status"] = health_status(reading)
    enriched["remaining_useful_life"] = estimate_rul(reading)
    enriched["recommendation"] = rec["recommendation"]
    enriched["severity"] = rec["severity"]
    return enriched
