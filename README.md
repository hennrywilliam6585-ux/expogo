# Link Tracker

Link Tracker is a consent-based link analytics and precise-location sharing platform. It lets an operator create shareable tracking links, record visits and approximate visitor geography, and optionally invite an authorized mobile device to share precise GPS coordinates while the device owner has location sharing enabled.

The project contains:

- A public Link Tracker dashboard
- An admin dashboard
- An Expo mobile companion app
- An Express API server
- A PostgreSQL database managed with Drizzle ORM
- OpenAPI, generated React Query hooks, and generated Zod schemas

> **Privacy and consent:** Precise GPS sharing is an explicit opt-in feature. The mobile user must receive an invite, install/open the companion app, grant foreground and background location permissions, and actively start sharing. The user can stop sharing at any time.

## Contents

- [Product overview](#product-overview)
- [Features](#features)
- [Application URLs](#application-urls)
- [Architecture](#architecture)
- [Repository structure](#repository-structure)
- [Requirements](#requirements)
- [Environment variables](#environment-variables)
- [Run the existing project](#run-the-existing-project)
- [Build the application from scratch](#build-the-application-from-scratch)
- [Database](#database)
- [API](#api)
- [Tracking flow](#tracking-flow)
- [Precise GPS flow](#precise-gps-flow)
- [Mobile app](#mobile-app)
- [Deployment](#deployment)
- [Testing and verification](#testing-and-verification)
- [Problems encountered and solutions](#problems-encountered-and-solutions)
- [Security and privacy considerations](#security-and-privacy-considerations)
- [Known limitations and recommended next steps](#known-limitations-and-recommended-next-steps)
- [License](#license)

## Product overview

### The problem

Many link analytics tools provide click counts but do not provide a simple consent-based workflow for optional, precise location sharing. This project combines:

1. Shareable redirect links
2. Visit analytics
3. Approximate IP-based geographic information
4. An explicit mobile consent flow for precise GPS updates
5. A live dashboard that distinguishes estimated location from authorized GPS data

### Intended users

- Operators who need to create and monitor tracking links
- Teams that need a lightweight visit dashboard
- Mobile users who intentionally share their precise location for a specific tracking session

### Important distinction

Tracking-link visits and precise GPS sharing are separate capabilities:

- A normal tracking-link visit records request metadata and an approximate location estimate.
- Precise GPS data is only accepted from a mobile session that has been explicitly authorized and started by the mobile user.

## Features

### Link management

- Create a tracking link with:
  - Human-readable name
  - Unique slug
  - Redirect destination URL
- List all tracking links
- View an individual link
- Delete a tracking link
- Copy a tracking URL
- Display visit counts and creation dates

### Visit analytics

- Record visits when a tracking URL is opened
- Capture the request IP address
- Resolve approximate geographic metadata when available:
  - Country
  - Country code
  - City
  - Approximate latitude and longitude
- Store browser user-agent information
- View recent visits
- View per-link visit history
- View per-link totals and country counts
- Visualize locations on a world map

### Consent-based precise GPS

- Create a location-sharing session associated with a tracking link
- Generate a new unique six-digit numeric invite code for new sessions
- Copy an app deep link such as:

  ```text
  link-tracker-mobile://?token=123456
  ```

- Accept older long-form tokens for backwards compatibility
- Open or paste an invite in the mobile app
- Request foreground and background location permissions
- Send location updates while sharing is active
- Show the latest precise coordinate in the dashboard
- Stop location sharing from the mobile app
- Reject updates with missing, invalid, or stopped session authorization

### Mobile companion

- Expo Router application for Android, iOS, and web preview
- Deep-link token intake
- Persistent invite storage using AsyncStorage
- Foreground location permission request
- Background location permission request
- Background location task for sending updates
- Start, monitor, and stop sharing states
- Last known coordinate and last-sent time display
- React Query integration with the shared generated API client

### Operational features

- Health endpoint
- Structured server logging with Pino
- CORS and JSON request handling
- OpenAPI as the source of truth for API contracts
- Generated React Query hooks for frontend clients
- Generated Zod schemas for request and response validation
- TypeScript checks across all workspace packages
- Static production builds for the web dashboards

## Application URLs

When running locally through the Replit preview router:

| Surface | URL |
|---|---|
| Main Link Tracker dashboard | `/` |
| Admin dashboard | `/admin/` |
| Mobile companion preview | `/link-tracker-mobile/` |
| API base path | `/api` |
| API health check | `/api/healthz` |

The main dashboard is intentionally the only web artifact mapped to `/`. The admin dashboard uses `/admin/` so the deployment router does not have two competing root applications.

## Architecture

```text
                         +----------------------+
                         | Link Tracker Web App |
                         | React + Vite         |
                         +----------+-----------+
                                    |
                         generated API hooks
                                    |
                         +----------v-----------+
                         | Express API Server   |
                         | /api                 |
                         +-----+-----------+----+
                               |           |
                         Drizzle ORM       |
                               |           |
                    +----------v--+   +----v----------------+
                    | PostgreSQL  |   | Location endpoints |
                    | analytics   |   | consent + GPS      |
                    +-------------+   +----------+----------+
                                                  |
                                      +-----------v----------+
                                      | Expo mobile app      |
                                      | device permissions   |
                                      | background location  |
                                      +----------------------+
```

### Contract-first API workflow

The API contract is defined in:

```text
lib/api-spec/openapi.yaml
```

Generated outputs are created for:

- `lib/api-client-react`
- `lib/api-zod`

When changing an API endpoint:

1. Update `lib/api-spec/openapi.yaml`.
2. Run API code generation.
3. Update the Express route implementation.
4. Use the generated hooks and schemas in the clients.
5. Run typechecking.

Do not manually edit generated API files.

## Repository structure

```text
.
├── artifacts/
│   ├── api-server/
│   │   └── src/
│   │       ├── app.ts
│   │       ├── index.ts
│   │       └── routes/
│   ├── link-tracker/
│   │   └── src/
│   │       ├── App.tsx
│   │       ├── components/
│   │       └── pages/
│   ├── link-tracker-admin/
│   │   └── src/
│   ├── link-tracker-mobile/
│   │   ├── app/
│   │   ├── components/
│   │   ├── lib/
│   │   └── assets/
│   └── mockup-sandbox/
├── lib/
│   ├── api-client-react/
│   ├── api-spec/
│   ├── api-zod/
│   └── db/
│       └── src/schema/
├── scripts/
├── .replit
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
└── README.md
```

### Main source-of-truth files

| Concern | File or directory |
|---|---|
| API contract | `lib/api-spec/openapi.yaml` |
| Database schema | `lib/db/src/schema/` |
| API route registration | `artifacts/api-server/src/routes/index.ts` |
| Link routes | `artifacts/api-server/src/routes/links.ts` |
| Redirect and visit routes | `artifacts/api-server/src/routes/tracking.ts` |
| GPS session routes | `artifacts/api-server/src/routes/location.ts` |
| Main web app | `artifacts/link-tracker/src/` |
| Admin web app | `artifacts/link-tracker-admin/src/` |
| Mobile app | `artifacts/link-tracker-mobile/app/` |
| Artifact deployment settings | `artifacts/*/.replit-artifact/artifact.toml` |

## Requirements

- Node.js 24
- pnpm 10 or newer
- PostgreSQL
- A configured `DATABASE_URL`
- Expo Go for physical mobile testing
- Android or iOS location permissions for real GPS testing

The project is designed for the Replit pnpm workspace environment, but the application architecture can also be run in another Node.js and PostgreSQL environment with equivalent configuration.

## Environment variables

### Required

```env
DATABASE_URL=postgresql://user:password@host:5432/database
```

The API server fails fast if `DATABASE_URL` is missing.

### Mobile development variables

The Expo workflow supplies these values in the Replit environment:

- `EXPO_PUBLIC_DOMAIN`
- `EXPO_PUBLIC_REPL_ID`
- `REPLIT_EXPO_DEV_DOMAIN`
- `REPLIT_DEV_DOMAIN`

The mobile app uses `EXPO_PUBLIC_DOMAIN` to construct the API base URL. Do not hardcode a development or production hostname into the app.

### Secrets

There are currently no third-party API keys required by the core application. If authentication, notifications, maps requiring a private key, or another external service is added later, use Replit-managed secrets or integrations rather than committing credentials.

## Run the existing project

### Install dependencies

```bash
pnpm install
```

### Initialize or update the database schema

```bash
pnpm --filter @workspace/db run push
```

Use this only against the development database. Production schema changes should go through the publishing workflow.

### Start the API server

```bash
pnpm --filter @workspace/api-server run dev
```

### Start the main web dashboard

```bash
pnpm --filter @workspace/link-tracker run dev
```

### Start the admin dashboard

```bash
pnpm --filter @workspace/link-tracker-admin run dev
```

The artifact-managed admin service uses `/admin/` as its base path.

### Start the mobile companion

```bash
pnpm --filter @workspace/link-tracker-mobile run dev
```

For a physical device, use the Expo QR code with Expo Go. Real background GPS behavior must be tested on a supported Android or iOS device, not only in a browser.

### Run the full workspace check

```bash
pnpm run typecheck
```

### Build workspace packages

```bash
pnpm run build
```

For an individual web artifact:

```bash
pnpm --filter @workspace/link-tracker run build
pnpm --filter @workspace/link-tracker-admin run build
```

## Build the application from scratch

This section describes the recommended implementation sequence for rebuilding the app in a new workspace.

### Step 1: Create the workspace

Create a pnpm workspace with:

- A root package
- `artifacts/` for runnable applications
- `lib/` for shared libraries
- TypeScript project configuration
- A lockfile committed to version control

Use one package per independently runnable surface.

### Step 2: Create the API server

Create an Express application with:

- JSON request parsing
- CORS
- Structured request logging
- A `/api` route prefix
- A health route at `/api/healthz`

The API should bind to `0.0.0.0` and read its port from `PORT`.

### Step 3: Define the database schema

Create these tables:

#### `tracking_links`

| Column | Purpose |
|---|---|
| `id` | Primary key |
| `name` | Display name |
| `slug` | Unique public tracking slug |
| `redirect_url` | Destination URL |
| `visit_count` | Fast aggregate counter |
| `created_at` | Creation timestamp |

#### `visits`

| Column | Purpose |
|---|---|
| `id` | Primary key |
| `link_id` | Related tracking link |
| `ip` | Request IP |
| `country` | Approximate country |
| `country_code` | Approximate country code |
| `city` | Approximate city |
| `lat` | Approximate latitude |
| `lng` | Approximate longitude |
| `user_agent` | Browser/device user agent |
| `visited_at` | Visit timestamp |

#### `location_sessions`

| Column | Purpose |
|---|---|
| `id` | Primary key |
| `link_id` | Optional related tracking link |
| `token` | Unique invite code or legacy token |
| `status` | `pending`, `active`, or `stopped` |
| `consented_at` | Time sharing became active |
| `stopped_at` | Time sharing stopped |
| `last_seen_at` | Latest update time |
| `created_at` | Session creation time |

#### `location_updates`

| Column | Purpose |
|---|---|
| `id` | Primary key |
| `session_id` | Related location session |
| `lat` | Precise latitude |
| `lng` | Precise longitude |
| `accuracy` | Device-reported accuracy |
| `altitude` | Optional altitude |
| `speed` | Optional speed |
| `heading` | Optional heading |
| `recorded_at` | Device timestamp |
| `received_at` | Server receipt timestamp |

### Step 4: Define the OpenAPI contract

Add the endpoint definitions and schemas to `lib/api-spec/openapi.yaml`.

At minimum, define:

- Link CRUD
- Recent visits
- Tracking redirect
- Location-session CRUD and updates
- Health check

Then run:

```bash
pnpm --filter @workspace/api-spec run codegen
```

### Step 5: Implement the API routes

Implement the generated contract with Drizzle queries and Zod validation:

- Validate request bodies and route parameters.
- Return the documented response shape.
- Return 400 for invalid input.
- Return 404 for missing resources.
- Return 409 for duplicate slugs.
- Return 401 for missing or invalid location authorization.
- Return 503 if a unique invite code cannot be generated after retries.

### Step 6: Implement the web dashboard

Build the main React/Vite application with:

- Dashboard summary
- Tracker-link selector
- Invite generation
- Copy-to-clipboard deep links
- Map visualization
- Recent visit feed
- Link list and detail views

Use generated hooks from `@workspace/api-client-react`.

### Step 7: Implement the mobile companion

Create an Expo Router app that:

1. Reads an incoming deep link.
2. Extracts the `token` query parameter.
3. Stores the token with AsyncStorage.
4. Requests foreground location permission.
5. Requests background location permission.
6. Starts the background location task.
7. Sends authorized location updates through the generated API client.
8. Stops the task and invalidates the session when requested.

The mobile app must use the device’s real location APIs. Do not replace device permission or GPS behavior with fake coordinates.

### Step 8: Configure artifact routing

Use unique paths:

- Main web app: `/`
- Admin web app: `/admin/`
- Mobile preview: `/link-tracker-mobile/`
- API: `/api`

Never configure two web artifacts for `/`.

### Step 9: Initialize the database and verify

```bash
pnpm install
pnpm --filter @workspace/db run push
pnpm run typecheck
```

Then verify:

```bash
curl http://localhost:80/api/healthz
curl http://localhost:80/api/links
```

## Database

### Schema changes

Update the Drizzle schema in `lib/db/src/schema/`, then apply development changes with:

```bash
pnpm --filter @workspace/db run push
```

The schema is imported through:

```text
lib/db/src/schema/index.ts
```

### Production schema changes

Do not add startup-time DDL or custom production migration logic. The intended workflow is:

1. Update the development schema.
2. Verify it locally.
3. Publish through Replit.
4. Review the development-to-production schema diff.
5. Confirm any rename or destructive change in the publishing flow.

### Empty database behavior

An empty database is valid after schema initialization. The dashboard should show an empty state rather than treating zero links or zero visits as an error.

## API

The API is mounted under `/api`.

### Health

```http
GET /api/healthz
```

Response:

```json
{
  "status": "ok"
}
```

### Tracking links

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/links` | List tracking links |
| `POST` | `/api/links` | Create a tracking link |
| `GET` | `/api/links/:id` | Get one tracking link |
| `DELETE` | `/api/links/:id` | Delete a tracking link |
| `GET` | `/api/links/:id/visits` | Get visits for a link |
| `GET` | `/api/links/:id/stats` | Get totals and country counts |
| `GET` | `/api/visits/recent` | Get recent visits |
| `GET` | `/api/track/:slug` | Record a visit and redirect |

Example create request:

```bash
curl -X POST http://localhost:80/api/links \
  -H 'content-type: application/json' \
  -d '{
    "name": "Documentation",
    "slug": "docs",
    "redirectUrl": "https://example.com/docs"
  }'
```

The public tracking URL is:

```text
/api/track/docs
```

### Precise-location sessions

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/location/sessions` | List sessions |
| `POST` | `/api/location/sessions` | Create a session and invite |
| `GET` | `/api/location/sessions/:id/updates` | Get session updates |
| `POST` | `/api/location/updates` | Send an authorized GPS update |
| `POST` | `/api/location/stop` | Stop an authorized session |

Create a new six-digit invite:

```bash
curl -X POST http://localhost:80/api/location/sessions \
  -H 'content-type: application/json' \
  -d '{}'
```

The returned session includes a six-digit `token` for new sessions.

Send a location update:

```bash
curl -X POST http://localhost:80/api/location/updates \
  -H 'content-type: application/json' \
  -H 'authorization: Bearer 123456' \
  -d '{
    "lat": 40.7128,
    "lng": -74.0060,
    "accuracy": 12,
    "recordedAt": "2026-08-09T12:00:00.000Z"
  }'
```

The server rejects updates unless the bearer token matches a session that has not been stopped.

## Tracking flow

1. The operator creates a link with a unique slug and destination URL.
2. The operator shares `/api/track/:slug`.
3. A visitor opens the URL.
4. The API looks up the slug.
5. The API records request metadata and approximate geography.
6. The API increments the link’s visit count.
7. The API returns a redirect to the destination.
8. The dashboard reads the stored visits and displays analytics.

The tracking system should be treated as analytics, not as a source of precise location. IP-based geography is approximate and can be inaccurate.

## Precise GPS flow

1. The operator selects a tracking link.
2. The dashboard creates a location session.
3. The API generates a unique six-digit code for the new session.
4. The dashboard copies a deep link:

   ```text
   link-tracker-mobile://?token=123456
   ```

5. The mobile user opens the link or pastes the code.
6. The app stores the code locally.
7. The user grants location permissions.
8. The user starts sharing.
9. The mobile background task sends coordinates with a bearer token.
10. The API verifies the session and stores the update.
11. The dashboard polls or reloads session data and shows the latest precise location.
12. The user stops sharing.
13. The API marks the session stopped and rejects future updates for that token.

### Why six digits?

Six digits are easier to share than a long hexadecimal token while providing a larger search space than a four-digit PIN. Because a short code is inherently less secret than a 256-bit token, the implementation:

- Generates codes with cryptographically secure random integers.
- Enforces a unique database constraint.
- Retries on a collision.
- Keeps old long tokens valid.

For a higher-security production system, add expiration, rate limiting, device binding, or a second confirmation step before allowing precise GPS updates.

## Mobile app

### Deep-link format

```text
link-tracker-mobile://?token=<invite-code>
```

The mobile app also accepts a pasted token. New tokens are six digits, but the input intentionally does not truncate old long tokens.

### Permissions

The mobile app requires:

- Foreground location permission
- Background location permission

The user must explicitly grant both before background sharing can start.

### Testing on a real device

Browser preview is useful for checking layout, but it cannot reproduce all native background-location behavior. Test on:

- A physical Android device with Expo Go or a development build
- A physical iPhone with Expo Go or a development build

Check:

- Deep-link opening
- Token persistence
- Permission prompts
- App backgrounding
- Location updates appearing in the dashboard
- Stop-sharing behavior

## Deployment

The project uses artifact-level deployment configuration:

```text
artifacts/*/.replit-artifact/artifact.toml
```

### Production services

- Main web app: static build from `artifacts/link-tracker`
- Admin web app: static build from `artifacts/link-tracker-admin`
- API server: production Node process from `artifacts/api-server`
- Mobile app: Expo production configuration

### Publish checklist

Before publishing:

1. Confirm `DATABASE_URL` is available in the target environment.
2. Apply and verify the development database schema.
3. Run `pnpm install`.
4. Run `pnpm run typecheck`.
5. Build the web packages.
6. Confirm the API health route returns 200.
7. Confirm `/` serves the main dashboard.
8. Confirm `/admin/` serves the admin dashboard.
9. Confirm `/api` is routed to the API service.
10. Review any database schema diff shown during publishing.
11. Test a new invite after publishing.

### Important routing rule

Only one web application can own `/`. The current routing is:

```text
/                 -> main Link Tracker
/admin/           -> admin dashboard
/link-tracker-mobile/ -> mobile preview
/api              -> API server
```

Changing the admin app back to `/` can cause ambiguous deployment routing and may result in a Replit build placeholder or the wrong application being served.

## Testing and verification

### Typecheck

```bash
pnpm run typecheck
```

### API smoke checks

```bash
curl -fsS http://localhost:80/api/healthz
curl -fsS http://localhost:80/api/links
curl -fsS -X POST http://localhost:80/api/location/sessions \
  -H 'content-type: application/json' \
  -d '{}'
```

### Expected invite-code check

The token in a newly created session should match:

```regex
^[0-9]{6}$
```

### Manual end-to-end check

1. Create a link.
2. Open its tracking URL.
3. Confirm the visit count increments.
4. Create a mobile invite.
5. Open or paste the invite in the mobile app.
6. Grant permissions.
7. Start sharing.
8. Confirm the dashboard receives a precise coordinate.
9. Stop sharing.
10. Confirm further updates are rejected.

## Problems encountered and solutions

### 1. Two web apps were mapped to the root path

**Problem:** The main dashboard and admin dashboard both used `/`. The deployment router registered two static handlers for the same path, which made the published domain ambiguous and could leave the user seeing the Replit “Agent is building” placeholder.

**Solution:** Keep the primary dashboard at `/` and move the admin dashboard to `/admin/`. Remove stale manual workflows and use the artifact-managed services.

**Prevention:** Every web artifact must have a unique `previewPath` and service path.

### 2. The database schema had not been initialized

**Problem:** The API health endpoint worked, but `/api/links` returned a database error because `tracking_links` and related tables did not exist yet.

**Solution:**

```bash
pnpm --filter @workspace/db run push
```

**Prevention:** Initialize the development schema before testing data endpoints. Keep the API health check independent so startup diagnostics still work.

### 3. React 19 ref type incompatibilities appeared in generated UI helpers

**Problem:** The imported calendar and spinner components used older ref types that were incompatible with the installed React type definitions.

**Solution:** Normalize the calendar callback ref explicitly and cast the icon component at the compatibility boundary. This keeps the UI behavior unchanged while allowing the workspace to typecheck.

**Prevention:** Run the root typecheck after importing code or changing React versions. Do not assume copied shadcn-style components match the workspace’s exact React types.

### 4. API clients could drift from the server contract

**Problem:** The app contains several clients and services. Manually changing one endpoint without updating generated types can cause request and response mismatches.

**Solution:** Maintain `lib/api-spec/openapi.yaml` as the source of truth and rerun:

```bash
pnpm --filter @workspace/api-spec run codegen
```

**Prevention:** Never manually edit generated API files. Update the contract first.

### 5. Long invite tokens were difficult to share

**Problem:** A 256-bit hexadecimal token was secure but inconvenient in a mobile deep link.

**Solution:** New sessions now use unique six-digit numeric codes generated with `crypto.randomInt`. Existing long tokens continue to work.

**Tradeoff:** Six digits provide convenience, not the same brute-force resistance as a long token.

**Recommended hardening:** Add expiration, rate limiting, attempt limits, device binding, or an additional confirmation flow before production use at scale.

### 6. Short codes can be accidentally weakened by UI constraints

**Problem:** Adding a six-character input limit would make the new code convenient but could break existing long invitations.

**Solution:** The mobile input uses a numeric keyboard for new codes but does not truncate the value, preserving legacy-token compatibility.

### 7. Browser testing cannot validate native background GPS completely

**Problem:** React Native Web and browser previews cannot reproduce all Android/iOS permission and background-task behavior.

**Solution:** Use browser preview for UI and API checks, then test permissions and background updates on physical devices.

### 8. A development server is not a production server

**Problem:** Vite development servers are useful locally but are not the correct production process.

**Solution:** Configure static production builds for the web apps and a built Node process for the API. Keep development workflows separate from artifact production settings.

## Security and privacy considerations

### Current safeguards

- Precise location requires an invite token.
- Location updates require a bearer token.
- Stopped sessions reject later updates.
- Invite codes are unique in the database.
- Codes use cryptographically secure random generation.
- Request bodies and parameters are validated with Zod.
- Link slugs are unique.
- Existing long tokens remain valid without being exposed as newly generated values.

### Recommended production hardening

Before using this system for sensitive or high-volume tracking:

- Add operator authentication and authorization.
- Scope links and sessions to an authenticated owner.
- Add invite expiration.
- Add rate limiting to session creation and location updates.
- Add failed-code attempt limits.
- Bind a code to the first authorized device.
- Rotate or revoke sessions explicitly.
- Avoid exposing full tokens in logs.
- Encrypt sensitive data at rest where required.
- Define data retention and deletion policies.
- Minimize IP retention and document approximate geolocation behavior.
- Add audit logs for session creation, start, and stop actions.
- Add user-facing consent text and privacy policy links.
- Validate redirect URLs against an allowlist if open redirects are not intended.
- Add CSRF protection if browser cookie authentication is introduced.
- Add authentication before exposing dashboard analytics publicly.

## Known limitations and recommended next steps

### Current limitations

- Dashboard authentication is not yet implemented.
- Location sessions are currently accessible through API routes without an operator identity layer.
- Six-digit codes are convenient but weaker than long secrets.
- Approximate IP geolocation depends on the external geolocation behavior available to the server.
- Browser preview cannot fully validate native background GPS.
- There is no built-in retention cleanup job.
- There is no formal automated end-to-end test suite in this first build.

### Recommended next features

1. Add Clerk authentication for dashboard operators.
2. Add per-user ownership to links, visits, and location sessions.
3. Add invite expiration and revocation.
4. Add rate limiting and abuse monitoring.
5. Add configurable data retention.
6. Add a production geolocation provider through a managed integration if required.
7. Add automated API integration tests.
8. Add device-level mobile test coverage.
9. Add exportable CSV reports.
10. Add alerting for active GPS sessions.
11. Add an explicit consent and privacy policy screen in the mobile app.
12. Add database indexes for high-volume visits and location updates.

## License

The repository does not currently declare a separate application license. Add a license file before distributing the project outside its intended workspace.