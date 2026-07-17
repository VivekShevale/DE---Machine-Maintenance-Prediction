from typing import Optional

from pydantic import BaseModel, Field


class PredictionRequest(BaseModel):
    """Input schema for the /predict endpoint."""

    product_id: str = Field(
        ..., alias="Product ID", description="Product ID (e.g. L47471)"
    )
    type: str = Field(
        ..., description="Product quality type", pattern="^[LMH]$"
    )
    air_temperature: float = Field(
        ..., alias="Air temperature K", description="Air temperature in Kelvin"
    )
    process_temperature: float = Field(
        ...,
        alias="Process temperature K",
        description="Process temperature in Kelvin",
    )
    rotational_speed: float = Field(
        ..., alias="Rotational speed rpm", description="Rotational speed in RPM"
    )
    torque: float = Field(..., alias="Torque Nm", description="Torque in Nm")
    vibration_levels: float = Field(
        ..., alias="Vibration Levels", description="Vibration sensor reading"
    )
    operational_hours: float = Field(
        ..., alias="Operational Hours", description="Operational hours"
    )

    model_config = {"populate_by_name": True}


class PredictionResponse(BaseModel):
    """Output schema for the /predict endpoint."""

    prediction: str = Field(
        ..., description="Prediction label: 'Failure' or 'No Failure'"
    )
    confidence: float = Field(
        ..., description="Model confidence score (probability)"
    )


class MachineReading(BaseModel):
    """A single stored sensor reading + prediction, as returned to the frontend."""

    product_id: str
    type: str
    air_temperature: float
    process_temperature: float
    rotational_speed: float
    torque: float
    vibration_levels: float
    operational_hours: float
    prediction: str
    confidence: float
    timestamp: str


# ---------------------------------------------------------------------------
# Machine registry (management CRUD) request bodies
# ---------------------------------------------------------------------------
class MachineCreate(BaseModel):
    id: str = Field(..., description="Machine / Product ID, e.g. M5")
    name: Optional[str] = None
    machine_type: Optional[str] = ""
    quality_type: str = Field("L", pattern="^[LMHlmh]$")
    manufacturer: Optional[str] = ""
    model_number: Optional[str] = ""
    installation_date: Optional[str] = ""
    plant: Optional[str] = ""
    department: Optional[str] = ""
    status: Optional[str] = "operational"
    description: Optional[str] = ""
    operational_hours: Optional[float] = 0
    connected: Optional[bool] = True
    monitoring: Optional[bool] = True


class MachineUpdate(BaseModel):
    name: Optional[str] = None
    machine_type: Optional[str] = None
    quality_type: Optional[str] = Field(None, pattern="^[LMHlmh]$")
    manufacturer: Optional[str] = None
    model_number: Optional[str] = None
    installation_date: Optional[str] = None
    plant: Optional[str] = None
    department: Optional[str] = None
    status: Optional[str] = None
    description: Optional[str] = None
    operational_hours: Optional[float] = None


class ConnectivityUpdate(BaseModel):
    connected: Optional[bool] = None
    monitoring: Optional[bool] = None


class MaintenanceCreate(BaseModel):
    machine_id: str = ""
    machine_name: Optional[str] = ""
    type: str = "Preventive"
    component: Optional[str] = ""
    description: Optional[str] = ""
    technician: Optional[str] = ""
    status: str = "scheduled"
    date: Optional[str] = None
    duration_hours: Optional[float] = 0
    cost: Optional[float] = 0
    notes: Optional[str] = ""


class MaintenanceUpdate(BaseModel):
    type: Optional[str] = None
    component: Optional[str] = None
    description: Optional[str] = None
    technician: Optional[str] = None
    status: Optional[str] = None
    date: Optional[str] = None
    duration_hours: Optional[float] = None
    cost: Optional[float] = None
    notes: Optional[str] = None


class SettingsUpdate(BaseModel):
    general: Optional[dict] = None
    notifications: Optional[dict] = None
    thresholds: Optional[dict] = None
