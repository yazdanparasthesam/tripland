# Tripland system design

## 1. Scope and present state

Tripland is a Persian RTL travel-planning prototype. The running system consists of a React/Vite frontend, a Django API backend and a separate FastAPI/LangGraph AI service. The user can choose Iranian provincial capitals, enter a budget in tomans, use accounts and themes, and ask for a Neshan car route when keys and network access are configured. The sample itinerary and AI chat are deterministic; they are **not** personalized or sourced live. Only sample trips are saved in browser localStorage.

```text
Browser ── /api ──► Django API ── HTTP ──► FastAPI / LangGraph (demo nodes)
   │                    │
   │                    ├──► SQLite: legacy users + hashed session tokens
   │                    └──► Neshan routing API (server key, optional)
   └──► Neshan web Mapbox SDK + traffic (web key)
```

In development, Vite proxies `/api` to Django. For the single-port preview Django serves `frontend/dist`; rebuild after UI changes. External APIs and browser map tiles require network access. Neshan keys have not been validated in this environment.

## 2. Current contracts and workflows

- `POST /api/auth/signup`, `/login`, `/logout`, `GET /me`, `PATCH /settings`: account lifecycle; session cookie is HTTP-only and SameSite; server stores a hash of the random token. Account tables use the **existing legacy SQLite schema**, accessed via `backend/app/accounts.py`, not Django ORM/auth. Existing account data is retained when migrating the gateway to Django. Trips are not associated with accounts.
- `POST /api/chat`: Django validates input and forwards to the AI service. Its two LangGraph nodes select an example and format a disclaimer. Timeout/failure returns 503.
- `POST /api/route`: validates approximate Iranian coordinates, calls Neshan v4 with a server-only key and returns `distance_m`, `duration_s`, `polylines`, `instructions`. Failures are explicit. The current UI uses province-capital centers, not specific addresses.
- `GET /api/health`: process health only; it does not assert dependency readiness. API write requests require JSON and reject browser requests marked cross-site.

## 3. Target architecture (not yet implemented)

Add Django REST APIs and PostgreSQL/PostGIS for users, trips, itinerary versions, places, preferences and location data; a Redis-backed queue for asynchronous graph runs; and object storage for licensed images. Enforce per-user authorization and the three-trip quota transactionally in the backend. Migrate existing SQLite users and sessions deliberately using a tested migration and rollback plan; don't silently overwrite them. Add account recovery, email verification, robust rate limiting and session management.

The AI service should receive validated input and run a checkpointed LangGraph: clarification → planner → parallel attraction/food/route/budget/safety research → assembler → deterministic checks → bounded critic/revision → user approval. Every external fact should have a source, retrieval time and uncertainty. Outputs should separate unknown costs from estimates and verified prices. Providers must have clear usage rights, retries, timeouts and fallback behavior.

## 4. Security, reliability and operations

The current system is a development prototype: use TLS, `COOKIE_SECURE=1`, a unique `DJANGO_SECRET_KEY`, `DJANGO_DEBUG=0`, a strict `DJANGO_ALLOWED_HOSTS`, trusted proxy configuration and a security review before deployment. JSON-only writes and SameSite cookies do not replace a complete CSRF design. Add rate limits for login and provider calls, password reset, audit logging without secrets, database backups, monitoring, tracing, health/readiness checks and incident recovery. Restrict routing API keys to the backend and web map keys to allowed domains. Treat retrieved content as untrusted, never as instructions.

## 5. Delivery sequence

1. **Foundation (current):** Django gateway, React prototype, demo LangGraph, legacy account storage and Neshan adapter.
2. **Persistence and auth:** Django ORM migrations, production-grade identity, per-account trip CRUD and atomic quota, with migration of legacy data.
3. **Real planning:** model/provider selection, typed schemas, LangGraph workers and grounded sources; test with mock providers and evaluate route feasibility and budget compliance.
4. **Product integration:** editable multiday itinerary, real maps and destination data, sharing with revocable access and accessible mobile/RTL flows.
5. **Production:** security hardening, provider contracts, privacy controls, deployment, telemetry and reliability testing.
