from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_endpoint() -> None:
    response = client.get("/api/health")
    assert response.status_code == 200

    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["service"] == "PlasmaVision API"
    assert payload["version"] == "0.1.0"
    assert "timestamp" in payload


def test_telemetry_status_endpoint() -> None:
    response = client.get("/api/telemetry/status")
    assert response.status_code == 200

    payload = response.json()
    assert payload["status"] == "idle"
    assert payload["active_connections"] == 0
