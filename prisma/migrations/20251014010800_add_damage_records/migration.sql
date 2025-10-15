-- CreateTable
CREATE TABLE "DamageRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bookingId" TEXT NOT NULL,
    "bookingLineId" TEXT,
    "damageType" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "costCents" INTEGER NOT NULL,
    "isProcessed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DamageRecord_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DamageRecord_bookingLineId_fkey" FOREIGN KEY ("bookingLineId") REFERENCES "BookingLine" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "DamageRecord_bookingId_idx" ON "DamageRecord"("bookingId");

-- CreateIndex
CREATE INDEX "DamageRecord_isProcessed_idx" ON "DamageRecord"("isProcessed");
