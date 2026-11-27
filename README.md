# Computer Deposit Tracker

A responsive admin dashboard for keeping computer-deposit records for all tracked users. The React frontend talks to an Express API; all administrators, tracked users, computers, and status history are stored in MySQL. Mongoose and MongoDB are not used.

## What the database stores

- `admins`: administrator login accounts with bcrypt password hashes.
- `tracked_users`: each person who has a computer tracked in the system.
- `computer_records`: a computer, its tracked user, current deposit status, and timestamps.
- `record_history`: an append-only event for creation and each status change, including the administrator, note, and timestamp.

The API creates these tables on startup if they do not exist. You can also use `backend/schema.sql` to create them manually. Existing MongoDB data is not automatically migrated; export/import it separately before switching production traffic.

## Features

- One-time, race-safe initial administrator setup; subsequent administrators cannot register through the public setup endpoint.
- Authenticated dashboard to add users/computers, search and filter records, change deposit status, inspect history, export CSV, and print.
- All record and summary endpoints are server-protected with JWT authentication.
- MySQL transactions keep each computer creation/history event and each status/history update consistent.

## Run locally

Requirements: Node.js 18.18+ and Docker (or a local MySQL 8 server).

1. Start MySQL from the repository root:

   ```bash
   docker compose up -d mysql
   ```

2. Configure and run the API:

   ```bash
   cd backend
   cp .env.example .env
   # Set a long unique JWT_SECRET in backend/.env
   npm install
   npm run dev
   ```

3. In a separate terminal, install and start the frontend:

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

4. Open http://localhost:5173. Create the first admin using a valid email and a password of at least 12 characters. The API is at http://localhost:5000/api.

The local Docker MySQL uses database `computer_deposit_tracker` and a development-only user/password shown in `docker-compose.yml`. Do not reuse those credentials outside local development.

### Database connection settings

The API reads `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, and optional `DB_SSL`. For providers that issue a connection URL, set `DATABASE_URL=mysql://user:password@host:3306/database` instead. Keep production credentials and `JWT_SECRET` out of Git.

## Deployment

The frontend and API can be deployed separately. Provide the API service with a reachable managed MySQL 8 database and the database environment variables above, plus a random `JWT_SECRET` at least 32 characters long. Set `FRONTEND_ORIGIN` to the exact browser origin of the frontend. Set the frontend's `VITE_API_URL` to the API origin (or origin ending in `/api`) and rebuild the frontend. `render.yaml` configures the API and static frontend services, but you must provision MySQL with your hosting provider and enter its credentials as private service variables; the blueprint does not create a MySQL server.

## API

- `GET /api/health` — API and database health.
- `GET /api/auth/setup-status` — whether the initial admin setup is available.
- `POST /api/auth/setup` — create the first admin only.
- `POST /api/auth/login` — admin login.
- `GET /api/auth/me` — current admin (JWT required).
- `GET /api/admin/records` — list/search/filter tracked computer records (JWT required).
- `POST /api/admin/records` — add a tracked user and a computer record (JWT required).
- `PATCH /api/admin/records/:id/status` — change status and append history (JWT required).
- `GET /api/admin/summary` — status totals (JWT required).

Statuses are `not_deposited`, `deposited`, and `withdrawn`. The public frontend/API response shape remains compatible with the existing dashboard.
