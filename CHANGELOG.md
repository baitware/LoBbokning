# Changelog - Recent Updates

## 2025-10-10: Additional Bug Fixes

### 5. ✅ Fixed Stock Column Not Auto-Updating
**Files Modified:**
- `app/api/ui/catalog/route.ts`

**Problem:**
The stock column in the catalog wasn't reflecting the items currently in the booking's item list. It only showed stock based on allocations (approved/out bookings), so pending bookings didn't show reduced availability as items were added.

**Solution:**
Modified the catalog API to calculate current booking needs from lines and subtract them from availability:

```typescript
// Calculate needs from current booking lines
const currentBookingNeeds: Record<string, number> = {};
for (const line of booking.lines) {
  if (line.product?.type === 'COUNTED') {
    currentBookingNeeds[product.id] += line.qty;
  }
  // Also handle package items
}

// Subtract from availability
const totalTaken = takenByAllocations + takenByCurrentBooking;
availabilityByProduct[id] = Math.max(onHand - totalTaken, 0);
```

**Benefits:**
- Live stock updates as you add/remove items in the same booking
- Works with the 2-second auto-refresh
- Prevents overbooking by showing accurate availability
- Handles both products and package items

---

### 6. ✅ Inventory Tab Persistence
**Files Modified:**
- `app/inventory/ui/InventoryClient.tsx`

**Problem:**
When editing or adding products/packages in the Inventory page, closing the modal would send you back to the first tab (Items tab, first category) instead of staying on the current tab.

**Solution:**
- Replaced `location.reload()` with proper state management
- Added `onDone` callback prop to `ItemsTable` and `PackagesTable`
- Edit modals now call `onClose()` which triggers `onDone()` which calls `router.refresh()`
- State (`tab`, `catTab`, `q`) is preserved across refreshes

**Implementation:**
```typescript
// Added refreshData function
const refreshData = () => {
  router.refresh(); // Only refreshes server data, keeps client state
};

// Pass to tables
<ItemsTable onDone={refreshData} />
<PackagesTable onDone={refreshData} />

// In modals
onClose={() => { 
  setEdit(null); 
  onDone(); // Refresh without state reset
}}
```

**User Experience:**
- Stay on current tab after editing
- Search query persists
- Category selection persists
- Much better UX for managing inventory

---

## 2025-10-10: Four Major Improvements

### 1. ✅ Added Search Bar to Catalog Section
**Files Modified:**
- `app/bookings/[id]/fulfill/FulfillmentLinesClient.tsx`
- `app/bookings/[id]/EditableLinesClient.tsx`

**Changes:**
- Added search input field with clear button (✕) to catalog section
- Search filters products by name or SKU (case-insensitive)
- Works alongside category tabs (All/Sound/Lighting/Bild/Accessories/Packages)
- Live filtering as user types
- Maintains existing functionality with improved UX

**Usage:**
- Users can now quickly find products by typing name or SKU
- Search bar positioned above category tabs
- Clear button appears when search has text

---

### 2. ✅ Increment Quantity for Duplicate Items
**Files Modified:**
- `app/api/bookings/[id]/lines/route.ts`

**Changes:**
- When adding a product/package that's already in the booking, the system now increments the quantity instead of creating a duplicate line
- Checks existing lines before creating new ones
- Maintains stock allocation integrity
- Returns `{ updated: true }` flag when quantity is incremented

**Logic:**
```typescript
// Check if product/package already exists
const existing = await prisma.bookingLine.findFirst({
  where: { bookingId, productId OR packageId }
});

if (existing) {
  // Update qty instead of creating new line
  await prisma.bookingLine.update({
    where: { id: existing.id },
    data: { qty: existing.qty + qty }
  });
}
```

**Benefits:**
- Cleaner booking lines (no duplicates)
- Easier quantity management
- Better UX - matches expected behavior

---

### 3. ✅ Prevent Sunday Pickup/Return Dates
**Files Modified:**
- `app/bookings/[id]/BookingMetaClient.tsx`
- `app/api/bookings/[id]/meta/route.ts` (already had server-side validation)

**Changes:**
- Added client-side validation to prevent Sunday date selection
- Shows error message: "Pickup/return cannot be on Sundays. Closed Sundays."
- Validates dates immediately when user changes pickup or return date
- Blocks form submission if Sunday is selected
- Server-side validation already existed, now has matching client-side UX

**Implementation:**
```typescript
function isSunday(dateStr: string): boolean {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getDay() === 0; // 0 = Sunday
}

// In set() function
if ((k === 'pickupDate' || k === 'returnDate') && isSunday(v)) {
  setErr('Pickup/return cannot be on Sundays. Closed Sundays.');
  return;
}
```

**User Experience:**
- Immediate feedback when selecting Sunday
- Error clears when valid date is selected
- Consistent with business rule: closed Sundays

---

### 4. ✅ Auto-Detect Kits as Packages in Seed Script
**Files Modified:**
- `prisma/seed-from-products-json.ts`

**Changes:**
- Added `isKitOrPackage()` function to detect items with "kit" or "paket" in name
- Items from any category (Sound/Lighting/Bild/Accessories) containing "kit" are now treated as packages
- Creates separate array `kitItems[]` during product seeding
- Processes kit items as packages after regular package seeding
- Attempts to match package contents from description HTML
- SKU prefix: `KIT-{id}` for auto-detected kits vs `PKG-{id}` for explicit packages

**Detection Logic:**
```typescript
function isKitOrPackage(name: string): boolean {
  const n = name.toLowerCase();
  return n.includes('kit') || n.includes('paket');
}
```

**Process Flow:**
1. During product seeding, check each item name
2. If contains "kit" → add to `kitItems[]` array (skip product creation)
3. After processing all products, process `kitItems[]` as packages
4. Parse description HTML to extract package contents
5. Match product names to create `PackageItem` relations

**Benefits:**
- Automatic classification of kits without manual category assignment
- Consistent treatment across all categories
- Better data modeling (kits ARE packages, not products)
- Supports existing "paket" category plus auto-detection
- Console logs show count: `✅ Seeded ... + {N} kits`

**Example:**
- "Streaming Kit" in Sound category → becomes Package
- "Lighting Kit Professional" in Lighting → becomes Package
- Regular products without "kit" → remain as Products

---

## Additional Notes

### Stock Updates
The catalog already refreshes every 2 seconds (`refreshInterval: 2000`) to show live stock availability while editing bookings. Combined with the SWR cache mutations after add/update/delete operations, users see real-time stock changes.

### Testing Checklist
- [ ] Search bar filters products correctly
- [ ] Adding duplicate items increments quantity
- [ ] Cannot select Sunday for pickup/return dates
- [ ] Kits auto-detected and created as packages when seeding
- [ ] Stock levels update live in catalog

---

## Files Changed Summary
1. `app/bookings/[id]/fulfill/FulfillmentLinesClient.tsx` - Search bar + filtered products
2. `app/bookings/[id]/EditableLinesClient.tsx` - Search bar + filtered products
3. `app/api/bookings/[id]/lines/route.ts` - Duplicate detection logic
4. `app/bookings/[id]/BookingMetaClient.tsx` - Sunday validation
5. `prisma/seed-from-products-json.ts` - Kit auto-detection

---

*Generated: 2025-10-10*
