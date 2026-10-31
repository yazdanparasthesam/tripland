# Tripland design patterns

This document distinguishes patterns **implemented today** from proposals. See [systemdesign.md](systemdesign.md) for service boundaries and data flows.

## Implemented

| Pattern | Location | Purpose and limits |
|---|---|---|
| API gateway / backend for frontend | `backend/app/views.py` | Django exposes same-origin `/api` endpoints and forwards chat to the AI service. It is a small gateway, not yet a separate edge gateway. |
| Layered separation | `frontend/`, `backend/`, `ai-service/` | UI, public API/account storage, and graph execution have separate deployment boundaries. |
| Graph workflow | `ai-service/app/main.py` | LangGraph runs `destination_agent → response_agent` with typed state. These nodes use static seed data, not LLMs, tools or real research. |
| Adapter | `backend/app/views.py:route` | Maps Neshan's response into a stable internal distance, duration, polyline and instructions contract; provider errors become API errors. |
| Strategy (theme) | `frontend/src/Account.jsx` and `main.jsx` | Light, dark and system preference determine the applied CSS theme; this is a UI strategy, not a model strategy. |
| Session token | `backend/app/accounts.py` | An opaque browser token is hashed in SQLite; the cookie is HTTP-only and SameSite. This prototype is not production-ready identity. |
| Dependency fallback | `frontend/src/main.jsx` | If the Neshan map key or routing service is unavailable, show an explicit error and an external Neshan route link rather than fabricated data. |

## Planned agentic patterns

1. **Plan-and-execute:** a planner produces a typed task graph from destination, dates, interests and budget. Specialized attractions, food, routing, budget and safety workers use vetted tools. This is the primary proposed workflow, not implemented today.
2. **Parallel fan-out/fan-in:** independent research workers run concurrently; an assembler joins their sourced findings. Set timeouts, tool budgets and partial-failure handling.
3. **Reflection / critic:** validate opening hours, route feasibility, overlaps, budget and source freshness. Allow at most two repair attempts and report unresolved errors. Prefer deterministic checks before LLM review.
4. **Human-in-the-loop:** pause for missing inputs and require user approval before external side effects, booking or sharing. Use LangGraph checkpoints once persistence is implemented.
5. **ReAct:** optionally use bounded tool calls for conversational questions. **ReWOO:** consider for predictable batch research only after evaluating cost, latency and quality against plan-and-execute. Neither is implemented yet.
6. **Provider adapters:** isolate maps, weather and booking providers behind typed contracts with timestamps, attribution, timeouts, retries and cached data. Never trust retrieved text as system instructions.

## Engineering conventions

Python functions and classes have docstrings describing their responsibility; named React functions and effects have JSDoc or nearby explanatory comments. Keep comments current as behavior changes. Unit tests should use mocked providers and verify validation, error handling and graph state. Do not claim live or personalized results until they are backed by real services.
