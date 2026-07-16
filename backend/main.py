"""
Predictive Maintenance API  —  FastAPI entry-point.

Provides a single POST /predict endpoint that accepts machine sensor values,
applies the same preprocessing as training, and returns a failure prediction
with confidence.
"""

import logging
import os
import sys
import traceback
from collections import deque
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from threading import Lock

import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

# ---------------------------------------------------------------------------
# Ensure the backend directory is on sys.path so that maintenance_ml is
# importable when running with `uvicorn main:app` from backend/.
# ---------------------------------------------------------------------------
_BACKEND_DIR = Path(__file__).resolve().parent
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from api.preprocessing import InferencePreprocessor  # noqa: E402
from api.schemas import (  # noqa: E402
    MachineReading,
    PredictionRequest,
    PredictionResponse,
)
from maintenance_ml.utils.model_io import load_model  # noqa: E402

# ---------------------------------------------------------------------------
# Logging setup
# ---------------------------------------------------------------------------
_LOG_DIR = _BACKEND_DIR / "logs"
_LOG_DIR.mkdir(parents=True, exist_ok=True)

_LOG_FORMAT = "%(asctime)s | %(levelname)s | %(message)s"
_DATE_FORMAT = "%Y-%m-%d %H:%M:%S"

logger = logging.getLogger("predictive_maintenance_api")
logger.setLevel(logging.INFO)

# Console handler
_console_handler = logging.StreamHandler()
_console_handler.setFormatter(logging.Formatter(_LOG_FORMAT, datefmt=_DATE_FORMAT))
logger.addHandler(_console_handler)

# File handler (append mode)
_file_handler = logging.FileHandler(_LOG_DIR / "app.log", mode="a", encoding="utf-8")
_file_handler.setFormatter(logging.Formatter(_LOG_FORMAT, datefmt=_DATE_FORMAT))
logger.addHandler(_file_handler)

# ---------------------------------------------------------------------------
# Model & preprocessor  (loaded once at startup)
# ---------------------------------------------------------------------------
_MODEL_PATH = (
    _BACKEND_DIR / "models" / "fine_tuned_balanced_random_forest_failure_prediction.joblib"
)

_LABEL_MAP = {0: "No Failure", 1: "Failure"}

model = None
preprocessor = None

# ---------------------------------------------------------------------------
# In-memory live-data store
# ---------------------------------------------------------------------------
# This is what makes data "live" for the frontend: every time the simulator
# POSTs to /predict, we cache the reading + prediction here (in addition to
# returning it in the HTTP response). The frontend polls GET /machines,
# GET /machines/{id}/history and GET /alerts to read this store, instead of
# generating numbers with Math.random() in the browser.
#
# NOTE: this is a single-process in-memory store, which is appropriate for a
# prototype / single-worker deployment. If the API is ever run with multiple
# uvicorn workers or replicas, this must move to a shared store (e.g. Redis)
# since each worker would otherwise have its own disconnected copy.
_HISTORY_MAXLEN = 200
_ALERTS_MAXLEN = 200

_store_lock = Lock()
_latest_readings: dict[str, dict] = {}
_history: dict[str, deque] = {}
_alerts: deque = deque(maxlen=_ALERTS_MAXLEN)


def _record_reading(request: "PredictionRequest", label: str, confidence: float) -> dict:
    """Build the stored record for a single prediction and cache it."""
    record = {
        "product_id": request.product_id,
        "type": request.type,
        "air_temperature": request.air_temperature,
        "process_temperature": request.process_temperature,
        "rotational_speed": request.rotational_speed,
        "torque": request.torque,
        "vibration_levels": request.vibration_levels,
        "operational_hours": request.operational_hours,
        "prediction": label,
        "confidence": confidence,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }

    with _store_lock:
        _latest_readings[record["product_id"]] = record

        hist = _history.setdefault(
            record["product_id"], deque(maxlen=_HISTORY_MAXLEN)
        )
        hist.append(record)

        if label == "Failure":
            _alerts.appendleft(record)

    return record


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup / shutdown lifecycle hook."""
    global model, preprocessor

    logger.info("Loading trained model from %s …", _MODEL_PATH)
    model = load_model(str(_MODEL_PATH))

    preprocessor = InferencePreprocessor()

    logger.info("API started successfully")
    yield
    logger.info("API shutting down")


# ---------------------------------------------------------------------------
# FastAPI app
# ---------------------------------------------------------------------------
app = FastAPI(
    title="Predictive Maintenance API",
    description=(
        "Accepts machine sensor readings and returns a failure prediction "
        "using a fine-tuned Balanced Random Forest model."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

# ---------------------------------------------------------------------------
# CORS - the frontend (Vite dev server / deployed site) runs on a different
# origin than this API, so the browser needs explicit permission to call it.
# Origins can be overridden via the FRONTEND_ORIGINS env var (comma-separated)
# for production deployments; defaults cover local dev.
# ---------------------------------------------------------------------------
_default_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]
_env_origins = os.environ.get("FRONTEND_ORIGINS")
_allowed_origins = (
    [o.strip() for o in _env_origins.split(",") if o.strip()]
    if _env_origins
    else _default_origins
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------
@app.post("/predict", response_model=PredictionResponse)
async def predict(request: PredictionRequest):
    """Return a failure prediction for the supplied sensor data."""
    try:
        logger.info("Received prediction request: %s", request.model_dump())

        # 1. Convert request → DataFrame (column names must match training)
        row = {
            "Product ID": request.product_id,
            "Type": request.type,
            "Air temperature K": request.air_temperature,
            "Process temperature K": request.process_temperature,
            "Rotational speed rpm": request.rotational_speed,
            "Torque Nm": request.torque,
            "Vibration Levels": request.vibration_levels,
            "Operational Hours": request.operational_hours,
        }
        df = pd.DataFrame([row])

        # 2. Preprocess
        X = preprocessor.preprocess(df)

        # 3. Predict
        prediction_int = int(model.predict(X)[0])
        label = _LABEL_MAP.get(prediction_int, "Unknown")

        # Confidence: probability of the predicted class
        if hasattr(model, "predict_proba"):
            probas = model.predict_proba(X)[0]
            confidence = float(np.max(probas))
        else:
            confidence = 1.0

        logger.info("Prediction: %s | Confidence: %.2f", label, confidence)

        _record_reading(request, label, confidence)

        return PredictionResponse(prediction=label, confidence=round(confidence, 4))

    except Exception as exc:
        error_msg = f"{type(exc).__name__}: {exc}"
        logger.error("Error occurred: %s\n%s", error_msg, traceback.format_exc())
        raise HTTPException(status_code=500, detail=error_msg) from exc


# ---------------------------------------------------------------------------
# Live-data read endpoints (consumed by the frontend)
# ---------------------------------------------------------------------------
@app.get("/machines", response_model=list[MachineReading])
async def get_machines():
    """Latest cached reading + prediction for every machine seen so far."""
    with _store_lock:
        return list(_latest_readings.values())


@app.get("/machines/{machine_id}", response_model=MachineReading)
async def get_machine(machine_id: str):
    """Latest cached reading + prediction for a single machine."""
    with _store_lock:
        record = _latest_readings.get(machine_id)
    if record is None:
        raise HTTPException(
            status_code=404,
            detail=f"No data yet for machine '{machine_id}'. "
            "Has the simulator sent any readings for it?",
        )
    return record


@app.get("/machines/{machine_id}/history", response_model=list[MachineReading])
async def get_machine_history(machine_id: str, limit: int = 50):
    """Recent readings for a machine, oldest first (for charts/trends)."""
    with _store_lock:
        hist = list(_history.get(machine_id, []))
    if not hist:
        raise HTTPException(
            status_code=404,
            detail=f"No history yet for machine '{machine_id}'.",
        )
    return hist[-limit:]


@app.get("/alerts", response_model=list[MachineReading])
async def get_alerts(limit: int = 50):
    """Most recent 'Failure' predictions across all machines, newest first."""
    with _store_lock:
        return list(_alerts)[:limit]


@app.get("/health")
async def health():
    """Simple liveness/readiness check, also tells the frontend how many
    machines currently have live data cached."""
    with _store_lock:
        machine_count = len(_latest_readings)
    return {
        "status": "ok",
        "model_loaded": model is not None,
        "machines_with_data": machine_count,
    }
