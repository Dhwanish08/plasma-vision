from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router
from app.core.config import Settings, get_settings
from app.services.simulation import PlasmaSimulationService
from app.services.telemetry import TelemetryStreamManager


def create_app(settings: Settings | None = None) -> FastAPI:
    active_settings = settings or get_settings()

    telemetry_manager = TelemetryStreamManager(
        client_queue_size=active_settings.ws_client_queue_size
    )
    simulation_service = PlasmaSimulationService(
        frequency_hz=active_settings.simulation_frequency_hz,
        history_size=active_settings.simulation_history_size,
        seed=active_settings.simulation_seed,
        on_frame=telemetry_manager.broadcast_frame,
    )

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        if active_settings.simulation_autostart:
            await simulation_service.start()
        try:
            yield
        finally:
            await simulation_service.shutdown()
            await telemetry_manager.shutdown()

    docs_path = f"{active_settings.api_prefix}/docs"
    openapi_path = f"{active_settings.api_prefix}/openapi.json"
    application = FastAPI(
        title=active_settings.app_name,
        version=active_settings.app_version,
        docs_url=docs_path,
        openapi_url=openapi_path,
        lifespan=lifespan,
    )

    application.state.settings = active_settings
    application.state.telemetry_manager = telemetry_manager
    application.state.simulation_service = simulation_service

    application.add_middleware(
        CORSMiddleware,
        allow_origins=active_settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    application.include_router(api_router, prefix=active_settings.api_prefix)
    return application


app = create_app()
