# Changelog

All notable changes made while repairing, completing and polishing the Machine
Maintenance Prediction System into a working production-quality prototype.

The existing architecture, folder structure, UI theme, ML pipeline and live
simulator were **preserved**. Nothing in the trained-model prediction path was
changed — new capabilities were layered around it.

---

## Bugs Fixed

1. **Sidebar scrolled with the page.**
   - `App.jsx` was rewritten so the sidebar is `fixed` to the viewport
     (`fixed inset-y-0 left-0 w-64`), always occupies full height, and only the
     content column (offset with `lg:pl-64`) scrolls. Responsive layout is
     intact and a slide-in drawer was added for mobile/tablet.
2. **Dead Quick Actions.** The sidebar's "New Maintenance / Assign Team /
   Generate Report" buttons routed to non-existent pages (`/maintenance/new`,
   `/teams/assign`, `/reports/generate`). They now perform real workflows:
   **Add Machine** (opens the machine form), **Log Maintenance** (opens the
   maintenance form) and **Generate Report** (opens Reports).
3. **Fake export buttons.** Reports and Maintenance used `alert('exported!')`
   placeholders. All exports now produce real, correctly-formatted, timestamped
   **CSV** downloads and **PDF/print** documents with the actual data.
4. **Fake "Save" on Settings.** Settings used `alert('saved!')` with no
   persistence. It now loads from and saves to the backend with validation,
   success/error toasts and persisted configuration.
5. **Reports / Maintenance / Settings were 100% hardcoded mock data.** All three
   now render real data from the backend/live model.
6. **Broken `MachineReading` schema** (duplicate `prediction` field, missing
   `product_id`) in `backend/api/schemas.py` — corrected.
7. **No "Machines" or "Reports" entry in navigation.** Both were unreachable
   from the sidebar; both are now first-class nav items.
8. **Unreachable / dead routes.** Unknown routes now redirect to the dashboard
   instead of rendering nothing. The unused `Login.jsx` (auth is out of scope)
   was removed as dead code.
9. **Notification badge / search were static.** Navbar's alert badge now
   reflects the real count of unacknowledged alerts and search navigates to a
   filtered Machines view.

---

## New Features

### Backend (`backend/`)
- **`api/store.py`** — lightweight persistent store (JSON files under
  `backend/data_store/`, auto-seeded with the original M1–M4 machines) for the
  machine registry, maintenance records, alerts and settings. Thread-safe.
- **`api/analytics.py`** — shared derived analytics: health score, health
  status, maintenance recommendation + severity, and a heuristic
  Remaining-Useful-Life estimate.
- **Machine registry CRUD + connectivity endpoints**
  `GET/POST/PUT/DELETE /api/machines`, `/api/machines/{id}`,
  `POST /api/machines/{id}/connectivity` (connect/disconnect/monitor).
- **Simulator integration** `GET /simulator/targets` — drives which machines the
  simulator streams for, so UI changes take effect live.
- **Structured, acknowledgeable alerts** `GET /api/alerts`,
  `POST /api/alerts/{id}/acknowledge`, generated automatically (de-duplicated,
  one active alert per machine) whenever the model flags a machine.
- **Maintenance** `GET/POST/PUT/DELETE /api/maintenance` and live
  `GET /api/maintenance/recommendations`.
- **Settings** `GET/PUT /api/settings` (persisted).
- The existing `/predict` and live-read endpoints are unchanged; `/predict` now
  additionally updates the registry's last-seen hours and raises alerts.

### Live Data Simulator (`simulator/simulator.py`)
- Now polls `GET /simulator/targets` each cycle so machines added / removed /
  connected / monitored from the UI take effect automatically. Only
  `connected + monitoring` machines emit data. Falls back to the built-in fleet
  if the backend is unreachable. Documented as the swap point for real IoT
  devices.

### Frontend (`frontend/src/`)
- **Machine Management page** (`pages/Machines.jsx`, new) — full CRUD with
  add/edit/delete (confirmation) modals, search, status filter, sort,
  client-side pagination, per-machine connect/disconnect and start/stop
  monitoring, CSV export, live health badges.
- **Reusable components** — `Toast` (app-wide success/error/info toasts),
  `Modal`, `ConfirmDialog`, and `States` (LoadingSkeleton, EmptyState,
  ErrorBanner, ConnectionBadge, SeverityBadge).
- **Utilities** — `utils/exportUtils.js` (dependency-free CSV + print-to-PDF),
  `utils/recommendations.js` (client mirror of backend analytics).
- **API client** (`services/api.js`) extended with all new endpoints + manual
  prediction.
- **Reports** — real Fleet / Machine-Health / Prediction / Maintenance / Sensor
  reports built from live data, each with CSV and PDF/print export, machine
  filters and print-friendly formatting.
- **Maintenance History** — real records with add form, search, machine/type/
  status filters, pagination, CSV + PDF export, live recommendations, empty and
  loading states.
- **Settings** — loads/saves persisted config with validation and toasts; live
  system-info cards from `/health`.
- **Dashboard** — added health distribution (healthy/warning/critical),
  maintenance recommendations, recent maintenance, loading skeletons and empty
  states; recent alerts use the structured alert model.
- **Machine Details** — added health score, status, failure probability,
  confidence, remaining useful life, active alerts, maintenance recommendation
  and registry metadata.
- **Alerts** — structured alerts with acknowledge, search, severity/status
  filters, sorting and CSV export.
- **Predictions** — added manual "what-if" prediction modal, per-machine
  prediction history table, and CSV/PDF export.
- **Navbar/Sidebar** — mobile menu drawer, live alert badge, working search;
  Quick Actions wired to real workflows.

---

## Assumptions

- **Remaining Useful Life** is a transparent heuristic (design life of 5000
  operating hours minus hours run, scaled by current health) because the dataset
  has no ground-truth RUL label. It is clearly derived from live values, not a
  trained estimate. (`backend/api/analytics.py`)
- **Maintenance recommendations / alert severity** are chosen from the model's
  failure decision plus conservative sensor thresholds; the failure decision
  itself always comes from the trained model.
- **Quality Type (L/M/H)** is the field the trained model consumes; the other
  machine fields (manufacturer, plant, department, …) are descriptive metadata
  for management.
- **Persistence** uses JSON files under `backend/data_store/` — the appropriate
  scope for a single-process prototype. The store is auto-seeded and re-created
  on startup, and is git-ignored. Swapping it for a real database requires no
  change to the API surface.
- **PDF export** opens a styled, print-friendly document and invokes the print
  dialog (Save as PDF), avoiding a heavy PDF dependency while remaining
  print-formatted.
- **Auth / Login / RBAC / users** were intentionally left out per the prototype
  scope; the unused Login page was removed.

---

## Verification

- `npm run build` — succeeds (production build, no errors).
- `npm run lint` — exits clean (0 errors; a few advisory style warnings).
- Backend imports cleanly (26 routes) and was smoke-tested live end-to-end:
  registry CRUD, connectivity, `/predict`, merged machine view, alerts,
  recommendations, maintenance and settings all verified via HTTP.
