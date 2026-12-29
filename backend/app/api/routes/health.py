from fastapi import APIRouter, Depends

from app.api.dependencies import get_app_settings
from app.core.config import Settings
from app.schemas.health import HealthResponse
from app.services.health import build_health_response

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse, summary="API health check")
def get_health(settings: Settings = Depends(get_app_settings)) -> HealthResponse:
    """Return lightweight service liveness and configuration metadata."""
    return build_health_response(settings)
