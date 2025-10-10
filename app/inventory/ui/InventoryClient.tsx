'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ProductType } from '@prisma/client';
import ConfirmButton from '@/components/ConfirmButton';


type Cat = { id: string; name: string; slug: string };
type Prod = {
  id: string;
  name: string;
  sku: string;
  type: ProductType;
  qtyOnHand: number | null;
  defaultPrice?: number | null;
  studentPrice:number|null;
  storageUnit?: string | null;
  category?: Cat | null;
};
type Pkg = {
  id: string;
  name: string;
  sku?: string | null;
  defaultPrice?: number | null;
  studentPrice:number|null;
  items: { product: Prod; qty: number }[];
};

const STORAGE_OPTS = ['Verkstan', 'Uthyrningen', 'Lilla', 'Buren'] as const;

export default function InventoryClient({
  categories,
  products,
  packages,
}: {
  categories: Cat[];
  products: Prod[];
  packages: Pkg[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<'items' | 'packages'>('items');
  const [catTab, setCatTab] = useState<string>(categories[0]?.slug || 'uncategorized');
  const [q, setQ] = useState('');


  const byCat = useMemo(() => {
    const map: Record<string, Prod[]> = {};
    for (const p of products) {
      const key = p.category?.slug || 'uncategorized';
      (map[key] ||= []).push(p);
    }
    return map;
  }, [products]);

  const rowsAll = byCat[catTab] || [];
  const qNorm = q.trim().toLowerCase();
  const rowsFiltered = !qNorm
        ? rowsAll
        : rowsAll.filter((p) => {
            const name = (p.name || '').toLowerCase();
            const sku = (p.sku || '').toLowerCase();
            return name.includes(qNorm) || sku.includes(qNorm);
        });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Inventory</h1>
        <div className="flex gap-2">
          <button
            className={`px-3 py-2 rounded border ${tab === 'items' ? 'bg-gray-900 text-white' : 'bg-white'}`}
            onClick={() => setTab('items')}
          >
            Items
          </button>
          <button
            className={`px-3 py-2 rounded border ${tab === 'packages' ? 'bg-gray-900 text-white' : 'bg-white'}`}
            onClick={() => setTab('packages')}
          >
            Packages
          </button>
        </div>
      </div>

      {tab === 'items' && (
        <section className="bg-white rounded-xl shadow p-4">
          <div className="flex items-center justify-between mb-3 gap-3 flex-wrap">
            <div className="flex gap-2">
                {categories.map((c) => (
                <button
                    key={c.id}
                    className={`px-3 py-1.5 rounded border text-sm ${catTab === c.slug ? 'bg-blue-600 text-white' : 'bg-white'}`}
                    onClick={() => setCatTab(c.slug)}
                >
                    {c.name}
                </button>
                ))}
                <button
                className={`px-3 py-1.5 rounded border text-sm ${catTab === 'uncategorized' ? 'bg-blue-600 text-white' : 'bg-white'}`}
                onClick={() => setCatTab('uncategorized')}
                >
                Uncategorized
                </button>
            </div>

            {/* Search + Add */}
            <div className="flex items-center gap-2">
                <div className="relative">
                <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Search name or SKU…"
                    className="border rounded px-3 py-2 text-sm w-64 pr-8"
                />
                {q && (
                    <button
                    onClick={() => setQ('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 text-sm"
                    title="Clear"
                    >
                    ✕
                    </button>
                )}
                </div>
                <AddProductButton categories={categories} onDone={() => router.refresh()} />
            </div>
            </div>

        <ItemsTable
        rows={rowsFiltered}
        categories={categories}
        onDelete={async (id) => {
            await fetch(`/api/inventory/products/${id}`, { method: 'DELETE' });
            router.refresh();
        }}
        />

        </section>
      )}

      {tab === 'packages' && (
        <section className="bg-white rounded-xl shadow p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold">Packages</h2>
            <AddPackageButton products={products} onDone={() => router.refresh()} />
          </div>
          <PackagesTable
            rows={packages}
            products={products}
            onDelete={async (id) => {
              await fetch(`/api/inventory/packages/${id}`, { method: 'DELETE' });
              router.refresh();
            }}
          />
        </section>
      )}
    </div>
  );
}

/* ----------------- Items ----------------- */

function ItemsTable({
  rows,
  categories,
  onDelete,
}: {
  rows: Prod[];
  categories: Cat[];
  onDelete: (id: string) => void;
}) {
  const [edit, setEdit] = useState<null | Prod>(null);
  return (
    <>
      <div className="overflow-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500 border-b">
              <th className="py-2">Name</th>
              <th>SKU</th>
              <th>Normal</th>
              <th>Student</th>
              <th>Stock</th>
              <th>Storage</th>
              <th className="w-px"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className="border-b">
                <td className="py-2">{p.name}</td>
                <td>{p.sku}</td>
                <td>{p.defaultPrice ?? '—'}</td>
                <td>{p.studentPrice ?? '—'}</td>
                <td>{p.type === 'COUNTED' ? p.qtyOnHand : 'Not tracked'}</td>
                <td>{p.storageUnit || '—'}</td>
                <td className="text-right">
                  <button className="text-xs text-blue-600 hover:underline px-2 py-1" onClick={() => setEdit(p)}>
                    Edit
                  </button>
                  <ConfirmButton confirmText="Remove this product? If it’s in use, it will be soft-deleted (hidden)."
                    onConfirm={async ()=>{ await onDelete(p.id); }}>
                    <span className="text-xs text-red-600 hover:underline px-2 py-1 cursor-pointer">Remove</span>
                  </ConfirmButton>

                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="py-6 text-center text-gray-500">
                  No items in this category yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {edit && <EditProductModal product={edit} categories={categories} onClose={() => setEdit(null)} />}
    </>
  );
}

function EditProductModal({
  product,
  categories,
  onClose,
}: {
  product: Prod;
  categories: Cat[];
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(product.name);
  const [sku, setSku] = useState(product.sku);
  const [type, setType] = useState<ProductType>(product.type);
  const [normprice, setNormPrice] = useState<number | ''>(product.defaultPrice ?? '');
  const [studentprice, setStudentPrice] = useState<number | ''>(product.studentPrice ?? '');
  const [qty, setQty] = useState<number | ''>(product.qtyOnHand ?? (type === 'COUNTED' ? 0 : ''));
  const [categoryId, setCategoryId] = useState(product.category?.id || '');
  const [storageUnit, setStorageUnit] = useState<string>(product.storageUnit || '');

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    await fetch(`/api/inventory/products/${product.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        sku,
        type,
        categoryId,
        priceExVat: normprice === '' ? null : Number(normprice),
        studentPrice: studentprice === '' ? null : Number(studentprice),
        qtyOnHand: type === 'COUNTED' ? (qty === '' ? 0 : Number(qty)) : 0,
        storageUnit: storageUnit || null,
      }),
    });
    setBusy(false);
    onClose();
    location.reload();
  }

  return (
    <div className="fixed inset-0 z-50" onClick={() => !busy && onClose()}>
      <div className="absolute inset-0 bg-black/30" />
      <div
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow p-4 w-[680px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="font-semibold">Edit product</div>
          <button className="p-2 rounded hover:bg-gray-100" onClick={() => !busy && onClose()}>
            ✕
          </button>
        </div>
        <form onSubmit={save} className="grid grid-cols-3 gap-3">
          <div className="col-span-3">
            <label className="text-xs">Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="border rounded px-2 py-1 w-full"
            />
          </div>

          <div>
            <label className="text-xs">SKU</label>
            <input value={sku} onChange={(e) => setSku(e.target.value)} required className="border rounded px-2 py-1 w-full" />
          </div>

          <div>
            <label className="text-xs">Type</label>
            <select value={type} onChange={(e) => setType(e.target.value as ProductType)} className="border rounded px-2 py-1 w-full">
              <option value={ProductType.UNTRACKED}>UNTRACKED</option>
              <option value={ProductType.COUNTED}>COUNTED</option>
            </select>
          </div>

          <div>
            <label className="text-xs">Normal price</label>
            <input
              value={normprice}
              onChange={(e) => setNormPrice(e.target.value === '' ? '' : Number(e.target.value))}
              type="number"
              min="0"
              className="border rounded px-2 py-1 w-full"
            />
          </div>

          <div>
            <label className="text-xs">Student price</label>
            <input
              value={studentprice}
              onChange={(e) => setStudentPrice(e.target.value === '' ? '' : Number(e.target.value))}
              type="number"
              min="0"
              className="border rounded px-2 py-1 w-full"
            />
          </div>

          <div>
            <label className="text-xs">Category</label>
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="border rounded px-2 py-1 w-full">
              <option value="">—</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs">Storage</label>
            <select value={storageUnit} onChange={(e) => setStorageUnit(e.target.value)} className="border rounded px-2 py-1 w-full">
              <option value="">—</option>
              {STORAGE_OPTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {type === 'COUNTED' && (
            <div>
              <label className="text-xs">Quantity on hand</label>
              <input
                value={qty}
                onChange={(e) => setQty(e.target.value === '' ? '' : Number(e.target.value))}
                type="number"
                min="0"
                className="border rounded px-2 py-1 w-full"
              />
            </div>
          )}

          <div className="col-span-3 flex justify-end gap-2 mt-1">
            <button type="button" className="px-3 py-2 border rounded" onClick={() => !busy && onClose()}>
              Cancel
            </button>
            <button disabled={busy} className="px-3 py-2 bg-blue-600 text-white rounded">
              {busy ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AddProductButton({ categories, onDone }: { categories: Cat[]; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [type, setType] = useState<ProductType>(ProductType.UNTRACKED);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload: any = {
      name: String(fd.get('name') || '').trim(),
      sku: String(fd.get('sku') || '').trim(),
      type,
      categoryId: String(fd.get('categoryId') || ''),
      normPrice: Number(fd.get('normPrice') || '') || null,
      studentPrice: Number(fd.get('studentPrice') || '') || null,
      storageUnit: String(fd.get('storageUnit') || '') || null,
    };
    if (type === 'COUNTED') payload.qtyOnHand = Number(fd.get('qtyOnHand') || '0') || 0;

    setBusy(true);
    await fetch('/api/inventory/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    setBusy(false);
    setOpen(false);
    onDone();
  }

  return (
    <>
      <button className="px-3 py-2 bg-blue-600 text-white rounded" onClick={() => setOpen(true)}>
        Add product
      </button>
      {open && (
        <div className="fixed inset-0 z-50" onClick={() => !busy && setOpen(false)}>
          <div className="absolute inset-0 bg-black/30" />
          <div
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow p-4 w-[680px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="font-semibold">New product</div>
              <button className="p-2 rounded hover:bg-gray-100" onClick={() => !busy && setOpen(false)}>
                ✕
              </button>
            </div>
            <form onSubmit={submit} className="grid grid-cols-3 gap-3">
              <div className="col-span-3">
                <label className="text-xs">Name</label>
                <input name="name" required className="border rounded px-2 py-1 w-full" />
              </div>

              <div>
                <label className="text-xs">SKU</label>
                <input name="sku" required className="border rounded px-2 py-1 w-full" />
              </div>

              <div>
                <label className="text-xs">Type</label>
                <select value={type} onChange={(e) => setType(e.target.value as ProductType)} className="border rounded px-2 py-1 w-full">
                  <option value={ProductType.UNTRACKED}>UNTRACKED</option>
                  <option value={ProductType.COUNTED}>COUNTED</option>
                </select>
              </div>

              <div>
                <label className="text-xs">Normal Price</label>
                <input name="normPrice" type="number" min="0" className="border rounded px-2 py-1 w-full" />
              </div>

              <div>
                <label className="text-xs">Student Price</label>
                <input name="studentPrice" type="number" min="0" className="border rounded px-2 py-1 w-full" />
              </div>

              <div> 
                <label className="text-xs">Category</label>
                <select name="categoryId" className="border rounded px-2 py-1 w-full">
                  <option value="">—</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs">Storage</label>
                <select name="storageUnit" className="border rounded px-2 py-1 w-full">
                  <option value="">—</option>
                  {STORAGE_OPTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              {type === 'COUNTED' && (
                <div>
                  <label className="text-xs">Quantity on hand</label>
                  <input name="qtyOnHand" type="number" min="0" defaultValue={0} className="border rounded px-2 py-1 w-full" />
                </div>
              )}

              <div className="col-span-3 flex justify-end gap-2 mt-1">
                <button type="button" className="px-3 py-2 border rounded" onClick={() => !busy && setOpen(false)}>
                  Cancel
                </button>
                <button disabled={busy} className="px-3 py-2 bg-blue-600 text-white rounded">
                  {busy ? 'Saving…' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

/* ----------------- Packages ----------------- */

function PackagesTable({
  rows,
  products,
  onDelete,
}: {
  rows: Pkg[];
  products: Prod[];
  onDelete: (id: string) => void;
}) {
  const [edit, setEdit] = useState<null | Pkg>(null);
  return (
    <>
      <div className="overflow-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500 border-b">
              <th className="py-2">Name</th>
              <th>SKU</th>
              <th>Normal</th>
              <th>Student</th>
              <th>Items</th>
              <th className="w-px"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((pk) => (
              <tr key={pk.id} className="border-b align-top">
                <td className="py-2">{pk.name}</td>
                <td>{pk.sku || '—'}</td>
                <td>{pk.defaultPrice ?? '—'}</td>
                <td>{pk.studentPrice ?? '—'}</td>
                <td>
                  <ul className="list-disc ml-5">
                    {pk.items.map((it, idx) => (
                      <li key={idx}>
                        {it.product.name} × {it.qty}
                      </li>
                    ))}
                  </ul>
                </td>
                <td className="text-right">
                  <button className="text-xs text-blue-600 hover:underline px-2 py-1" onClick={() => setEdit(pk)}>
                    Edit
                  </button>
                  <ConfirmButton confirmText="Remove this package? If it’s in use, it will be soft-deleted (hidden)."
                    onConfirm={async ()=>{ await onDelete(pk.id); }}>
                    <span className="text-xs text-red-600 hover:underline px-2 py-1 cursor-pointer">Remove</span>
                  </ConfirmButton>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="py-6 text-center text-gray-500">
                  No packages yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {edit && <EditPackageModal pkg={edit} products={products} onClose={() => setEdit(null)} />}
    </>
  );
}

function EditPackageModal({ pkg, products, onClose }: { pkg: Pkg; products: Prod[]; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(pkg.name);
  const [sku, setSku] = useState(pkg.sku || '');
  const [price, setPrice] = useState<number | ''>(pkg.defaultPrice ?? '');
  const [rows, setRows] = useState(
    pkg.items.map((it, i) => ({
      id: `r${i}`,
      productId: it.product.id,
      qty: it.qty,
    })),
  );

  function addRow() {
    setRows((prev) => [...prev, { id: `r${prev.length}`, productId: '', qty: 1 }]);
  }
  function updateRow(i: number, patch: Partial<{ productId: string; qty: number }>) {
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }
  function removeRow(i: number) {
    setRows((prev) => prev.filter((_, idx) => idx !== i));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    await fetch(`/api/inventory/packages/${pkg.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        sku,
        priceExVat: price === '' ? null : Number(price),
        items: rows
          .filter((r) => r.productId && r.qty > 0)
          .map((r) => ({ productId: r.productId, qty: r.qty })),
      }),
    });
    setBusy(false);
    onClose();
    location.reload();
  }

  return (
    <div className="fixed inset-0 z-50" onClick={() => !busy && onClose()}>
      <div className="absolute inset-0 bg-black/30" />
      <div
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow p-4 w-[720px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="font-semibold">Edit package</div>
          <button className="p-2 rounded hover:bg-gray-100" onClick={() => !busy && onClose()}>
            ✕
          </button>
        </div>
        <form onSubmit={save} className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="text-xs">Name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} required className="border rounded px-2 py-1 w-full" />
            </div>
            <div>
              <label className="text-xs">SKU</label>
              <input value={sku} onChange={(e) => setSku(e.target.value)} className="border rounded px-2 py-1 w-full" />
            </div>
            <div>
              <label className="text-xs">Price </label>
              <input
                value={price}
                onChange={(e) => setPrice(e.target.value === '' ? '' : Number(e.target.value))}
                type="number"
                min="0"
                className="border rounded px-2 py-1 w-full"
              />
            </div>
          </div>

          <div className="border rounded-lg">
            <div className="flex items-center justify-between px-3 py-2 border-b">
              <div className="font-medium">Items</div>
              <button type="button" onClick={addRow} className="text-sm px-2 py-1 border rounded">
                + Add item
              </button>
            </div>
            <div className="p-3 space-y-2">
              {rows.map((r, i) => (
                <div key={r.id} className="grid grid-cols-12 gap-2 items-end">
                  <div className="col-span-9">
                    <label className="text-xs">Product</label>
                    <select
                      value={r.productId}
                      onChange={(e) => updateRow(i, { productId: e.target.value })}
                      className="border rounded px-2 py-1 w-full"
                    >
                      <option value="">—</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.sku})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="text-xs">Qty</label>
                    <input
                      type="number"
                      min={1}
                      value={r.qty}
                      onChange={(e) => updateRow(i, { qty: Number(e.target.value || '1') })}
                      className="border rounded px-2 py-1 w-full"
                    />
                  </div>
                  <div className="col-span-1 text-right">
                    <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => removeRow(i)}>
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" className="px-3 py-2 border rounded" onClick={() => !busy && onClose()}>
              Cancel
            </button>
            <button disabled={busy} className="px-3 py-2 bg-blue-600 text-white rounded">
              {busy ? 'Saving…' : 'Save package'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AddPackageButton({ products, onDone }: { products: Prod[]; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<{ id: string; productId: string; qty: number }[]>([
    { id: 'r0', productId: '', qty: 1 },
  ]);

  function addRow() {
    setRows((prev) => [...prev, { id: `r${prev.length}`, productId: '', qty: 1 }]);
  }
  function updateRow(i: number, patch: Partial<{ productId: string; qty: number }>) {
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }
  function removeRow(i: number) {
    setRows((prev) => prev.filter((_, idx) => idx !== i));
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      name: String(fd.get('name') || '').trim(),
      sku: String(fd.get('sku') || '').trim() || null,
      priceExVat: Number(fd.get('priceExVat') || '') || null,
      items: rows
        .filter((r) => r.productId && r.qty > 0)
        .map((r) => ({ productId: r.productId, qty: r.qty })),
    };
    if (!payload.name || payload.items.length === 0) return;
    setBusy(true);
    await fetch('/api/inventory/packages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    setBusy(false);
    setOpen(false);
    onDone();
  }

  return (
    <>
      <button className="px-3 py-2 bg-blue-600 text-white rounded" onClick={() => setOpen(true)}>
        Add package
      </button>
      {open && (
        <div className="fixed inset-0 z-50" onClick={() => !busy && setOpen(false)}>
          <div className="absolute inset-0 bg-black/30" />
          <div
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow p-4 w-[720px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="font-semibold">New package</div>
              <button className="p-2 rounded hover:bg-gray-100" onClick={() => !busy && setOpen(false)}>
                ✕
              </button>
            </div>
            <form onSubmit={submit} className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="text-xs">Name</label>
                  <input name="name" required className="border rounded px-2 py-1 w-full" />
                </div>
                <div>
                  <label className="text-xs">SKU</label>
                  <input name="sku" className="border rounded px-2 py-1 w-full" />
                </div>
                <div>
                  <label className="text-xs">Price </label>
                  <input name="priceExVat" type="number" min="0" className="border rounded px-2 py-1 w-full" />
                </div>
              </div>

              <div className="border rounded-lg">
                <div className="flex items-center justify-between px-3 py-2 border-b">
                  <div className="font-medium">Items</div>
                  <button type="button" onClick={addRow} className="text-sm px-2 py-1 border rounded">
                    + Add item
                  </button>
                </div>
                <div className="p-3 space-y-2">
                  {rows.map((r, i) => (
                    <div key={r.id} className="grid grid-cols-12 gap-2 items-end">
                      <div className="col-span-9">
                        <label className="text-xs">Product</label>
                        <select
                          value={r.productId}
                          onChange={(e) => updateRow(i, { productId: e.target.value })}
                          className="border rounded px-2 py-1 w-full"
                        >
                          <option value="">—</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.sku})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-2">
                        <label className="text-xs">Qty</label>
                        <input
                          type="number"
                          min={1}
                          value={r.qty}
                          onChange={(e) => updateRow(i, { qty: Number(e.target.value || '1') })}
                          className="border rounded px-2 py-1 w-full"
                        />
                      </div>
                      <div className="col-span-1 text-right">
                        <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => removeRow(i)}>
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button type="button" className="px-3 py-2 border rounded" onClick={() => !busy && setOpen(false)}>
                  Cancel
                </button>
                <button disabled={busy} className="px-3 py-2 bg-blue-600 text-white rounded">
                  {busy ? 'Saving…' : 'Save package'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
