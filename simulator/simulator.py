"""
Live Data Simulator.

Stands in for real IoT sensors: continuously generates realistic machine
telemetry and POSTs it to the backend /predict endpoint, which runs the trained
model and caches the result for the frontend.

Which machines to stream for is driven by the backend registry
(GET /simulator/targets) — so machines added/removed/connected/monitored from
the UI take effect here automatically, and only "connected + monitoring"
machines emit data. If the backend is unreachable, we fall back to a built-in
default fleet so the simulator is still useful on its own.

Replacing this simulator with real IoT devices requires no backend change: a
device gateway would consult the same /simulator/targets contract and POST to
the same /predict endpoint.
"""

import logging
import random
import time

import requests

API_BASE = "http://127.0.0.1:8000"  # change when deploying
PREDICT_URL = f"{API_BASE}/predict"
TARGETS_URL = f"{API_BASE}/simulator/targets"

LOOP_INTERVAL_SEC = 3

# Fallback fleet used only when the backend registry can't be reached.
DEFAULT_TARGETS = [
    {"id": "M1", "type": "L", "operational_hours": 1200},
    {"id": "M2", "type": "L", "operational_hours": 1500},
    {"id": "M3", "type": "M", "operational_hours": 2000},
    {"id": "M4", "type": "H", "operational_hours": 2500},
]

# Realistic ranges
RANGES = {
    "Air temperature K": (295, 315),
    "Process temperature K": (305, 325),
    "Rotational speed rpm": (1200, 1800),
    "Torque Nm": (10, 60),
    "Vibration Levels": (0.01, 0.05),
}

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
)

# Per-machine persistent state (operational hours accumulate across the run).
_machine_state: dict[str, dict] = {}


def generate_value(min_val, max_val):
    """Gaussian value clamped to a realistic range."""
    mean = (min_val + max_val) / 2
    std = (max_val - min_val) / 6
    value = random.gauss(mean, std)
    return max(min(value, max_val), min_val)


def update_operational_hours(state):
    # Simulate ~3–4 seconds of runtime; 95% chance the machine is running.
    if random.random() < 0.95:
        state["hours"] += 0.001  # ~3.6 sec
    return int(state["hours"])


def generate_machine_data(state):
    torque = generate_value(*RANGES["Torque Nm"])

    data = {
        "Product ID": state["id"],
        "type": state["type"],
        "Air temperature K": round(generate_value(*RANGES["Air temperature K"]), 2),
        "Process temperature K": round(generate_value(*RANGES["Process temperature K"]), 2),
        "Rotational speed rpm": int(generate_value(*RANGES["Rotational speed rpm"])),
        "Torque Nm": round(torque, 2),
        # Correlated vibration (more realistic)
        "Vibration Levels": round((torque / 200) + random.uniform(0, 0.01), 4),
        "Operational Hours": update_operational_hours(state),
    }

    # Anomaly injection (simulate failure behaviour)
    if random.random() < 0.1:
        data["Torque Nm"] *= 1.5
        data["Vibration Levels"] *= 2
        data["Process temperature K"] += 5

    return data


def fetch_targets():
    """Ask the backend which machines to stream for; fall back to defaults."""
    try:
        resp = requests.get(TARGETS_URL, timeout=5)
        resp.raise_for_status()
        targets = resp.json()
        if not targets:
            logging.info("No connected/monitored machines in registry — idling.")
        return targets
    except Exception as exc:  # noqa: BLE001
        logging.warning("Could not fetch targets (%s); using default fleet.", exc)
        return DEFAULT_TARGETS


def sync_state(targets):
    """Create state for new targets, drop state for machines no longer targeted."""
    target_ids = {t["id"] for t in targets}

    for target in targets:
        state = _machine_state.get(target["id"])
        if state is None:
            _machine_state[target["id"]] = {
                "id": target["id"],
                "type": (target.get("type") or "L").upper(),
                "hours": float(target.get("operational_hours") or 0),
            }
        else:
            # Keep the quality type in sync if edited in the UI.
            state["type"] = (target.get("type") or state["type"]).upper()

    for stale_id in list(_machine_state.keys()):
        if stale_id not in target_ids:
            del _machine_state[stale_id]


def send_data(data):
    try:
        response = requests.post(PREDICT_URL, json=data, timeout=5)
        logging.info("%s → %s → %s", data["Product ID"], response.status_code, response.text)
    except Exception as exc:  # noqa: BLE001
        logging.error("Error sending data: %s", exc)


def run_simulator():
    logging.info("Simulator started — streaming to %s", PREDICT_URL)

    while True:
        targets = fetch_targets()
        sync_state(targets)

        for state in list(_machine_state.values()):
            data = generate_machine_data(state)
            send_data(data)

        time.sleep(LOOP_INTERVAL_SEC)


if __name__ == "__main__":
    run_simulator()
