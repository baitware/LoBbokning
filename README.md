# LoB Booking Platform

Full-stack Next.js application that powers the Ljud & Bild student union booking workflow end to end: customer management, inventory, bookings, warehouse operations, and payment handling.

## Feature Highlights

- **Bookings**
  - Calendar with day/3-day/week/month views and pickup/return counts.
  - Booking review page with editable metadata, student-aware pricing, availability checks, and payment method selection (card with deposit support or invoice).
  - Catalog panel for adding products, packages, or free-text lines with automatic deal pricing and allocation rebuilding.
  - Preparation (equipment staging), mobile picking, and return flows with accessories tracking, package breakdowns, and damage management.
- **Customers**
  - Searchable customer database with booking history, revenue counters, and notes.
  - Student union structure (sections + committees) and email-driven auto-assignment.
  - Modals for editing/creating customers and reviewing booking history.
- **Inventory**
  - Category-aware product catalog with pricing tiers, stock tracking, and storage locations.
  - Package builder with nested items and deal settings.
- **Operations**
  - Warehouse dashboard for pickups/returns, damage reports, and overdue tracking.
  - Accessories tracking model separate from paid lines.
  - Returns workflow logs per-component damage, charges customers, and holds counted gear out of inventory until marked repaired or replaced, with dashboards for monthly/all-time damage charges.
- **Pricing & Allocations**
  - `daysExclSundays()` billing helper, student deals, x-for pricing, deposit calculation, and allocation rebuilding for counted gear.

## Tech Stack

- Next.js App Router (React Server Components + Client Components).
- Prisma ORM with SQLite (see `prisma/schema.prisma` for the full data model).
- Tailwind CSS for styling.
- SWR on the client for live revalidation.
- Custom event bus (DOM `CustomEvent`s) for syncing student/date/payment state across booking widgets.
- Real-time style updates via optimistic fetch + SWR mutate patterns.

## Key Directories

- `app/page.tsx` – landing hub linking to major workflows.
- `app/bookings` – calendar, booking review, preparation, picking, return, incoming/discarded, and new booking flows.
- `app/customers` – customer database plus `sections` admin.
- `app/inventory` – item + package management.
- `app/warehouse`, `app/damage-reports`, `app/picking` – operational views.
- `app/api` – REST endpoints (UI helpers, bookings CRUD, inventory, customers, sections/committees, damage reports, inbound email parser).
- `components/` – shared UI like `SiteShell`, `DateRangePicker`, customer modals, and confirmation dialog.
- `lib/` – Prisma client, availability + allocation helpers, pricing utilities, and customer helpers.
- `prisma/` – schema and seeding scripts (`seed.ts`, `seed-from-products-json.ts`).

## Database Overview

Major models include:

- `Customer`, `Section`, `Committee` with student metadata and booking counters.
- `Booking`, `BookingLine`, `BookingAccessory`, `DamageRecord`, `Allocation`.
- `Product`, `Package`, `PackageItem`, `ProductAlias`, `Serial`, `Category`.
- `PaymentMethod` enum (CARD/INVOICE) with deposit calculation stored per booking.

## Development Workflow

```bash
# 1) Install dependencies
npm install

# 2) Copy environment template
cp .env.example .env

# 3) Generate Prisma client & apply migrations
npx prisma generate
npx prisma migrate dev

# 4) Seed reference data (products, packages, committees, etc.)
npm run prisma:seed

# 5) Start the dev server
npm run dev
# visit http://localhost:3000
```

### Useful Scripts

- `npm run prisma:seed` – seeds customers, inventory, sections, and sample bookings.
- `npm run seed:products` – imports products from `prisma/products.json` (used for deal validation).
- `node test-deals.js` – quick sanity check for pricing logic.

## Testing Inbound Email Parser

Send a POST request with an HTML payload that embeds the `<!--BOOKING_JSON:...:END-->` block; the `/api/inbound` route will parse and enqueue the booking:

```bash
curl -X POST http://localhost:3000/api/inbound \
  -H "Content-Type: application/json" \
  -d '{"html":"<!--BOOKING_JSON:{\"customer\":{\"email\":\"client@example.com\",\"fullName\":\"Client AB\"},\"pickup_at\":\"2025-10-05T10:00:00+02:00\",\"return_at\":\"2025-10-06T10:00:00+02:00\",\"items\":[{\"sku\":\"SM58\",\"name\":\"Shure SM58\",\"qty\":4},{\"name\":\"LED PAR 12x10W\",\"qty\":2}]}:END-->"}'
```

Then refresh the dashboard to review the new booking.

## Deployment Notes

- The project assumes a single SQLite database file; switch `prisma.schema` + `DATABASE_URL` for Postgres/MySQL if required.
- The UI depends heavily on SWR + incremental API routes, so make sure `app/api` routes remain serverless-compatible.
- Ensure `NEXT_PUBLIC_BASE_URL` (if added) reflects the deployed domain for future email/webhook callbacks.
