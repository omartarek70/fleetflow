# FleetFlow

Logistics management for small carriers: shipments, dispatch, fleet and public tracking.

**Live demo:** https://fleetflow-drab.vercel.app

> **Live demo note:** The hosted demo serves its API from a Vercel function inside this repo (`frontend/api/`): a JavaScript port of the endpoints below, seeded with demo data in memory. The ASP.NET Core + EF Core backend in `backend/` is the full implementation and runs locally; the hosted demo does not run that backend.
**Stack:** Angular 20, ASP.NET Core 8 Web API, EF Core, PostgreSQL (SQLite for local dev), JWT auth.

![Dashboard](docs/screenshots/02-dashboard.png)

## What it does
- Shipment lifecycle: Pending, Assigned, PickedUp, InTransit, Delivered or Failed. Only valid forward transitions are accepted, and each change is stored as an audit event.
- Dispatch: assign a driver and a vehicle. The API rejects overweight loads, vehicles in maintenance and drivers who are off duty.
- Fleet: vehicles and drivers, availability updates automatically with trips. Admin can add vehicles/drivers and put a vehicle in maintenance.
- Dashboard: active, delivered, delivery success rate, revenue, shipments per day, by status, top destinations, fleet availability.
- Public tracking page (`/track/FF-240100`) that needs no login and exposes only non-sensitive fields.
- Roles enforced on the server: **Admin** (everything), **Dispatcher** (shipments, assignment, read fleet), **Driver** (only own shipments, can advance their status).

## Demo accounts
Password for all: `Demo@12345`
`admin@fleetflow.demo`, `dispatcher@fleetflow.demo`, `driver@fleetflow.demo`

## Run locally
```bash
cd backend/FleetFlow.Api
ASPNETCORE_URLS=http://127.0.0.1:5052 dotnet run      # SQLite, seeds demo data
cd ../../frontend && npm install && npm start
```
Set `DATABASE_URL` (postgres://...) and `JWT_KEY` for a hosted deployment. A Dockerfile is included for the API.

## API
`POST /api/auth/login`, `GET /api/shipments`, `POST /api/shipments`, `POST /api/shipments/{id}/assign`, `POST /api/shipments/{id}/status`, `GET /api/fleet/vehicles|drivers|warehouses`, `GET /api/dashboard`, `GET /api/track/{no}`.

## Honest limits
Demo project with seeded data. No map or live GPS, no payments, no email/SMS notifications, no automated test suite yet (behaviour was verified with API smoke checks for auth, role limits, capacity and transition rules, and with browser screenshots on desktop and 390 px mobile).

## Screenshots
| Shipments | Detail | Fleet |
|---|---|---|
| ![](docs/screenshots/03-shipments.png) | ![](docs/screenshots/04-shipment-detail.png) | ![](docs/screenshots/05-fleet.png) |
