# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Start dev server
npm run build        # Build for production
npm run lint         # ESLint
npm run prisma:generate   # Regenerate Prisma client after schema changes
npm run prisma:migrate    # Apply new migrations (dev)
npm run prisma:seed       # Seed demo data
```

## What This Is

AV equipment rental booking system for LoB (Ljud och Bild), a student union at Chalmers University. Replaces Caspeco (a hotel booking system) with purpose-built rental workflows.

**Booking lifecycle:** `PENDING → APPROVED → OUT → RETURNED` (also `CANCELLED`, `DISCARDED`)

1. Customer submits request (email webhook or staff creates manually)
2. Staff reviews/edits items on booking detail page
3. Staff approves → system creates `Allocation` records to reserve stock
4. Staff picks equipment in warehouse via mobile interface (`/bookings/[id]/pick`)
5. Status set to `OUT`; accessories recorded
6. Customer returns; staff processes return + damage tracking
7. Status set to `RETURNED`

## Tech Stack

- **Next.js 16 App Router** with TypeScript strict mode
- **Prisma 7 + SQLite** (`prisma/dev.db`) — config in `prisma.config.ts`, adapter via `@prisma/adapter-better-sqlite3`
- **Tailwind CSS**, **SWR** for client-side data fetching
- **Zod** for validation (`lib/schemas.ts`)
- **nanoid** for IDs, **date-fns** for dates
- Path alias: `@/*` → project root

## Architecture

### API Routes

Two categories:
- `/api/ui/*` — read-optimized views for the frontend (never mutate)
- `/api/bookings/*`, `/api/customers/*`, `/api/inventory/*`, `/api/damage-records/*` — mutation endpoints

Key mutation routes:
```
POST /api/bookings/[id]/approve          # Creates allocations, reserves stock
POST /api/bookings/[id]/complete-picking # Sets status to OUT
POST /api/bookings/[id]/return           # Processes return + damage records
```

### Frontend Patterns

- **Reads**: SWR with auto-refresh (2–8s intervals)
- **Writes**: `fetch()` → `router.refresh()` + SWR `mutate()` for consistency
- **Server Actions**: Used for approve/decline/delete (destructive operations on the booking detail page)
- **Custom events** for cross-component communication:
  - `booking-student-changed` — triggers price recalculation
  - `booking-dates-changed` — updates pricing
  - `booking-payment-changed` — updates deposit
- Use `ConfirmButton` (`components/ConfirmButton.tsx`) for destructive actions

### Database Schema Key Points

- **`Product.type`**: `COUNTED` (tracked inventory, participates in availability) vs `UNTRACKED` (no allocation)
- **`Product.isPurchase`**: Items sold outright (e.g., gaffer tape) — no multi-day billing
- **`Allocation`**: Stock reservation for a time window; only exists for APPROVED/OUT bookings; rebuilt from scratch (delete all + recreate) rather than incrementally updated
- **`BookingLine.rawLabel`**: Always required; auto-filled from product/package name
- **`BookingAccessory`**: Tracked accessories (cables, adapters) picked separately during fulfillment
- All money stored in **cents (öre)**, **ex-VAT**

### Business Rules

- **Sundays excluded** from billing and blocked in date pickers
- Pickup/return times fixed at **12:00 noon**; use `createNoonISO()` from `lib/utils.ts`
- **Student pricing** for `isStudent` customers; **deal pricing** when qty ≥ `dealX`
- Payment: `CARD` (deposit = 1-day rental cost) or `INVOICE`
- Customer stats (`totalBookings`, `totalRevenue`) recalculated on approve/decline — never manually updated
- Duplicate line items: increment qty on existing line, do not create new line

### Next.js 15 Breaking Change

- `params` and `searchParams` in route handlers and page components are now **`Promise`s** — always `await params` before accessing fields:
  ```ts
  export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
  }
  ```

### Critical Prisma Rules

- Never mix `include` and `select` on the same Prisma relation
- Use `{ connect: { id } }` for relations when creating `BookingLine`
- Only `COUNTED` products participate in availability checking
- **Prisma 7**: `url` is no longer in `schema.prisma` — database URL lives in `prisma.config.ts` (CLI) and is passed via `PrismaBetterSqlite3` adapter in `lib/prisma.ts` (runtime)
- After schema changes: run `prisma generate` then restart the dev server

### Error Response Format

```json
{ "error": "error-code", "detail": "Human-readable message" }
```

Success responses use `{ ok: true, data: {...} }` or plain objects depending on endpoint.

## Project Status

See `PROJECT_STATUS.md` for the authoritative development guide: full schema, business logic details, current roadmap, and known issues.
