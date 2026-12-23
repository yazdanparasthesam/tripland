# Tripland | تریپلند

A Persian RTL trip-planning prototype, organized as three independently runnable services. See [system design](systemdesign.md), [design patterns](designpattern.md), and [the architecture and roadmap](docs/architecture.md) for the intended production system and [the phase plan](docs/phases.md) for current progress.

## Structure

- `frontend/` — React + Vite interface and Neshan Mapbox GL map.
- `backend/` — Django public API gateway; forwards chat requests to the AI service.
- `ai-service/` — FastAPI wrapper around the shared assistant, with an illustrative demo fallback.
- `docs/` — architecture and phased implementation plan.

## Local development

Requirements: Node.js 20.19+ (or 22.12+) and Python 3.10+. From the repository root:

```bash
npm run install:frontend
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements.txt -r ai-service/requirements.txt
```

Run these commands in three terminals, all from the repository root:

```bash
# AI service (internal, default port 8001)
cd ai-service && ../.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8001
# Backend API (internal port 8002)
cd backend && ../.venv/bin/uvicorn config.asgi:application --host 127.0.0.1 --port 8002
# Frontend (port 8000)
npm run dev
```

For a single-port preview on 8002, run `npm run build` before starting the backend; it serves the built frontend alongside the API. Rebuild after frontend changes. The Vite development frontend proxies `/api` to the backend, which calls the AI service. Set `BACKEND_URL` for Vite or `AI_SERVICE_URL` for the backend if these services run at different internal addresses. Do not expose the unauthenticated AI service to the public internet. Build with `npm run build`; run service tests with `.venv/bin/python -m unittest discover -s tests`.

## Current limitations

Chat goes through the backend and AI service; without a configured Groq key it uses **deterministic demo logic**, not an LLM. With a key, chat uses Groq, but has no live travel data. The trip planner is separate: it uses Neshan search when available and distributes results across selected dates; budget is not used to calculate suggestions. Neshan routing requires configured keys; no live weather, safety, pricing, booking availability or production-ready account infrastructure exists. Accounts and theme preferences are stored in a local SQLite database; saved trips are still limited to three in browser localStorage only, can be cleared by the user, and do not sync across accounts or devices. The accommodation link is an external search. Map tiles and destination images need internet access. Verify travel details independently before traveling.

## Neshan maps and routing

All 31 Iranian provinces are selectable using their approximate provincial-capital coordinates; these are not specific addresses. Routing is between those centers by car. A numerical budget in tomans is saved locally but is not yet used to personalize the sample itinerary.

Neshan requires separate credentials from [its developer platform](https://platform.neshan.org/):

- Set `VITE_NESHAN_WEB_KEY` to a **web map key**, restricted to your frontend domains in the Neshan panel, before starting Vite or building the frontend. This key is intentionally visible to browsers. Without it the app shows a configuration message instead of a broken or substitute map. The Neshan map and its traffic layer also require browser access to Neshan and WebGL support.
- Set `NESHAN_API_KEY` in the backend's environment to a **routing API key** with permission for the v4 direction API. Keep this key on the server; never use the `VITE_` prefix for it. Restart the backend after configuring it. The backend forwards requests to Neshan’s traffic-aware v4 routing API, and the map draws the returned geometry and displays its distance, duration and instructions. The UI also offers a link to open the selected route directly in Neshan. The route endpoint needs access to `https://api.neshan.org` from the backend network.

Example (replace values locally; do not commit or share credentials):

```bash
# terminal 1, from repository root
cd backend && NESHAN_API_KEY="$NESHAN_API_KEY" ../.venv/bin/uvicorn config.asgi:application --host 127.0.0.1 --port 8002
# terminal 2, from repository root
VITE_NESHAN_WEB_KEY="$VITE_NESHAN_WEB_KEY" npm run dev
```

For the single-port built preview, set the web key when running `npm run build`, then restart the backend with its routing key. Without the routing key, or if Neshan is unreachable, the UI reports the problem instead of fabricating a route or travel time. The current sandbox cannot reach Neshan from the backend, so live provider calls cannot be verified here even with a key. Deploy the backend where Neshan is reachable. Before public deployment, add authentication and rate limiting to protect the routing quota.

## Accounts and settings

Sign up, sign in, sign out and edit your display name and light/dark/system theme from Settings. Accounts are stored in `backend/tripland.sqlite3` (override with `TRIPLAND_DB`); the file is ignored by Git and should be backed up separately. Passwords are hashed with scrypt and sessions use random HTTP-only, SameSite cookies with server-side hashed tokens and a seven-day expiry. Set `COOKIE_SECURE=1` behind HTTPS in production.

This is a **single-server development foundation**, not a production authentication system. Before deployment add rate limiting and abuse controls, verified email, password reset, session management, stronger operational security, database migrations, backups, and a security review. Use TLS and configure trusted reverse proxies correctly. The prototype does not yet associate saved trips with accounts.

The Django gateway retains the pre-existing SQLite account schema and session cookies; it does not yet use Django ORM or Django auth. For production, configure `DJANGO_SECRET_KEY`, `DJANGO_DEBUG=0`, `DJANGO_ALLOWED_HOSTS`, HTTPS and trusted proxies, and complete the security work described above.

## Travel dates and theme

Choose departure and return dates using the Persian (Solar Hijri) calendar. The displayed duration counts both dates, including a same-day trip as one day; planning supports up to 30 inclusive days per trip. Dates are stored locally in Gregorian ISO form for consistency and shown in Persian calendar format. Trips saved before dates were added keep their old duration label but require selecting dates when reopened. The planner distributes available location suggestions across the selected days without duplicates; days may remain empty when too few results are available.

The header theme selector is available to guests and signed-in users. The last theme is remembered on the device; signed-in changes are also saved to the account, and the account preference takes precedence when a session is restored. After `npm run build`, run the date and production-render smoke tests with `node --test frontend/tests/*.test.js`.

## Current location

Choose “استفاده از موقعیت فعلی من” to request browser location permission. When the Neshan web map is configured, the map centers on that point and marks it; the route button sends it as the origin. Precise coordinates remain in memory and are not stored in saved trips; requesting a route or opening the Neshan link transmits them to the relevant service. Geolocation requires a secure browser context and permission (including iframe permission when embedded). The backend routing endpoint currently accepts only coordinates within its Iran-area bounding box. If permission is denied or location is outside the routing area, choose a province instead.

## Map-selected locations and Neshan photos/reviews

Clicking the Neshan map selects coordinates and offers a link to open that point in Neshan. A coordinate is not necessarily a verified place; users must select the place in Neshan. Photos and reviews are **not displayed inside Tripland**: Neshan's documented POI Details API lists fields such as address, phone and hours, but does not document photo or review fields. Neshan says POI Details requires activation through support and a `poiHash` from Search or Nearby. Before adding photo/review ingestion, obtain a supported API, permission and display/attribution terms from Neshan. No scraping or sample reviews are used.

## Local place photos and comments

The bottom-of-page gallery lets a user add up to five JPG, PNG or WebP images (500 KiB each) and up to 50 text comments per selected location. Without a map selection it uses the current destination centre. Data is stored only in this browser, grouped by coordinates rounded to four decimal places; it is not sent to the server, shared with other users, or imported from Neshan. Deleting browser data removes it. Local storage capacity and browser security settings may limit uploads.

## Trip planning and live services

The planner supports travel styles including شکم‌چرانی. On submission it requests a car route between the selected provincial centres (or the explicitly requested current location and the destination centre), and searches Neshan near that destination centre using a style-specific search term. It distributes up to three search results per day, for up to 30 days. Selecting a suggestion marks it on the map. These are unoptimized suggestions, not verified opening hours, booked activities, or a route between attractions; budget and traffic between attractions are not calculated. Search results are limited to 50 km from the destination centre and might not cover the entire province.

The backend uses Neshan v4 Routing **with traffic**, so its displayed duration reflects traffic at request time, not predicted traffic on the chosen future date. Neshan's v3 Search API [requires activation through Neshan support](https://platform.neshan.org/docs/api/search-category/search/); the same server-side key must have appropriate access. If search is unavailable, a few clearly labelled offline examples are shown only when they match the chosen style, otherwise days stay empty. If routing fails, neither a route nor an ETA is fabricated. The sandbox currently cannot connect to `api.neshan.org`; real routing and search must be verified from a network where Neshan is reachable. The API endpoints are not rate-limited and need abuse protection before public deployment.

## Optional free-tier LLM chat (Groq)

The [awesome-free-llm-apis list](https://github.com/mnfst/awesome-free-llm-apis) lists providers, not shared API keys. To enable chat, create your own key at [Groq's API key page](https://console.groq.com/keys), check its current free-tier limits and terms, and configure `GROQ_API_KEY` **only in the AI-service environment**, not in Vite, browser code, or the repository. Optionally set `GROQ_MODEL` to a model enabled on your account; the default is `openai/gpt-oss-20b`. Restart the AI service after setting these environment variables. When no key is set the original labelled demo remains available; if the configured provider fails, the chat reports an error rather than silently returning demo text.

The destination name and user's message are sent to Groq when configured. Do not send sensitive information; review the provider's privacy and free-tier conditions. The model does not have live data and may be wrong. **The trip itinerary and Neshan routes are not generated by this chat integration**. Neshan routing/search and the LLM need separate API access and outbound network connectivity. The sandbox currently only permits outbound access to a limited set of hosts, so Groq cannot be tested here. Deploy the AI service where `api.groq.com` is reachable. Add authentication and rate limiting before exposing chat publicly to prevent abuse of the API quota.

### Restaurants along the route

Choose شکم‌چرانی and build the trip to search Neshan for restaurants around the destination centre and at four distance-spaced samples along the actual returned route geometry. Route results within approximately 5 km straight-line of the route are sorted by route progression; destination results within 15 km of the centre are sorted by straight-line distance. These are not driving detours, ratings, or best-quality recommendations; the documented Neshan Search fields do not include review scores. Sparse route sampling may miss restaurants, especially on long journeys, and search results can be incomplete. Search activation and the service API key are required, and a failed route does not yield invented en-route results. Results are marked on the map and are not verified for opening hours. Each food-planning request can use up to five Search API calls, so add rate limiting before public deployment.

## Experimental deployment: Vercel + Render + SQLite

This is an **experimental personal deployment, not production-ready authentication**. `frontend/` is a Vite project for Vercel. Its `api/[...path].js` function proxies only the known API routes to `TRIPLAND_BACKEND_URL`, an HTTPS origin configured on Vercel; this keeps browser requests and session cookies same-origin. The AI service remains loopback-only inside the Render web service. `render.yaml` and `deploy/start-render.sh` run the Django API and the separate AI service in one Render instance. The Vercel and Render projects have to be connected to the same repository and deployment branch. No backend URL is hardcoded.

**SQLite warning:** Render's free web service filesystem is ephemeral. Restart, redeploy or idle spin-down can erase the SQLite database, including all users, sessions and rate-limit state. Free Render services cannot attach a persistent disk. This is acceptable only for disposable test accounts with no real personal data. Before real users, switch to an external persistent database (e.g. Neon PostgreSQL), implement backups and migrations, and complete an independent security review. Local gallery photos/comments and saved trips remain in the individual browser, not in SQLite.

Setup after the changes are available in the deployment branch:
1. On Render, create a Blueprint from this repository and branch using `render.yaml`. The service requires `DJANGO_ALLOWED_HOSTS` (the actual Render hostname, no protocol), `TRUSTED_WRITE_ORIGINS` (the exact `https://` Vercel origin, no trailing slash), and a generated `DJANGO_SECRET_KEY`. A bootstrap ordering issue is normal: if the Vercel origin is not yet known, leave the backend undeployed until the Vercel project exists. Set API keys privately in Render: `NESHAN_API_KEY` for route/search, and optionally `GROQ_API_KEY` for chat. Enable Neshan Search if needed; use newly rotated keys, not values sent through chat.
2. In a Vercel project connected to this repository and branch, use root directory `frontend`, framework Vite, install command `npm ci`, build command `npm run build`, output directory `dist`. Set `TRIPLAND_BACKEND_URL` to the exact `https://<your-render-hostname>` origin (no path), and `VITE_NESHAN_WEB_KEY` to a separately issued, domain-restricted Neshan **web-map** key. Configure environment variables privately in the respective provider dashboards; never put credentials in Git or chat. The browser map key is visible to clients and must be domain-restricted.
3. Once both exact hostnames are known, set the Render allowlists and deploy both. `TRUSTED_WRITE_ORIGINS` is a comma-separated list of exact HTTPS frontend origins; preview URLs must be individually allowlisted or disabled. Health endpoints do not require a browser Origin. Test signup/login/logout, map, route and chat end-to-end, including cookies through the Vercel proxy. We have not tested the actual hosted integration or third-party API reachability from Render.

Public mode (`TRIPLAND_PUBLIC_MODE=1`) fails startup unless debugging is disabled, a non-default secret of at least 32 characters, explicit host/origin allowlists and secure cookies are configured. Mutating endpoints require JSON and an allowed Origin, reject cross-site browser requests, and apply small SQLite-backed request quotas for login, signup and provider-consuming endpoints. The ASGI process does not trust proxy-supplied IP headers; consequently several users behind Render's proxy can share a quota. Quotas are local to one instance and reset on ephemeral-storage loss; distributed attackers and multi-instance use require a proper edge WAF/distributed limiter, plus abuse monitoring, account verification/recovery and a security review. Direct calls to the Render host can forge HTTP headers: origin validation protects browsers, not unauthenticated API quota from malicious clients. Do not expose real-user data until these gaps are addressed. Do not enable more than one instance with local SQLite. Render's free spin-down can also cause the first request to time out; retry after startup.

### Neon PostgreSQL (accounts and rate limits)

Local development defaults to SQLite. Set `DATABASE_URL` to a Neon PostgreSQL
connection string to use PostgreSQL instead; use the pooled connection string
with TLS (`sslmode=require`) for serverless environments. Keep this URL secret,
never commit it or send it in chat. Install `backend/requirements.txt`, then run
`python backend/scripts/init_postgres.py` once with `DATABASE_URL` in your
local environment before directing traffic to the database. The initializer is
idempotent for a new database; it is not a schema migration system.

This does **not** copy existing SQLite accounts or sessions. They remain in the
local file, and Neon starts empty. Back up local data and plan a separate tested
migration before moving existing users. PostgreSQL rate limits are shared across
instances, but the IP identity depends on deployment/proxy configuration; the
existing gateway may cause visitors to share a quota. Use an edge WAF and do not
consider these limits complete public-production protection. Old rate-limit rows
should be periodically removed (for example those older than one hour).

#### Vercel + Neon (two projects, experimental)

The Vercel backend uses Django ASGI and runs the same assistant **inline** instead
of starting a separate FastAPI process; it does not use the Render startup script.
The frontend Vercel project proxies `/api/*` to the backend so cookies stay on
one browser origin. This is an experimental setup, not a production security
review. A deployment has been configured; the health check alone does not verify
Neon or third-party providers.

1. In Neon, choose the intended project, branch and database. In its **SQL
   Editor**, run the contents of `backend/scripts/init_postgres.sql` once. This
   creates empty tables and will not migrate SQLite users. Back up first if you
   already have tables with these names; the script is not a schema migration.
2. In Vercel, import this repository as **two projects** using the branch/commit
   containing this setup. For the backend set Root Directory to `backend` and
   Framework Preset to Django. The ASGI entrypoint is configured in settings
   and `pyproject.toml`. For the frontend set Root Directory to `frontend`,
   Framework Preset to Vite, install command `npm ci`, build command `npm run
   build`, and output directory `dist`. Do not expose the local AI service.
3. Set backend environment variables privately in Vercel's Project Settings →
   Environment Variables, selecting the intended environment (Production or
   Preview), then redeploy after changes:

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | Neon **pooled** connection string for the same database and branch used in step 1, including `sslmode=require` |
   | `DJANGO_SECRET_KEY` | A new random secret of at least 32 characters |
   | `DJANGO_DEBUG` | `0` |
   | `TRIPLAND_PUBLIC_MODE` | `1` |
   | `COOKIE_SECURE` | `1` |
   | `AI_SERVICE_MODE` | `inline` |
   | `DJANGO_ALLOWED_HOSTS` | Exact backend hostname, without scheme or path |
   | `TRUSTED_WRITE_ORIGINS` | Exact frontend HTTPS origin, without a trailing slash |
   | `NESHAN_API_KEY` | Server-side Neshan key with route/search access |
   | `GROQ_API_KEY` | Optional server-side Groq key; without it chat uses labelled demo mode |

   Generate the Django secret locally, for example with `python -c "import
   secrets; print(secrets.token_urlsafe(48))"`; enter it only in the Vercel UI.
   Never paste any secret in chat or commit it. The backend deliberately fails
   startup on Vercel without public mode, PostgreSQL, and inline AI enabled.
4. Set frontend environment variables: `TRIPLAND_BACKEND_URL` to the backend's
   exact stable HTTPS origin (no path or slash) and `VITE_NESHAN_WEB_KEY` to a
   separate domain-restricted Neshan web-map key. The web-map key is embedded in
   the browser bundle and is **not secret**. Redeploy the frontend after changes.
   Hostnames may be assigned only after project creation: create both projects,
   check their Domains, set the exact values above, then redeploy. Initial builds
   can fail until settings are complete. Avoid preview URLs unless separately
   allowlisted; a stable production domain is simpler.
5. Check `/api/health` through the frontend, then test signup, logout, login,
   settings, map, route/search, and chat. An HTTP 200 from health alone does not
   prove Neon or providers work.

##### Checking frontend–backend communication

Open [the frontend health endpoint](https://treepland.vercel.app/api/health).
The frontend's `/api/*` proxy forwards this request to the backend; a response
such as `{"status": "ok", "service": "backend"}` confirms that the health
request reached it. It does not verify the database, assistant, or external APIs.

A **Not Found** response at [the backend root](https://tripland-backend.vercel.app/)
is expected: the backend is an API, and its root URL has no page. To check the
backend directly, open [its health endpoint](https://tripland-backend.vercel.app/api/health).

Quotas use PostgreSQL, but backend requests arrive through the Vercel proxy and
may share a peer address, causing unrelated visitors to share limits. They are
not a replacement for an edge WAF, distributed abuse protection, authentication
hardening, backups or a security review. Neon Auth, AI Gateway, object storage,
Functions and Realtime are **not** integrated by this setup. Local gallery
photos/comments and saved trips remain in individual browsers.

