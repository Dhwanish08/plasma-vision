# PlasmaVision

Scientific instrumentation dashboard and interactive 3D visualization for a **simulated** plasma research chamber.

This repository is a monorepo with independently runnable and deployable **frontend** (React + TypeScript + Vite + Three.js/R3F) and **backend** (Python + FastAPI) services.

## Live Demo

- **Frontend (Vercel):** https://plasma-vision.vercel.app/
- **Backend API Docs (Render):** https://plasma-vision.onrender.com/api/docs
- **Health Check:** https://plasma-vision.onrender.com/api/health

> *Note:* The backend runs on Render's free tier and may spin down after inactivity; the first request after sleep can take ~30–60 seconds to wake up.

## Disclaimer & Scientific Honesty

> **Synthetic Simulator Only:** The backend telemetry engine generates **illustrative synthetic signals** (smooth bounded sinusoids with controlled seeded Gaussian noise) for software development, UI prototyping, and visualization.
>
> - It is **not** a physically validated plasma or MHD simulation.
> - It does **not** connect to real scientific equipment or reactor hardware.
> - Operating bounds, thresholds, and 3D shader/field-line effects are purely illustrative.

## Features

- **Overview (`01`):** Six-channel telemetry command center with lifecycle controls (`Start` / `Pause` / `Reset`), live plots, and active threshold alerts.
- **3D Chamber (`02`):** Lazy-loaded interactive Three.js / React Three Fiber / Drei toroidal chamber viewport with custom GLSL plasma ring, helical magnetic field lines, particle drift, camera presets (`ISO`, `TOP`, `SIDE`, `CORE`), orbit/zoom controls, compact telemetry overlay, and honest offline/stale states.
- **Telemetry (`03`):** Per-channel diagnostic charts and raw frame inspector.
- **Events (`04`):** Active threshold alerts and session event log.
- **Resilient Streaming:** Bounded-queue WebSocket fan-out on the backend with exponential-backoff reconnection and stale-stream detection on the frontend.

## Technology Stack

- **Frontend:** React 19, TypeScript (strict), Vite 6, Tailwind CSS 4, Three.js, React Three Fiber 9, Drei 10, Recharts, Lucide icons.
- **Backend:** Python 3.12+, FastAPI, Uvicorn, Pydantic v2 / `pydantic-settings`, Ruff, pytest.

## Architecture & Data Flow

```text
plasma-vision/
├── frontend/
│   ├── src/
│   │   ├── components/           # App shell, control bar, charts, alerts, badges
│   │   ├── features/
│   │   │   ├── overview/         # Command center view
│   │   │   ├── chamber/          # Lazy-loaded 3D viewport, scene/, and overlay
│   │   │   ├── telemetry/        # Per-channel diagnostic charts
│   │   │   └── events/           # Threshold alerts & session event log
│   │   ├── hooks/                # useBackendHealth, useTelemetry
│   │   ├── lib/                  # REST client (env-driven API/WSS), WS client, channels
│   │   ├── types/                # Shared TypeScript API & navigation contracts
│   │   └── App.tsx
│   ├── .env.example
│   ├── package.json
│   └── vite.config.ts
│
└── backend/
    ├── app/
    │   ├── api/
    │   │   ├── dependencies.py   # App-state DI helpers (no global mutable singletons)
    │   │   └── routes/           # health.py, telemetry.py (REST + WS)
    │   ├── core/                 # config.py (validated Settings), simulation_config.py
    │   ├── schemas/              # Typed Pydantic response & WS envelope schemas
    │   ├── services/             # health.py, simulation.py, telemetry.py
    │   └── main.py               # FastAPI app factory & lifespan management
    ├── tests/                    # health, config/lifespan, simulation, telemetry API
    ├── .env.example
    ├── pyproject.toml
    └── requirements.txt
```

**Data flow:**
1. `PlasmaSimulationService` runs an async loop inside FastAPI's `lifespan`, storing frames in a bounded `deque`.
2. `TelemetryStreamManager` fans out frames to bounded per-client `asyncio.Queue`s over `WS /api/ws/telemetry` (dropping oldest frames on slow clients to prevent backpressure stalls).
3. `useTelemetry` fetches an initial REST snapshot (`status` + `history`) and subscribes to the WebSocket stream.
4. `ChamberView` is code-split via `React.lazy` + `Suspense` so Three.js, React Three Fiber, and Drei are only downloaded when opening the **Chamber** tab. Its `useFrame` animation loops read telemetry from a `MutableRefObject` to avoid per-frame React re-renders.

## Synthetic Channels

| Channel ID | Unit | Bounds | Illustrative Thresholds |
| --- | --- | --- | --- |
| `plasma_temperature` | `MK` | `40.0 – 180.0` | warn ≥ `142.0`, crit ≥ `162.0` |
| `chamber_pressure` | `Pa` | `0.1 – 8.0` | warn ≥ `4.8`, crit ≥ `6.4` |
| `magnetic_field` | `T` | `3.0 – 12.0` | warn ≤ `5.2` / ≥ `10.2`, crit ≤ `4.0` / ≥ `11.2` |
| `plasma_density` | `10^19/m³` | `1.0 – 16.0` | warn ≥ `12.2`, crit ≥ `14.2` |
| `energy_input` | `MW` | `5.0 – 65.0` | warn ≥ `48.0`, crit ≥ `56.0` |
| `stability_indicator` | `%` | `0.0 – 100.0` | warn ≤ `70.0`, crit ≤ `45.0` |

## API & WebSocket Endpoints

All paths below are prefixed with `API_PREFIX` (default `/api`).

- `GET /api/health` — lightweight liveness probe (`status`, `service`, `version`, `environment`, `timestamp`)
- `GET /api/telemetry/status` — simulator lifecycle, sequence, frequency, history fill, seed, alert count, active WS connections
- `GET /api/telemetry/history?limit=N` — buffered `TelemetryFrame` history (optional positive `limit`)
- `POST /api/telemetry/start` — starts the simulation loop (`changed: false` if already running)
- `POST /api/telemetry/pause` — pauses while preserving sequence and history
- `POST /api/telemetry/reset` — stops loop, clears history, resets sequence, clock, and RNG seed
- `WS /api/ws/telemetry` — sends initial `connection_status` envelope followed by `frame` envelopes while running
- `GET /api/docs` — interactive OpenAPI documentation

## Local Setup

### Prerequisites

- **Node.js** 20+ and `npm`
- **Python** 3.12+

### Backend

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements-dev.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` (HTTP and WebSocket) to `http://127.0.0.1:8000` during local development.

## Environment Variables

### Frontend (`frontend/.env.example`)

> Never put secrets in `VITE_*` variables — Vite embeds them into the public browser bundle.

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | Base URL for REST requests. Use `/api` with Vite dev proxy or reverse proxy, or a full URL like `https://api.example.com/api` when hosted on a separate origin. |
| `VITE_WS_URL` | *(derived)* | Optional explicit WebSocket URL override. When unset, `https://` automatically maps to `wss://`, `http://` maps to `ws://`, and relative paths inherit the page protocol (`wss:` on HTTPS). |

### Backend (`backend/.env.example`)

| Variable | Default | Description |
| --- | --- | --- |
| `APP_NAME` | `PlasmaVision API` | Service name reported by `/api/health` and OpenAPI. |
| `APP_VERSION` | `0.1.0` | Service version reported by `/api/health` and OpenAPI. |
| `ENVIRONMENT` | `development` | Set to `production` in deployed environments. |
| `API_PREFIX` | `/api` | Prefix for all REST/WS/docs routes (must start with `/`). |
| `CORS_ORIGINS` | `["http://localhost:5173","http://127.0.0.1:5173"]` | Allowed origins as a JSON array or comma-separated list. Trailing slashes are stripped; wildcard `*` is rejected in `production`. |
| `TELEMETRY_WS_PATH` | `/ws/telemetry` | WebSocket path relative to `API_PREFIX` (must start with `/`). |
| `SIMULATION_FREQUENCY_HZ` | `2.0` | Synthetic frame rate (`0 < hz <= 60`). |
| `SIMULATION_HISTORY_SIZE` | `300` | Bounded in-memory ring buffer size (`1..10000`). |
| `SIMULATION_SEED` | `42` | Seed for reproducible synthetic noise. |
| `SIMULATION_AUTOSTART` | `false` | Set `true` to begin streaming automatically on server boot. |
| `WS_CLIENT_QUEUE_SIZE` | `32` | Bounded queue per WebSocket client (`1..1000`). |

## Deployment Instructions

### Backend (FastAPI / Uvicorn)

Run a single worker process because simulation state and history are held in-memory per process:

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips="*"
```

Recommended production env vars:
- `ENVIRONMENT=production`
- `CORS_ORIGINS=https://your-frontend.example.com`
- `SIMULATION_AUTOSTART=true` (optional, for instant demo activity)
- Health check path: `GET /api/health`

### Frontend (Static Build)

```bash
cd frontend
npm ci
VITE_API_BASE_URL=https://your-backend.example.com/api npm run build
```

Deploy `frontend/dist/` to any static host (Vercel, Netlify, Cloudflare Pages, S3 + CloudFront, Nginx). Ensure HTTPS is enabled so the derived WebSocket URL uses `wss://`.

## Verification Commands

```bash
# Frontend
cd frontend
npm run typecheck
npm run lint
npm run build

# Backend
cd backend
ruff check .
pytest -v
```

## Known Limitations

- **Synthetic data only:** Not a physical plasma/MHD simulation and not connected to real hardware.
- **In-memory single-process state:** History is lost on restart and is not shared across multiple backend workers/replicas.
- **No auth/rate limiting:** Control endpoints (`start`/`pause`/`reset`) are intentionally unauthenticated for demonstration use; restrict access if exposing beyond a controlled demo.
- **Large 3D chunk on Chamber navigation:** While lazy-loading keeps the initial Overview bundle free of Three.js/R3F/Drei, the `ChamberView` chunk itself is `~915 kB` raw (`~248 kB` gzipped) when the user opens the 3D tab.
