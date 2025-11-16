# LoB Booking Platform – Context

_Keep this document updated whenever behavior or structure changes. Future edits to the app should be double-checked against this context to avoid regressions or misaligned assumptions._

## Architecture Snapshot

- **Framework**: Next.js App Router with a mix of Server and Client Components.
- **Styling**: Tailwind CSS + lightweight utility classes in components.
- **Data Layer**: Prisma ORM targeting SQLite (`prisma/schema.prisma`). Switch the datasource if moving to Postgres/MySQL.
- **Client State**: SWR for client-side fetching/mutation plus DOM `CustomEvent`s for broadcasting booking-level changes (student toggle, dates, payment method).
- **Real-time UX**: Pricing totals, deposit amounts, and allocation warnings react instantly through the shared events and SWR mutate flows.

## Core Domain Models (Prisma)

- **Customer**: Tracks email/phone, student flag, booking counters (`totalBookings`, `totalRevenue`, `lastBookingAt`), section/committee assignments, and notes.
- **Section / Committee**: Student union hierarchy. Committees belong to sections; customers can be linked to both.
- **Booking**: Status enum (`PENDING`, `APPROVED`, `OUT`, `RETURNED`, `CANCELLED`, `DISCARDED`), pickup/return timestamps, payment method (`CARD` vs `INVOICE`), deposit amount, buffers, notes, accessories, allocations, and damage records.
- **BookingLine**: Product/package/free-text entries plus return/damage metadata.
- **BookingAccessory**: Separate accessory tracking with pick/return counts (e.g., XLRs, cables).
- **DamageRecord**: Stores damage reports with `repairStatus`, `productId`, `heldQty`, and `inventoryReleased` so counted products are removed from stock until marked repaired/replaced.
- **Product / Package**: Items with `defaultPrice`, `studentPrice`, deal settings (`dealX`, `dealPrice`, `studentDealPrice`), availability counts, storage unit, and `ProductAlias`.
- **Allocation**: Stock reservations for counted products between pickup/return windows (`rebuildAllocationsForBooking`).

## Shared Libraries

- `lib/prisma.ts` – Prisma singleton with graceful shutdown.
- `lib/pricing.ts` – `daysExclSundays`, `lineSubtotal`, and `computeLinePrice` (student-aware, handles deals, used in UI + API).
- `lib/availability.ts` – `explodeBookingNeeds`, `checkBookingAvailability`, `rebuildAllocationsForBooking`. Called by booking review UI, preparation, and API mutations.
- `lib/customer-utils.ts` – Helper for summarizing booking history + revenue and for `findOrCreateCustomer`, which now auto-assigns sections/committees based on committee email addresses.

## Routes & Responsibilities

| Path | Purpose | Key Files |
| --- | --- | --- |
| `/` | Landing dashboard linking to primary workflows and showing operational status. | `app/page.tsx` |
| `/bookings` | Calendar views (day/3-day/week/month) with pickup/return highlights. | `app/bookings/page.tsx`, `CalendarClient.tsx` |
| `/bookings/[id]` | Booking review: metadata edit (`BookingMetaClient.tsx`), lines editor (`EditableLinesClient.tsx`), allocation warning, approve/decline/delete actions. | `app/bookings/[id]/*` |
| `/bookings/[id]/prep`, `/pick`, `/return` | Preparation (staging) station, mobile picking interface, and return/damage workflow. Pricing + deposit logic reused through `lib/pricing.ts`. | `app/bookings/[id]/prep/*`, `pick/*`, `return/*` |
| `/bookings/[id]/return` | Return checklist that expands packages into individual components, captures damage notes/costs per item, and emits damage records with inventory holds. | `app/bookings/[id]/return/*`, `app/api/bookings/[id]/return` |
| `/bookings/incoming`, `/discarded`, `/new` | Manage inbound email bookings, discarded requests, and manual booking creation. | `app/bookings/incoming/*` etc. |
| `/customers` | Customer database view with search, edit/create modals, and booking history viewer. | `app/customers/CustomerManagementClient.tsx` |
| `/customers/sections` | Admin UI for sections & committees (`SectionsCommitteesClient`). | `components/SectionsCommitteesClient.tsx` |
| `/inventory` | Product + package management, including category tabs, editing modals, package builder. | `app/inventory/page.tsx`, `ui/InventoryClient.tsx` |
| `/warehouse` | Warehouse operations dashboard with pickup/return KPIs, quick links to preparation/picking/return flows. | `app/warehouse/page.tsx` |
| `/damage-reports`, `/picking` | Damage log review + standalone picking queue (mobile friendly). | respective directories under `app/` |
| `/damage-reports` | Repair tracking dashboard with monthly/all-time damage charge totals, inventory hold status, and repair status editor. | `app/damage-reports/page.tsx`, `DamageManagementClient.tsx` |

All pages are wrapped in `components/SiteShell.tsx` which supplies the navigation drawer and consistent layout.

## API Surface (`app/api`)

- `api/ui/bookings`, `api/ui/prep`, and `api/ui/catalog` – data feeds for calendar, review, preparation, and catalog sections (SWR-backed).
- `api/bookings/[id]/meta`, `lines`, `complete-picking`, etc. – booking mutations that also touch allocations, accessories, and payment metadata.
- `api/bookings/[id]/accessories` – add/update/remove tracked accessories for a booking (used by preparation and picking flows).
- `api/inventory/products`, `packages` – CRUD for items and packages.
- `api/customers`, `api/sections`, `api/committees` – management endpoints for the customer database.
- `api/damage-records` – creation + status updates for damages discovered during returns.
- `api/inbound` – webhook to parse email payloads containing the hidden `<!--BOOKING_JSON:...:END-->` block and create pending bookings.

All mutating routes are expected to refresh allocations when bookings are APPROVED/OUT and to broadcast updates via SWR mutate (see Preparation/EditableLines clients).

## Client Communication Patterns

- **Custom events**:
  - `booking-student-changed`: emitted from `BookingMetaClient`/`CustomerSearch` when the student toggle changes. Price panels listen and recompute totals.
  - `booking-dates-changed`: emitted when pickup/return change so SWR caches recalculate `daysExclSundays`.
  - `booking-payment-changed`: ensures deposit display stays in sync when toggling between CARD/INVOICE.
- **SWR**:
  - Booking detail/preparation/picking clients each have local fetchers and call `mutate` on optimistic updates (e.g., adjusting quantities, adding accessories) to keep UI sections consistent.

## Pricing, Deposits & Availability

- `EditableLinesClient`, `PreparationLinesClient`, and picking flows all pull shared helpers for:
  - `computeLinePrice` – calculates per-line totals respecting student pricing and x-for deals (includes `studentDealPrice` fields).
  - `daysExclSundays` – multiplies unit prices by the rental duration while skipping Sundays.
  - Deposit calculation: `BookingMetaClient` triggers payment change events; downstream components compute 1-day deposits for CARD bookings and display the result alongside totals.
- Availability:
  - On approve (or when editing lines while status is APPROVED/OUT), `rebuildAllocationsForBooking` regenerates reservation rows.
  - `checkBookingAvailability` returns issues used both in review UI and `POST /approve` guard rails.
- Damage & repairs:
  - `/bookings/[id]/return` emits detailed damage records for standalone lines and package components, capturing per-item notes, customer charges, and damaged quantities.
  - Damage records reference `productId` and `heldQty`, and counted products are removed from stock until the repair status is updated to `repaired` or `replaced` through `/api/damage-records/[id]/repair-status`, which releases/rehabilitates inventory automatically.
  - `/damage-reports` surfaces monthly and all-time charge totals plus inventory hold status for every record.

## Data & Seeding

- `prisma/seed.ts` injects demo customers, sections/committees, inventory, and sample bookings with accessories/damage records.
- `setup-accessories.js` + `test-deals.js` are utilities for accessories + pricing validation.
- `.env.example` defines `DATABASE_URL` plus other environment requirements (SendGrid webhook secrets, etc.).

## Conventions & Notes

- Dates: bookings operate on date-only (12:00 pickup/return) and forbid Sundays. `DateRangePicker` enforces this and ensures return ≥ pickup (+ auto-adjust).
- Accessories are never mixed with paid lines—see `BookingAccessory` usage in picking/return flows.
- Whenever editing customer assignments or sections/committees, keep Prisma relations consistent (`sectionId`, `committeeId`) and avoid cascading deletes that could orphan bookings.
- New functionality should hook into the custom events or SWR layers described above so totals, deposits, and allocations stay synchronized across pages.
