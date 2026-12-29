from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    """Health check payload returned by GET /api/health."""

    status: Literal["ok"] = Field(description="Service health status")
    service: str = Field(description="Service name")
    version: str = Field(description="Application semantic version")
    environment: str = Field(description="Runtime environment")
    timestamp: datetime = Field(description="UTC timestamp of the health check")
