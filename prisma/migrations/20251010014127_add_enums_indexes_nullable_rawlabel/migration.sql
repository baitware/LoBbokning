-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Booking" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "source" TEXT,
    "externalRef" TEXT,
    "title" TEXT,
    "pickupAt" DATETIME,
    "returnAt" DATETIME,
    "notesCustomer" TEXT,
    "prepBufferMin" INTEGER DEFAULT 0,
    "postBufferMin" INTEGER DEFAULT 0,
    "customerId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Booking_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Booking" ("createdAt", "customerId", "externalRef", "id", "notesCustomer", "pickupAt", "postBufferMin", "prepBufferMin", "returnAt", "source", "status", "title", "updatedAt") SELECT "createdAt", "customerId", "externalRef", "id", "notesCustomer", "pickupAt", "postBufferMin", "prepBufferMin", "returnAt", "source", "status", "title", "updatedAt" FROM "Booking";
DROP TABLE "Booking";
ALTER TABLE "new_Booking" RENAME TO "Booking";
CREATE INDEX "Booking_status_idx" ON "Booking"("status");
CREATE INDEX "Booking_pickupAt_idx" ON "Booking"("pickupAt");
CREATE INDEX "Booking_returnAt_idx" ON "Booking"("returnAt");
CREATE INDEX "Booking_customerId_idx" ON "Booking"("customerId");
CREATE TABLE "new_BookingLine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bookingId" TEXT NOT NULL,
    "productId" TEXT,
    "rawLabel" TEXT,
    "packageId" TEXT,
    "qty" INTEGER NOT NULL DEFAULT 1,
    "unitPrice" INTEGER,
    "vatRate" INTEGER,
    "isMapped" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "BookingLine_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "BookingLine_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "BookingLine_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "Package" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_BookingLine" ("bookingId", "id", "isMapped", "packageId", "productId", "qty", "rawLabel", "unitPrice", "vatRate") SELECT "bookingId", "id", "isMapped", "packageId", "productId", "qty", "rawLabel", "unitPrice", "vatRate" FROM "BookingLine";
DROP TABLE "BookingLine";
ALTER TABLE "new_BookingLine" RENAME TO "BookingLine";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Allocation_productId_idx" ON "Allocation"("productId");

-- CreateIndex
CREATE INDEX "Allocation_bookingId_idx" ON "Allocation"("bookingId");

-- CreateIndex
CREATE INDEX "Allocation_start_end_idx" ON "Allocation"("start", "end");

-- CreateIndex
CREATE INDEX "Product_type_idx" ON "Product"("type");

-- CreateIndex
CREATE INDEX "Product_active_idx" ON "Product"("active");

-- CreateIndex
CREATE INDEX "Product_categoryId_idx" ON "Product"("categoryId");
