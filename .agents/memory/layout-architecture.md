---
name: Pranzo/Cena independent layout architecture
description: How per-service table layouts work in Tavola — DB schema, API routes, frontend patterns
---

## DB Schema

`table_service_layouts` (lib/db/src/schema/table-layouts.ts):
- `table_id` INTEGER FK → tables.id ON DELETE CASCADE
- `service` TEXT ('pranzo' | 'cena')
- `x` REAL, `y` REAL (0-100 percentage positions)
- PRIMARY KEY (table_id, service)

`tables` no longer has pranzo_x, pranzo_y, cena_x, cena_y, or services columns.

## Service window detection

In `GET /tables/availability`, time param determines service:
- pranzo: hour >= 12 && < 16 → time range 12:00–15:59
- cena: otherwise → time range 19:00–23:59

## API routes (artifacts/api-server/src/routes/tables.ts)

- `GET /tables/availability?date=&time=` — INNER JOIN with table_service_layouts for derived service; only returns tables in that service's layout
- `PUT /tables/:id/layout/:service` → upsert layout (operationId: upsertTableLayout)
- `DELETE /tables/:id/layout/:service` → remove from service (operationId: removeTableFromService)
- `POST /tables` — body includes optional `service` field; if provided creates layout for that service only; otherwise creates for both

## Frontend (artifacts/ristorante/src/pages/map.tsx)

- Service toggle always visible (even in editor mode)
- Drag → `useUpsertTableLayout({ id, service, data: {x, y} })`
- Delete in editor → `useRemoveTableFromService({ id, service })` (removes from current service only, not physical table)
- Add table → `createTable({ data: { ...tableData, service } })` (current service only)
- "Add existing table" panel shows tables where id NOT in current service availability; clicking calls `upsertLayout` at center position
- Rooms in view mode derived from current service availability (independent rooms per service)

**Why:** Tables should have completely independent positions and presence per service — a table can be in pranzo but not cena, and at different positions in each.
