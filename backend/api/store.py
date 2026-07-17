"""
Lightweight persistent store for everything the prediction pipeline itself
doesn't own: the machine *registry* (metadata + connectivity), maintenance
records, alerts and user settings.

Design notes
------------
* Machines / maintenance / settings are persisted to JSON files under
  backend/data_store/ so they survive an API restart (the "database" of this
  prototype). Live sensor readings + generated alerts stay in memory — they are
  reproduced the moment the simulator streams again.
* Everything is guarded by a single re-entrant lock. This is a single-process,
  single-worker store, which is the right scope for a prototype. Swapping this
  module for a real DB later requires no changes to the API surface.
* The registry is intentionally decoupled from the model: `quality_type`
  (L/M/H) is what the trained model consumes, while the descriptive fields
  (manufacturer, plant, …) are pure metadata for the management UI. This keeps
  the door open for real IoT devices to register themselves later.
"""

from __future__ import annotations

import json
import uuid
from collections import deque
from datetime import datetime, timezone
from pathlib import Path
from threading import RLock

_BACKEND_DIR = Path(__file__).resolve().parent.parent
_DATA_DIR = _BACKEND_DIR / "data_store"
_DATA_DIR.mkdir(parents=True, exist_ok=True)

_MACHINES_FILE = _DATA_DIR / "machines.json"
_MAINTENANCE_FILE = _DATA_DIR / "maintenance.json"
_SETTINGS_FILE = _DATA_DIR / "settings.json"

_ALERTS_MAXLEN = 500

_lock = RLock()

# In-memory tables (machines/maintenance/settings are mirrored to disk).
_machines: dict[str, dict] = {}
_maintenance: list[dict] = []
_alerts: dict[str, dict] = {}
_alert_order: deque = deque(maxlen=_ALERTS_MAXLEN)  # alert ids, newest first
_settings: dict = {}


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


# ---------------------------------------------------------------------------
# Defaults / seed data
# ---------------------------------------------------------------------------
# Seeded to match the simulator's original M1–M4 machines so the app is useful
# out of the box and the existing prediction flow keeps working unchanged.
_SEED_MACHINES = [
    {
        "id": "M1", "name": "CNC Milling Machine 1", "machine_type": "CNC Mill",
        "quality_type": "L", "manufacturer": "Haas", "model_number": "VF-2",
        "installation_date": "2022-03-15", "plant": "Plant A",
        "department": "Machining", "status": "operational",
        "description": "3-axis vertical machining center.",
        "operational_hours": 1200,
    },
    {
        "id": "M2", "name": "CNC Lathe 2", "machine_type": "CNC Lathe",
        "quality_type": "L", "manufacturer": "Mazak", "model_number": "QT-200",
        "installation_date": "2021-11-02", "plant": "Plant A",
        "department": "Turning", "status": "operational",
        "description": "High-precision turning center.",
        "operational_hours": 1500,
    },
    {
        "id": "M3", "name": "Hydraulic Press 3", "machine_type": "Press",
        "quality_type": "M", "manufacturer": "Schuler", "model_number": "PH-400",
        "installation_date": "2020-06-20", "plant": "Plant B",
        "department": "Forming", "status": "operational",
        "description": "400-ton hydraulic forming press.",
        "operational_hours": 2000,
    },
    {
        "id": "M4", "name": "Industrial Robot Arm 4", "machine_type": "Robot",
        "quality_type": "H", "manufacturer": "KUKA", "model_number": "KR-16",
        "installation_date": "2019-09-10", "plant": "Plant B",
        "department": "Assembly", "status": "operational",
        "description": "6-axis assembly robot.",
        "operational_hours": 2500,
    },
]

DEFAULT_SETTINGS = {
    "general": {
        "system_name": "Predictive Maintenance System",
        "timezone": "UTC",
        "data_retention_days": 90,
        "update_frequency": "Real-time (3 seconds)",
        "auto_updates": True,
        "auto_backup": True,
    },
    "notifications": {
        "email_alerts": True,
        "push_notifications": True,
        "critical_alerts": True,
        "weekly_reports": False,
        "predictive_alerts": True,
        "email_address": "alerts@yourfactory.com",
        "sms_number": "",
    },
    "thresholds": {
        "air_temperature": 313,
        "process_temperature": 315,
        "rotational_speed": 1800,
        "torque": 55,
        "vibration": 0.045,
    },
}


# ---------------------------------------------------------------------------
# Persistence helpers
# ---------------------------------------------------------------------------
def _read_json(path: Path, default):
    try:
        with path.open("r", encoding="utf-8") as fh:
            return json.load(fh)
    except (FileNotFoundError, json.JSONDecodeError):
        return default


def _write_json(path: Path, data) -> None:
    tmp = path.with_suffix(path.suffix + ".tmp")
    with tmp.open("w", encoding="utf-8") as fh:
        json.dump(data, fh, indent=2, default=str)
    tmp.replace(path)


def _persist_machines() -> None:
    _write_json(_MACHINES_FILE, list(_machines.values()))


def _persist_maintenance() -> None:
    _write_json(_MAINTENANCE_FILE, _maintenance)


def _persist_settings() -> None:
    _write_json(_SETTINGS_FILE, _settings)


def _new_machine(data: dict) -> dict:
    return {
        "id": data["id"],
        "name": data.get("name") or data["id"],
        "machine_type": data.get("machine_type", ""),
        "quality_type": (data.get("quality_type") or "L").upper(),
        "manufacturer": data.get("manufacturer", ""),
        "model_number": data.get("model_number", ""),
        "installation_date": data.get("installation_date", ""),
        "plant": data.get("plant", ""),
        "department": data.get("department", ""),
        "status": data.get("status", "operational"),
        "description": data.get("description", ""),
        "operational_hours": float(data.get("operational_hours", 0) or 0),
        "connected": bool(data.get("connected", True)),
        "monitoring": bool(data.get("monitoring", True)),
        "created_at": _now(),
        "updated_at": _now(),
    }


def init() -> None:
    """Load persisted data, seeding sensible defaults on first run."""
    global _settings
    with _lock:
        machines = _read_json(_MACHINES_FILE, None)
        if not machines:
            for seed in _SEED_MACHINES:
                m = _new_machine(seed)
                _machines[m["id"]] = m
            _persist_machines()
        else:
            for m in machines:
                _machines[m["id"]] = m

        maintenance = _read_json(_MAINTENANCE_FILE, None)
        if maintenance:
            _maintenance.extend(maintenance)

        settings = _read_json(_SETTINGS_FILE, None)
        _settings = settings if settings else json.loads(json.dumps(DEFAULT_SETTINGS))
        if not settings:
            _persist_settings()


# ---------------------------------------------------------------------------
# Machine registry
# ---------------------------------------------------------------------------
def list_machines() -> list[dict]:
    with _lock:
        return [dict(m) for m in _machines.values()]


def get_machine(machine_id: str) -> dict | None:
    with _lock:
        m = _machines.get(machine_id)
        return dict(m) if m else None


def machine_exists(machine_id: str) -> bool:
    with _lock:
        return machine_id in _machines


def add_machine(data: dict) -> dict:
    with _lock:
        m = _new_machine(data)
        _machines[m["id"]] = m
        _persist_machines()
        return dict(m)


def update_machine(machine_id: str, data: dict) -> dict | None:
    with _lock:
        m = _machines.get(machine_id)
        if not m:
            return None
        editable = {
            "name", "machine_type", "quality_type", "manufacturer",
            "model_number", "installation_date", "plant", "department",
            "status", "description", "operational_hours", "connected",
            "monitoring",
        }
        for key, value in data.items():
            if key in editable and value is not None:
                if key == "quality_type":
                    value = str(value).upper()
                m[key] = value
        m["updated_at"] = _now()
        _persist_machines()
        return dict(m)


def delete_machine(machine_id: str) -> bool:
    with _lock:
        if machine_id in _machines:
            del _machines[machine_id]
            _persist_machines()
            return True
        return False


def set_connectivity(machine_id: str, *, connected=None, monitoring=None) -> dict | None:
    with _lock:
        m = _machines.get(machine_id)
        if not m:
            return None
        if connected is not None:
            m["connected"] = bool(connected)
            if not connected:
                m["monitoring"] = False
        if monitoring is not None:
            # Can't monitor a disconnected machine.
            m["monitoring"] = bool(monitoring) and m["connected"]
        m["updated_at"] = _now()
        _persist_machines()
        return dict(m)


def simulator_targets() -> list[dict]:
    """Machines the simulator should currently stream for."""
    with _lock:
        return [
            {
                "id": m["id"],
                "type": m["quality_type"],
                "operational_hours": m.get("operational_hours", 0),
            }
            for m in _machines.values()
            if m.get("connected") and m.get("monitoring")
        ]


def note_reading(machine_id: str, operational_hours: float) -> None:
    """Update last-seen + running hours from an incoming /predict reading."""
    with _lock:
        m = _machines.get(machine_id)
        if m:
            m["operational_hours"] = operational_hours
            m["last_seen"] = _now()


# ---------------------------------------------------------------------------
# Alerts
# ---------------------------------------------------------------------------
def add_alert(reading: dict, severity: str, message: str) -> dict:
    with _lock:
        alert_id = uuid.uuid4().hex
        alert = {
            "id": alert_id,
            "machine_id": reading.get("product_id"),
            "severity": severity,
            "message": message,
            "prediction": reading.get("prediction"),
            "confidence": reading.get("confidence"),
            "status": "active",
            "acknowledged": False,
            "timestamp": reading.get("timestamp", _now()),
            "reading": reading,
        }
        _alerts[alert_id] = alert
        _alert_order.appendleft(alert_id)
        return dict(alert)


def has_active_alert(machine_id: str) -> bool:
    """True if the machine already has an unacknowledged alert (dedupe)."""
    with _lock:
        for aid in _alert_order:
            a = _alerts.get(aid)
            if a and a["machine_id"] == machine_id and not a["acknowledged"]:
                return True
        return False


def list_alerts(limit: int = 200) -> list[dict]:
    with _lock:
        out = []
        for aid in _alert_order:
            a = _alerts.get(aid)
            if a:
                out.append(dict(a))
            if len(out) >= limit:
                break
        return out


def acknowledge_alert(alert_id: str) -> dict | None:
    with _lock:
        a = _alerts.get(alert_id)
        if not a:
            return None
        a["acknowledged"] = True
        a["status"] = "acknowledged"
        a["acknowledged_at"] = _now()
        return dict(a)


# ---------------------------------------------------------------------------
# Maintenance
# ---------------------------------------------------------------------------
def list_maintenance() -> list[dict]:
    with _lock:
        return [dict(r) for r in _maintenance]


def add_maintenance(data: dict) -> dict:
    with _lock:
        record = {
            "id": uuid.uuid4().hex,
            "machine_id": data.get("machine_id", ""),
            "machine_name": data.get("machine_name", ""),
            "type": data.get("type", "Preventive"),
            "component": data.get("component", ""),
            "description": data.get("description", ""),
            "technician": data.get("technician", ""),
            "status": data.get("status", "scheduled"),
            "date": data.get("date", _now()[:10]),
            "duration_hours": float(data.get("duration_hours", 0) or 0),
            "cost": float(data.get("cost", 0) or 0),
            "notes": data.get("notes", ""),
            "created_at": _now(),
        }
        _maintenance.insert(0, record)
        _persist_maintenance()
        return dict(record)


def update_maintenance(record_id: str, data: dict) -> dict | None:
    with _lock:
        for record in _maintenance:
            if record["id"] == record_id:
                for key in (
                    "type", "component", "description", "technician",
                    "status", "date", "duration_hours", "cost", "notes",
                ):
                    if key in data and data[key] is not None:
                        record[key] = data[key]
                _persist_maintenance()
                return dict(record)
        return None


def delete_maintenance(record_id: str) -> bool:
    with _lock:
        for i, record in enumerate(_maintenance):
            if record["id"] == record_id:
                _maintenance.pop(i)
                _persist_maintenance()
                return True
        return False


# ---------------------------------------------------------------------------
# Settings
# ---------------------------------------------------------------------------
def get_settings() -> dict:
    with _lock:
        return json.loads(json.dumps(_settings))


def update_settings(data: dict) -> dict:
    global _settings
    with _lock:
        for section, values in data.items():
            if isinstance(values, dict):
                _settings.setdefault(section, {}).update(values)
            else:
                _settings[section] = values
        _persist_settings()
        return json.loads(json.dumps(_settings))
