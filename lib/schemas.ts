import { z } from 'zod';

// ── Inventory ─────────────────────────────────────────────────────────────────

const priceField = z.number().int().nonnegative().nullable().optional();
const nonNegInt   = z.number().int().nonnegative();

export const CreateProductSchema = z.object({
  name:         z.string().min(1),
  sku:          z.string().min(1).regex(/^[A-Za-z0-9_-]+$/, 'SKU must be alphanumeric'),
  type:         z.enum(['COUNTED', 'UNTRACKED']),
  categoryId:   z.string().optional().nullable(),
  normPrice:    priceField,
  studentPrice: priceField,
  qtyOnHand:    nonNegInt.optional(),
  storageUnit:  z.string().optional().nullable(),
  isPurchase:   z.boolean().optional(),
});

export const UpdateProductSchema = z.object({
  name:         z.string().min(1).optional(),
  sku:          z.string().min(1).regex(/^[A-Za-z0-9_-]+$/, 'SKU must be alphanumeric').optional(),
  type:         z.enum(['COUNTED', 'UNTRACKED']).optional(),
  categoryId:   z.string().optional().nullable(),
  priceExVat:   priceField,
  studentPrice: priceField,
  qtyOnHand:    nonNegInt.optional(),
  storageUnit:  z.string().optional().nullable(),
  isPurchase:   z.boolean().optional(),
});

const PackageItemSchema = z.object({
  productId: z.string().min(1),
  qty:       nonNegInt.default(1),
});

export const CreatePackageSchema = z.object({
  name:       z.string().min(1),
  sku:        z.string().regex(/^[A-Za-z0-9_-]+$/, 'SKU must be alphanumeric').optional().nullable(),
  priceExVat: priceField,
  items:      z.array(PackageItemSchema).min(1),
});

export const UpdatePackageSchema = z.object({
  name:       z.string().min(1).optional(),
  sku:        z.string().regex(/^[A-Za-z0-9_-]+$/, 'SKU must be alphanumeric').optional().nullable(),
  priceExVat: priceField,
  items:      z.array(PackageItemSchema).optional(),
});

// ── Customers ─────────────────────────────────────────────────────────────────

export const CreateCustomerSchema = z.object({
  email:       z.string().email(),
  name:        z.string().min(1).optional(),
  phone:       z.string().optional().nullable(),
  isStudent:   z.boolean().optional(),
  sectionId:   z.string().optional().nullable(),
  committeeId: z.string().optional().nullable(),
});

// ── Helper ────────────────────────────────────────────────────────────────────

/** Parse body with a zod schema, returning a 400 NextResponse on failure. */
export function parseBody<T>(
  schema: z.ZodSchema<T>,
  data: unknown
): { ok: true; data: T } | { ok: false; response: Response } {
  const result = schema.safeParse(data);
  if (!result.success) {
    const { Response } = globalThis;
    return {
      ok: false,
      response: new Response(
        JSON.stringify({ error: 'validation-error', issues: result.error.issues }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      ),
    };
  }
  return { ok: true, data: result.data };
}
