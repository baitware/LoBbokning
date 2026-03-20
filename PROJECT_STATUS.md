# LoB Booking Platform — Development Context

> **This is the single source of truth for development.** Each session starts fresh with only this document as context. Keep it updated when the codebase changes.

## 1. What This App Is

An **AV equipment rental booking system** for LoB (Ljud och Bild — Sound and Image), a student union organization at Chalmers University of Technology. LoB rents out sound, lighting, and image/video equipment to students and occasionally external customers.

**This tool replaces Caspeco**, a hotel booking system currently used by LoB that is poorly suited for equipment rental workflows. The goal is an in-house system purpose-built for managing bookings, inventory, customer data, and warehouse operations (picking/returning).

**Not a customer-facing app.** No public booking form. No authentication yet. Designed for internal LoB staff (student union members) operating behind a trusted network.

### Who Uses This
- **LoB staff** (student union members) — manage bookings, pick/return equipment, track inventory
- **Customers** — primarily Chalmers students and student union committees; occasionally external organizations
- **Economy department** — receives invoices for billing (separate from this system currently)

### Core Workflow
```
Customer emails booking request (or staff creates manually)
  → PENDING booking created (via SendGrid webhook or manual entry)
  → Staff reviews on /bookings/[id] — edits items, checks availability
  → Staff APPROVES (allocations created, stock reserved)
  → Staff picks equipment in warehouse using /bookings/[id]/pick (mobile)
  → Status becomes OUT (booking accessories recorded)
  → Customer returns equipment
  → Staff processes return on /bookings/[id]/return (damage tracking)
  → Status becomes RETURNED
```

### Key Business Rules
- **Sundays excluded** from billing and blocked in date pickers (business closed Sundays)
- **Pickup/return times fixed at 12:00 noon** (all dates stored as ISO with T12:00:00)
- **Prices are ex-VAT** throughout;
- **Currency: SEK** (Swedish kronor), all money stored in **cents** (öre)
- **Student pricing**: customers flagged `isStudent` get discounted rates
- **Deal pricing**: bulk discounts when qty >= `dealX` threshold
- **Gaffatejp** (gaffer tape) products are **purchases** not rentals — no multi-day billing
- **COUNTED** products track inventory and create allocations; **UNTRACKED** products don't
- **Allocations** only exist for APPROVED and OUT bookings
- **Payment methods**: CARD (requires deposit = 1-day rental cost) or INVOICE

## 2. Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Framework | Next.js (App Router) | 16.2.0 |
| Language | TypeScript (strict) | 5.5.4 |
| Database | SQLite via Prisma ORM | Prisma 7.5.0 |
| Styling | Tailwind CSS | 3.4.7 |
| Data fetching | SWR | 2.2.5 |
| Dates | date-fns | 3.6.0 |
| Icons | lucide-react | 0.545.0 |
| Validation | zod | 3.23.8 |
| IDs | nanoid | 5.0.7 |

**No authentication, no CI/CD, no Docker, no external services** (except optional SendGrid inbound webhook).

Path alias: `@/*` maps to project root.

## 3. Project Structure

```
app/
  page.tsx                           # Dashboard home
  layout.tsx                         # Root layout with metadata
  globals.css                        # Global styles

  bookings/
    page.tsx                         # Calendar view (CalendarClient)
    [id]/
      page.tsx                       # Booking review/approve/decline (server actions)
      BookingMetaClient.tsx          # Editable metadata (customer, dates, payment)
      EditableLinesClient.tsx        # Items list + catalog section
      fulfill/
        page.tsx                     # Fulfillment page
        FulfillmentLinesClient.tsx   # Live catalog with pricing
      pick/
        page.tsx                     # Mobile picking interface (MobilePickingClient)
        complete/page.tsx            # Picking confirmation
      return/
        page.tsx                     # Return & damage processing (ReturnClient)
    new/page.tsx                     # Create new booking
    incoming/page.tsx                # PENDING bookings list
    discarded/page.tsx               # DECLINED bookings list

  warehouse/page.tsx                 # Operations dashboard (ready to pick, overdue, active)
  customers/
    page.tsx                         # Customer database (CustomerManagementClient)
    sections/page.tsx                # Student union sections/committees
  inventory/
    page.tsx                         # Product & package management
    ui/InventoryClient.tsx           # Inventory UI with tabs
  damage-reports/page.tsx            # Damage tracking and repair status

  api/
    bookings/
      route.ts                       # POST: create booking
      [id]/
        route.ts                     # GET/PATCH/DELETE booking
        approve/route.ts             # POST: approve (checks availability, creates allocations)
        decline/route.ts             # POST: decline (removes allocations, updates stats)
        complete-picking/route.ts    # POST: mark OUT (creates accessories, additional lines)
        return/route.ts              # POST: process return (damage, qty tracking)
        meta/route.ts                # PATCH: update metadata
        lines/route.ts               # POST/PATCH/DELETE: manage line items
    customers/
      route.ts                       # GET (search) / POST (create/upsert)
      [id]/route.ts                  # GET/PATCH customer
      all/route.ts                   # GET all customers
    inventory/
      products/route.ts              # POST: create product
      products/[id]/route.ts         # PATCH/DELETE product
      packages/route.ts              # POST: create package
      packages/[id]/route.ts         # PATCH/DELETE package
    sections/route.ts                # GET/POST sections
    committees/route.ts              # GET/POST committees
    damage-records/
      [id]/repair-status/route.ts    # PUT: update repair status
    inbound/route.ts                 # POST: SendGrid email webhook
    ui/
      bookings/
        route.ts                     # GET: all bookings with availability
        [id]/route.ts                # GET: booking detail for UI
        calendar/route.ts            # GET: calendar events (?start=&end=)
        fulfillment/[id]/route.ts    # GET: fulfillment view data
      catalog/route.ts               # GET: products+packages with availability
      fulfillment/[id]/route.ts      # GET: fulfillment data (alt path)

components/
  SiteShell.tsx                      # Navigation wrapper (sticky header, hamburger menu)
  ConfirmButton.tsx                  # Destructive action confirmation dialog
  DateRangePicker.tsx                # Calendar-based date range picker (Sunday blocking)
  CustomerSearch.tsx                 # Debounced customer search with inline creation
  CustomerEditModal.tsx              # Customer edit form modal
  CustomerEditButton.tsx             # Edit button that opens modal
  CustomerHistoryModal.tsx           # Customer booking history
  CustomerManagementClient.tsx       # Full customer database UI
  SectionsCommitteesClient.tsx       # Student union section/committee management

lib/
  prisma.ts                          # Prisma singleton (global caching, graceful shutdown)
  pricing.ts                         # daysExclSundays(), lineSubtotal(), computeLinePrice()
  availability.ts                    # explodeBookingNeeds(), checkBookingAvailability(), rebuildAllocationsForBooking()
  constants.ts                       # BOOKING_SOURCES, STORAGE_UNITS, DEFAULT_VALUES, API_ERRORS, VALIDATION_LIMITS
  api-utils.ts                       # Response helpers, validators, date/string sanitizers
  customer-utils.ts                  # updateCustomerStats(), findOrCreateCustomer()
  date-format.ts                     # formatDateConsistent(), formatDateHuman(), formatDateRange()
  date.ts                            # toDate() — ISO to YYYY-MM-DD

prisma/
  schema.prisma                      # Full database schema (14 models, 3 enums)
  seed.ts                            # Demo seed data
  seed-from-products-json.ts         # Import from products.json (auto-detects kits)
  products.json                      # Product catalog from website source
  dev.db                             # SQLite database file
  migrations/                        # 19 migration files
```

## 4. Database Schema

### Enums
- **BookingStatus**: `PENDING | APPROVED | OUT | RETURNED | CANCELLED | DISCARDED`
- **ProductType**: `COUNTED | UNTRACKED`
- **PaymentMethod**: `CARD | INVOICE`

### Models

**Section** — Student union division
- `id`, `name` (unique), `description?`, `active`, timestamps
- Has many: Committee[], Customer[]

**Committee** — Group within a section
- `id`, `name`, `description?`, `email?` (unique, for auto-assignment), `active`, timestamps
- Belongs to: Section (via `sectionId`)
- Unique constraint: `[sectionId, name]`

**Customer** — Individual or organization
- `id`, `name`, `email` (unique), `phone?`, `isStudent`
- Stats: `totalBookings`, `totalRevenue` (cents), `lastBookingAt?`
- `notes?`, `preferredContact?` ('email'/'phone'/'sms')
- Belongs to: Section? (via `sectionId`), Committee? (via `committeeId`)
- Has many: Booking[]

**Category** — Product grouping
- `id`, `slug` (unique), `name`
- Examples: 'sound', 'lighting', 'bild', 'access'

**Product** — Individual rental item
- `id`, `sku` (unique), `name`, `type` (COUNTED/UNTRACKED), `active`
- Pricing: `defaultPrice?`, `studentPrice?`, `unit?` (default "dygn"), `dealX?`, `dealPrice?`, `studentDealPrice?`
- Inventory: `qtyOnHand?`, `storageUnit?` (Verkstan/Uthyrningen/Lilla/Buren)
- Belongs to: Category? (via `categoryId`)
- Has many: Allocation[], PackageItem[], Serial[], BookingLine[], ProductAlias[]
- Indexes: `[type]`, `[active]`, `[categoryId]`

**Package** — Bundled product set
- `id`, `sku` (unique), `name`, `active`
- Same pricing fields as Product
- Has many: PackageItem[], BookingLine[]

**PackageItem** — Product within a package
- `id`, `packageId`, `productId`, `qty` (default 1)

**ProductAlias** — Alternative SKU mapping
- `id`, `alias` (unique), `productId`

**Serial** — Individual item tracking (for high-value items)
- `id`, `productId`, `serialNo` (unique), `barcode?`, `status` (default "available")

**Booking** — Rental booking
- `id`, `status` (default PENDING), `source?`, `externalRef?`, `title?`
- Dates: `pickupAt?`, `returnAt?`
- `notesCustomer?`, `prepBufferMin?`, `postBufferMin?`
- Payment: `paymentMethod` (default INVOICE), `depositAmount?` (cents)
- Returns: `returnedAt?`, `totalDamageCost?` (cents)
- Belongs to: Customer? (via `customerId`)
- Has many: BookingLine[], Allocation[], DamageRecord[], BookingAccessory[]
- Indexes: `[status]`, `[pickupAt]`, `[returnAt]`, `[customerId]`

**BookingLine** — Item in a booking
- `id`, `bookingId`
- Links: `productId?`, `packageId?` (one or neither — free-text if neither)
- `rawLabel?`, `qty` (default 1), `unitPrice?`, `vatRate?`, `isMapped`
- Return tracking: `qtyReturned` (default 0), `returnedAt?`
- Damage: `isDamaged`, `damageNotes?`, `damageCost?` (cents)
- Has many: DamageRecord[]

**Allocation** — Stock reservation for a time window
- `id`, `productId`, `bookingId`, `qty`, `start`, `end`, timestamps
- Indexes: `[productId]`, `[bookingId]`, `[start, end]`

**DamageRecord** — Damage claim
- `id`, `bookingId`, `bookingLineId?`
- `damageType` ('lost'/'broken'/'worn'/'other')
- `description`, `costCents`
- `isProcessed` (legacy), `repairStatus` (default 'needs_assessment': 'needs_assessment'/'repairable'/'needs_repair'/'total_loss'/'repaired')
- `repairNotes?`, timestamps
- Indexes: `[bookingId]`, `[repairStatus]`

**BookingAccessory** — Tracked accessory (cables, adapters — not priced items)
- `id`, `bookingId`
- `accessoryId` (e.g. 'xlr', 'grendosa'), `name`, `variant?` (color)
- `qty`, `qtyPicked`, `qtyReturned`
- Indexes: `[bookingId]`, `[accessoryId]`

## 5. Key Business Logic (lib/)

### Pricing (`lib/pricing.ts`)
```
daysExclSundays(pickupISO, returnISO) → number
  - Calculates rental days excluding Sundays
  - Returns minimum 1
  - Uses loop for ≤7 days, math for larger ranges

lineSubtotal(qty, basePrice, dealX?, dealPrice?) → number
  - If qty < dealX or no deal: basePrice × qty
  - Otherwise: floor(qty/dealX) × dealPrice + (qty%dealX) × basePrice

computeLinePrice({ qty, isStudent, product?, pkg? }) → number
  - Selects student vs normal base price
  - Selects student vs normal deal price
  - Delegates to lineSubtotal()
```

### Availability (`lib/availability.ts`)
```
explodeBookingNeeds(bookingId) → Need[]
  - Flattens booking lines + package items into product-level needs
  - Only COUNTED products
  - Collapses duplicates by productId

checkBookingAvailability(bookingId) → { issues: [] }
  - For each need: onHand - overlapping allocations (excluding self) = available
  - Returns issues where available < needed

rebuildAllocationsForBooking(bookingId)
  - Idempotent: delete all → recreate from current lines
  - Only COUNTED products
  - Uses Prisma $transaction
```

### Customer Stats (`lib/customer-utils.ts`)
```
updateCustomerStats(customerId)
  - Recalculates totalBookings, totalRevenue, lastBookingAt
  - Only counts APPROVED/OUT/RETURNED bookings
  - Revenue = sum of (computeLinePrice × days) per line
  - Gaffatejp exception: no multi-day billing

findOrCreateCustomer(email, name?, phone?, isStudent?)
  - Upsert by email
```

### API Utilities (`lib/api-utils.ts`)
```
createErrorResponse(error, status, detail?)
createServerErrorResponse(detail?)
createSuccessResponse(data, status?)
createBadRequestResponse(error, detail?)
validateRequired(value, fieldName) → string | null
validatePositiveInteger(value, fieldName, max?) → string | null
parseDateString(dateStr) → { year, month, day }
createNoonISO(dateStr) → ISO string at 12:00
isSunday(dateStr) → boolean
sanitizeString(value, defaultValue?) → string
sanitizeOptionalString(value) → string | undefined
```

### Constants (`lib/constants.ts`)
```
BOOKING_SOURCES: sendgrid | manual | api
STORAGE_UNITS: Verkstan | Uthyrningen | Lilla | Buren
DEFAULT_VALUES: VAT_RATE=25, CURRENCY=SEK, REFRESH_INTERVAL=2000
API_ERRORS: server-error, bad-json, missing-item, bad-qty, insufficient-stock, etc.
VALIDATION_LIMITS: MAX_QTY=1000, MAX_LABEL_LENGTH=200, MAX_TITLE_LENGTH=100, MAX_NOTES_LENGTH=2000
```

## 6. Frontend Patterns

### State Management
- **No global state library** — no Redux, Zustand, or Context API
- **SWR** for all data fetching (auto-refresh, cache invalidation via `mutate()`)
- **useState** for local component state
- **Custom event broadcasting** for cross-component communication:
  - `booking-student-changed` — triggers price recalculation
  - `booking-dates-changed` — updates pricing displays
  - `booking-payment-changed` — updates deposit calculation
- **URL state** for some flags (e.g. `?force=1&warn=availability`)

### Data Fetching
- **Reads**: SWR with `fetcher = (url) => fetch(url).then(r => r.json())`
- **Mutations**: Native `fetch()` with JSON bodies
- **Server Actions**: Used in booking detail page for approve/decline/delete (`'use server'`)
- **Refresh pattern**: `router.refresh()` + SWR `mutate()` after mutations
- **Live updates**: Catalog refreshes every 2 seconds in fulfillment view

### UI Patterns
- All custom-styled with Tailwind CSS (no component library)
- Icons from lucide-react
- `ConfirmButton` wraps destructive actions with confirmation dialog
- `DateRangePicker` enforces Sunday blocking and range validation
- `CustomerSearch` uses debounced search (useRef for timeout) with inline customer creation
- Calendar has multi-view: day, 3-day, week, month
- Catalog has tabbed categories: All, Sound, Lighting, Bild, Accessories, Packages

### Response Format (API)
```json
{ "error": "error-code", "detail": "Human-readable detail" }  // errors
{ "ok": true, "data": { ... } }                                // success (some endpoints)
{ "id": "...", "status": "..." }                               // success (other endpoints)
```

## 7. Critical Design Decisions

These rules emerged from past bugs. **Do not violate them:**

1. **Never mix `include` and `select`** on the same Prisma relation — causes missing fields
2. **Always use `{ connect: { id } }`** for relations when creating BookingLine
3. **`rawLabel` is required** on BookingLine — auto-fill from product/package name
4. **Use `router.refresh()` + SWR `mutate()`** after mutations for consistency
5. **Use `ConfirmButton`** for all destructive actions
6. **Dates stored at noon** — `createNoonISO()` converts "YYYY-MM-DD" to ISO at 12:00
7. **Duplicate line items**: adding an existing product/package increments qty instead of creating a new line
8. **Allocations are rebuilt** (delete all + recreate) rather than incrementally updated
9. **Only COUNTED products** participate in availability checking and allocation
10. **Customer stats recalculated** on booking approve and decline

## 8. Current Status and TODO

### Working Features
- Full booking lifecycle (create → approve → pick → return)
- Calendar view with day/3-day/week/month
- Real-time pricing with student discounts and deal pricing
- Payment method integration (Card with deposit / Invoice)
- Mobile picking interface with package grouping and accessory tracking
- Return processing with damage tracking and cost calculation
- Customer database with booking history and stats
- Student union sections and committees
- Inventory management (products, packages, categories)
- Stock allocation and availability checking
- Email webhook (SendGrid inbound parsing)
- Advanced date picker with Sunday blocking

### Not Yet Implemented (Roadmap)
**High Priority:**
- Print picklist with contract on backside for customer signature
- Email booking creation tool (dummy page for easy email bookings)
- Invoice generation matching economy department format (invoices route through student union economy department, not direct to customers)

**Medium Priority:**
- Staff authentication and personal logins (track who made changes, who picked orders)
- Gaffatejp purchase-vs-rental handling in pricing (partially done in stats, not in main billing)

**Low Priority:**
- Analytics and reporting (revenue, equipment utilization, popular products)
- Digital hand scanner integration (requires storage reorganization + barcode system)
- Website inventory sync (real-time prices and stock on website)
- Event rigging planning tools (future goal — manage rigging logistics alongside rentals)

### Known Issues
- No authentication — app is open (planned for later phase)
- **Next.js 15+**: `params` and `searchParams` are now Promises in route handlers and page components — all dynamic routes already updated to `await params`
- **9 npm audit warnings** — all inside `@prisma/dev` (Prisma Studio's internal web server, `hono`/`lodash`). Zero impact on the running app; only relevant if running `npx prisma studio`. The only fix npm offers is to downgrade Prisma to 6.19.2. Tracked upstream — wait for a Prisma 7.x patch.

## 9. Development Setup

```bash
npm i                                    # Install dependencies
cp .env.example .env                     # DATABASE_URL="file:./dev.db"
npx prisma generate                      # Generate Prisma client
npx prisma migrate dev --name init       # Apply migrations (also runs prisma db seed automatically)
# If seeding didn't run automatically, seed manually in this order:
npm run seed:products                    # 1. Import products/packages from products.json (MUST run first)
npm run prisma:seed                      # 2. Seed demo bookings, customers, sections
npm run dev                              # Start at http://localhost:3000
```

### Useful Commands
```bash
npm run dev                # Start dev server
npm run build              # Production build
npx prisma studio          # Visual database browser
npx prisma migrate dev     # Apply new migrations (auto-seeds via prisma.seed in package.json)
npx prisma generate        # Regenerate client after schema changes
npx prisma db seed         # Re-seed without migrating (runs seed:products then prisma:seed)
```

## 10. API Reference (Quick)

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/bookings` | POST | Create booking |
| `/api/bookings/[id]` | GET/PATCH/DELETE | Booking CRUD |
| `/api/bookings/[id]/approve` | POST | Approve + create allocations |
| `/api/bookings/[id]/decline` | POST | Decline + remove allocations |
| `/api/bookings/[id]/complete-picking` | POST | Mark OUT + record accessories |
| `/api/bookings/[id]/return` | POST | Process return + damage |
| `/api/bookings/[id]/meta` | PATCH | Update title, dates, customer, payment |
| `/api/bookings/[id]/lines` | POST/PATCH/DELETE | Manage line items |
| `/api/customers` | GET/POST | Search / create customer |
| `/api/customers/[id]` | GET/PATCH | Customer detail / update |
| `/api/customers/all` | GET | All customers (no pagination) |
| `/api/inventory/products` | POST | Create product |
| `/api/inventory/products/[id]` | PATCH/DELETE | Update / delete product |
| `/api/inventory/packages` | POST | Create package |
| `/api/inventory/packages/[id]` | PATCH/DELETE | Update / delete package |
| `/api/sections` | GET/POST | Sections CRUD |
| `/api/committees` | GET/POST | Committees CRUD |
| `/api/damage-records/[id]/repair-status` | PUT | Update repair status |
| `/api/inbound` | POST | SendGrid email webhook |
| `/api/ui/catalog` | GET | Products + packages + availability |
| `/api/ui/bookings/[id]` | GET | Booking detail for UI |
| `/api/ui/bookings/calendar` | GET | Calendar events (?start=&end=) |
| `/api/ui/fulfillment/[id]` | GET | Fulfillment view data |

---

*This document is the single source of truth for development sessions. Update it when the codebase changes significantly.*
