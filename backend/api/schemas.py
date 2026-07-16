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
