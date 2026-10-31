# Implementation phases

## Phase 1 — Service foundations (started)

- **Frontend:** preserve the Persian prototype, separate it into `frontend/`, and route chat over a relative `/api` URL.
- **Backend:** a Django gateway with request validation, a health endpoint, timeout and a clear 503 when the AI service is unavailable.
- **AI service:** a separate FastAPI app with an executable LangGraph (destination and response nodes). These nodes use seeded data and do not call an LLM.
- **Verification:** frontend production build, service tests, and an end-to-end chat request.

## Phase 2 — Backend and user data

Prototype SQLite account creation, login, logout and persisted appearance settings are implemented. Next add production-grade authentication controls, PostgreSQL migrations, per-user trip CRUD, authorization and a transactional three-trip free quota. Add privacy/deletion controls and integration tests. Replace localStorage as the source of truth after the API is ready.

## Phase 3 — Grounded AI planning

Select model and data providers, configure server-side credentials, define typed graph state and structured outputs. Implement parallel attractions, food, route, budget and safety research nodes; add a bounded critic/revision cycle, citations, timestamps and graceful fallbacks. Test using mocked providers and prompt-injection cases. The initial graph is deliberately not presented as this completed system.

## Phase 4 — Frontend integration

Connect account, multi-day itinerary, preferences and budget to real APIs; show sources, uncertainty, editable stops and routing on the map. Add accessibility, RTL/mobile and end-to-end tests.

## Phase 5 — Integrations and production

Add licensed live weather/traffic/event and booking providers, consent-based sharing, observability, rate limits, deployment and security review. Integrations depend on provider availability, coverage, terms and user decisions.
