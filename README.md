# AV Booking Quickstart

Minimal full-stack starter for an AV rental booking flow.

- **Next.js (App Router)** + **Tailwind**
- **Prisma + SQLite**
- Pending → Approved → Declined board
- Booking detail page with basic availability check
- **Inbound** endpoint for parsing booking emails that contain `<!--BOOKING_JSON:...:END-->`

## Quick start

```bash
# 1) Install deps
npm i

# 2) Copy env
cp .env.example .env

# 3) Generate client & migrate DB
npx prisma generate
npx prisma migrate dev --name init

# 4) Seed demo data
npm run prisma:seed

# 5) Start dev server
npm run dev
# open http://localhost:3000
```

## Test inbound email parsing

Simulate SendGrid inbound by POSTing HTML that includes the hidden JSON block:

```bash
curl -X POST http://localhost:3000/api/inbound   -H "Content-Type: application/json"   -d '{"html":"<!--BOOKING_JSON:{\"customer\":{\"email\":\"client@example.com\",\"fullName\":\"Client AB\"},\"pickup_at\":\"2025-10-05T10:00:00+02:00\",\"return_at\":\"2025-10-06T10:00:00+02:00\",\"items\":[{\"sku\":\"SM58\",\"name\":\"Shure SM58\",\"qty\":4},{\"name\":\"LED PAR 12x10W\",\"qty\":2}]}:END-->"}'
```

Then refresh the dashboard.

## Project structure

```
app/
  api/
    inbound/route.ts            # webhook to parse hidden JSON
    ui/bookings/route.ts        # helper for dashboard
    bookings/[id]/approve/      # approve action
    bookings/[id]/decline/      # decline action
  bookings/[id]/page.tsx        # details page
  page.tsx                      # dashboard
  layout.tsx
  globals.css
lib/
  prisma.ts
  availability.ts
prisma/
  schema.prisma
  seed.ts
```

## Next steps

- Add real **reservations** for serialized units (new table) and proper overlapping-window logic.
- Add **tablet pick** page (`/pick/[id]`) with scanning.
- Add **confirmation email** via SendGrid when approving.
- Later: add Caspeco mirroring (API or UI automation).
