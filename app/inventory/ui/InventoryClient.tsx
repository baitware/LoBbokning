'use client';

import { useEffect, useMemo, useState } from 'react';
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
const TAB_STORAGE_KEY = 'inventory-tab';
const CAT_STORAGE_KEY = 'inventory-category';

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
  const [tab, setTab] = useState<'items' | 'packages'>(() => {
    if (typeof window === 'undefined') return 'items';
    const saved = window.localStorage.getItem(TAB_STORAGE_KEY);
    return saved === 'packages' ? 'packages' : 'items';
  });
  const [catTab, setCatTab] = useState<string>(() => {
    const fallback = categories[0]?.slug || 'uncategorized';
    if (typeof window === 'undefined') return fallback;
    const saved = window.localStorage.getItem(CAT_STORAGE_KEY);
    const isValid =
      !!saved &&
      (saved === 'uncategorized' || categories.some((cat) => cat.slug === saved));
    return isValid ? (saved as string) : fallback;
  });
  const [q, setQ] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(TAB_STORAGE_KEY, tab);
  }, [tab]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(CAT_STORAGE_KEY, catTab);
  }, [catTab]);

  useEffect(() => {
    const valid =
      catTab === 'uncategorized' || categories.some((cat) => cat.slug === catTab);
    if (!valid) {
      setCatTab(categories[0]?.slug || 'uncategorized');
    }
  }, [categories, catTab]);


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
      <section className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold tracking-tight text-gray-900">Inventory</h1>
          <div className="ml-auto flex flex-wrap gap-2 text-sm">
            <button
              onClick={() => setTab('items')}
              className={`inline-flex items-center rounded-full px-4 py-2 font-medium shadow-sm ${
                tab === 'items'
                  ? 'bg-blue-600 text-white'
                  : 'border border-gray-300 bg-white text-gray-700 hover:border-gray-400'
              }`}
            >
              Items
            </button>
            <button
              onClick={() => setTab('packages')}
              className={`inline-flex items-center rounded-full px-4 py-2 font-medium shadow-sm ${
                tab === 'packages'
                  ? 'bg-blue-600 text-white'
                  : 'border border-gray-300 bg-white text-gray-700 hover:border-gray-400'
              }`}
            >
              Packages
            </button>
          </div>
        </div>
        <p className="text-sm text-gray-500">
          Keep the catalog tidy with up-to-date products, pricing, and pre-built packages.
        </p>
      </section>

      {tab === 'items' && (
        <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setCatTab(c.slug)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                    catTab === c.slug
                      ? 'bg-blue-50 text-blue-700 border border-blue-200'
                      : 'border border-gray-200 text-gray-600 hover:border-gray-300'
                  }`}
                >
                  {c.name}
                </button>
              ))}
              <button
                onClick={() => setCatTab('uncategorized')}
                className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                  catTab === 'uncategorized'
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'border border-gray-200 text-gray-600 hover:border-gray-300'
                }`}
              >
                Uncategorized
              </button>
            </div>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-64">
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search name or SKU…"
                  className="w-full rounded-full border border-gray-200 bg-gray-50 px-4 py-2 text-sm text-gray-900 placeholder:text-gray-500 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
                {q && (
                  <button
                    onClick={() => setQ('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-500 hover:text-gray-700"
                    title="Clear"
                  >
                    Clear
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
        <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold text-gray-900">Packages</h2>
            <div className="ml-auto">
              <AddPackageButton products={products} onDone={() => router.refresh()} />
            </div>
          </div>
          <PackagesTable
            rows={packages}
            products={products}
            onDelete={async (id) => {
              await fetch(`/api/inventory/packages/${id}`, { method: 'DELETE' });
              router.refresh();
            }}
            onRefresh={() => router.refresh()}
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
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-100 text-sm">
          <thead className="bg-gray-50 text-xs font-medium uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-4 py-3 text-left">Name</th>
              <th className="px-4 py-3 text-left">SKU</th>
              <th className="px-4 py-3 text-left">Normal</th>
              <th className="px-4 py-3 text-left">Student</th>
              <th className="px-4 py-3 text-left">Stock</th>
              <th className="px-4 py-3 text-left">Storage</th>
              <th className="px-4 py-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50 text-gray-900">
            {rows.map((p) => (
              <tr key={p.id} className="transition hover:bg-gray-50">
                <td className="px-4 py-3">
                  <div className="font-medium text-gray-900">{p.name}</div>
                  <div className="text-xs text-gray-500">{p.category?.name || 'Uncategorized'}</div>
                </td>
                <td className="px-4 py-3 text-gray-600">{p.sku}</td>
                <td className="px-4 py-3 text-gray-600">{p.defaultPrice ?? '—'}</td>
                <td className="px-4 py-3 text-gray-600">{p.studentPrice ?? '—'}</td>
                <td className="px-4 py-3 text-gray-600">
                  {p.type === 'COUNTED' ? `${p.qtyOnHand ?? 0}` : <span className="text-xs text-gray-400">Not tracked</span>}
                </td>
                <td className="px-4 py-3 text-gray-600">{p.storageUnit || '—'}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      className="inline-flex items-center rounded-full border border-gray-300 px-3 py-1 text-xs font-medium text-gray-700 hover:border-gray-400"
                      onClick={() => setEdit(p)}
                    >
                      Edit
                    </button>
                    <ConfirmButton
                      confirmText="Remove this product? If it’s in use, it will be soft-deleted (hidden)."
                      onConfirm={async () => {
                        await onDelete(p.id);
                      }}
                    >
                      <span className="inline-flex items-center rounded-full border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:border-red-300 cursor-pointer">
                        Remove
                      </span>
                    </ConfirmButton>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-sm text-gray-500">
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
  const router = useRouter();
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
    router.refresh();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => !busy && onClose()}>
      <div
        className="w-full max-w-2xl rounded-2xl border border-gray-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">Edit product</h3>
          <button
            type="button"
            className="rounded-full p-2 text-gray-500 hover:bg-gray-100"
            onClick={() => !busy && onClose()}
          >
            ✕
          </button>
        </div>
        <form onSubmit={save} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="md:col-span-3">
            <label className="text-xs font-medium text-gray-600">Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-gray-600">SKU</label>
            <input
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              required
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-gray-600">Type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as ProductType)}
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            >
              <option value={ProductType.UNTRACKED}>UNTRACKED</option>
              <option value={ProductType.COUNTED}>COUNTED</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-gray-600">Normal price</label>
            <input
              value={normprice}
              onChange={(e) => setNormPrice(e.target.value === '' ? '' : Number(e.target.value))}
              type="number"
              min="0"
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-gray-600">Student price</label>
            <input
              value={studentprice}
              onChange={(e) => setStudentPrice(e.target.value === '' ? '' : Number(e.target.value))}
              type="number"
              min="0"
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-gray-600">Category</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            >
              <option value="">—</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-gray-600">Storage</label>
            <select
              value={storageUnit}
              onChange={(e) => setStorageUnit(e.target.value)}
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            >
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
              <label className="text-xs font-medium text-gray-600">Quantity on hand</label>
              <input
                value={qty}
                onChange={(e) => setQty(e.target.value === '' ? '' : Number(e.target.value))}
                type="number"
                min="0"
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
          )}

          <div className="md:col-span-3 flex justify-end gap-2">
            <button
              type="button"
              className="inline-flex items-center rounded-full border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:border-gray-400"
              onClick={() => !busy && onClose()}
            >
              Cancel
            </button>
            <button
              disabled={busy}
              className="inline-flex items-center rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
            >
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
      <button
        className="inline-flex items-center rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
        onClick={() => setOpen(true)}
      >
        Add product
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => !busy && setOpen(false)}>
          <div
            className="w-full max-w-2xl rounded-2xl border border-gray-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">New product</h3>
              <button
                className="rounded-full p-2 text-gray-500 hover:bg-gray-100"
                onClick={() => !busy && setOpen(false)}
                type="button"
              >
                ✕
              </button>
            </div>
            <form onSubmit={submit} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="md:col-span-3">
                <label className="text-xs font-medium text-gray-600">Name</label>
                <input
                  name="name"
                  required
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-gray-600">SKU</label>
                <input
                  name="sku"
                  required
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-gray-600">Type</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as ProductType)}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                >
                  <option value={ProductType.UNTRACKED}>UNTRACKED</option>
                  <option value={ProductType.COUNTED}>COUNTED</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-gray-600">Normal price</label>
                <input
                  name="normPrice"
                  type="number"
                  min="0"
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-gray-600">Student price</label>
                <input
                  name="studentPrice"
                  type="number"
                  min="0"
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div> 
                <label className="text-xs font-medium text-gray-600">Category</label>
                <select
                  name="categoryId"
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                >
                  <option value="">—</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-gray-600">Storage</label>
                <select
                  name="storageUnit"
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                >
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
                  <label className="text-xs font-medium text-gray-600">Quantity on hand</label>
                  <input
                    name="qtyOnHand"
                    type="number"
                    min="0"
                    defaultValue={0}
                    className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              )}

              <div className="md:col-span-3 flex justify-end gap-2">
                <button
                  type="button"
                  className="inline-flex items-center rounded-full border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:border-gray-400"
                  onClick={() => !busy && setOpen(false)}
                >
                  Cancel
                </button>
                <button
                  disabled={busy}
                  className="inline-flex items-center rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
                >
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
  onRefresh,
}: {
  rows: Pkg[];
  products: Prod[];
  onDelete: (id: string) => void;
  onRefresh: () => void;
}) {
  const [edit, setEdit] = useState<null | Pkg>(null);
  return (
    <>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-100 text-sm">
          <thead className="bg-gray-50 text-xs font-medium uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-4 py-3 text-left">Name</th>
              <th className="px-4 py-3 text-left">SKU</th>
              <th className="px-4 py-3 text-left">Normal</th>
              <th className="px-4 py-3 text-left">Student</th>
              <th className="px-4 py-3 text-left">Items</th>
              <th className="px-4 py-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50 text-gray-900">
            {rows.map((pk) => (
              <tr key={pk.id} className="align-top transition hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-900">{pk.name}</td>
                <td className="px-4 py-3 text-gray-600">{pk.sku || '—'}</td>
                <td className="px-4 py-3 text-gray-600">{pk.defaultPrice ?? '—'}</td>
                <td className="px-4 py-3 text-gray-600">{pk.studentPrice ?? '—'}</td>
                <td className="px-4 py-3 text-gray-600">
                  <ul className="list-disc space-y-1 pl-4 text-xs text-gray-500">
                    {pk.items.map((it, idx) => (
                      <li key={idx}>
                        {it.product.name} × {it.qty}
                      </li>
                    ))}
                  </ul>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      className="inline-flex items-center rounded-full border border-gray-300 px-3 py-1 text-xs font-medium text-gray-700 hover:border-gray-400"
                      onClick={() => setEdit(pk)}
                    >
                      Edit
                    </button>
                    <ConfirmButton
                      confirmText="Remove this package? If it’s in use, it will be soft-deleted (hidden)."
                      onConfirm={async () => {
                        await onDelete(pk.id);
                      }}
                    >
                      <span className="inline-flex items-center rounded-full border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:border-red-300 cursor-pointer">
                        Remove
                      </span>
                    </ConfirmButton>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-sm text-gray-500">
                  No packages yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {edit && (
        <EditPackageModal pkg={edit} products={products} onClose={() => setEdit(null)} onRefresh={onRefresh} />
      )}
    </>
  );
}

function EditPackageModal({
  pkg,
  products,
  onClose,
  onRefresh,
}: {
  pkg: Pkg;
  products: Prod[];
  onClose: () => void;
  onRefresh: () => void;
}) {
  const router = useRouter();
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
    onRefresh();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => !busy && onClose()}>
      <div
        className="w-full max-w-3xl rounded-2xl border border-gray-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">Edit package</h3>
          <button
            type="button"
            className="rounded-full p-2 text-gray-500 hover:bg-gray-100"
            onClick={() => !busy && onClose()}
          >
            ✕
          </button>
        </div>
        <form onSubmit={save} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="md:col-span-2">
              <label className="text-xs font-medium text-gray-600">Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600">SKU</label>
              <input
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600">Price</label>
              <input
                value={price}
                onChange={(e) => setPrice(e.target.value === '' ? '' : Number(e.target.value))}
                type="number"
                min="0"
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200">
            <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2">
              <div className="font-medium text-gray-900">Items</div>
              <button
                type="button"
                onClick={addRow}
                className="inline-flex items-center rounded-full border border-gray-300 px-3 py-1 text-xs font-medium text-gray-700 hover:border-gray-400"
              >
                + Add item
              </button>
            </div>
            <div className="space-y-3 p-4">
              {rows.map((r, i) => (
                <div key={r.id} className="grid grid-cols-12 gap-3">
                  <div className="col-span-9">
                    <label className="text-xs font-medium text-gray-600">Product</label>
                    <select
                      value={r.productId}
                      onChange={(e) => updateRow(i, { productId: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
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
                    <label className="text-xs font-medium text-gray-600">Qty</label>
                    <input
                      type="number"
                      min={1}
                      value={r.qty}
                      onChange={(e) => updateRow(i, { qty: Number(e.target.value || '1') })}
                      className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div className="col-span-1 flex items-end justify-end">
                    <button
                      type="button"
                      className="text-xs font-medium text-red-600 hover:text-red-700"
                      onClick={() => removeRow(i)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="inline-flex items-center rounded-full border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:border-gray-400"
              onClick={() => !busy && onClose()}
            >
              Cancel
            </button>
            <button
              disabled={busy}
              className="inline-flex items-center rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
            >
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
      <button
        className="inline-flex items-center rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
        onClick={() => setOpen(true)}
      >
        Add package
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => !busy && setOpen(false)}>
          <div
            className="w-full max-w-3xl rounded-2xl border border-gray-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">New package</h3>
              <button
                className="rounded-full p-2 text-gray-500 hover:bg-gray-100"
                onClick={() => !busy && setOpen(false)}
                type="button"
              >
                ✕
              </button>
            </div>
            <form onSubmit={submit} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="md:col-span-2">
                  <label className="text-xs font-medium text-gray-600">Name</label>
                  <input
                    name="name"
                    required
                    className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600">SKU</label>
                  <input
                    name="sku"
                    className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600">Price</label>
                  <input
                    name="priceExVat"
                    type="number"
                    min="0"
                    className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-gray-200">
                <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2">
                  <div className="font-medium text-gray-900">Items</div>
                  <button
                    type="button"
                    onClick={addRow}
                    className="inline-flex items-center rounded-full border border-gray-300 px-3 py-1 text-xs font-medium text-gray-700 hover:border-gray-400"
                  >
                    + Add item
                  </button>
                </div>
                <div className="space-y-3 p-4">
                  {rows.map((r, i) => (
                    <div key={r.id} className="grid grid-cols-12 gap-3">
                      <div className="col-span-9">
                        <label className="text-xs font-medium text-gray-600">Product</label>
                        <select
                          value={r.productId}
                          onChange={(e) => updateRow(i, { productId: e.target.value })}
                          className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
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
                        <label className="text-xs font-medium text-gray-600">Qty</label>
                        <input
                          type="number"
                          min={1}
                          value={r.qty}
                          onChange={(e) => updateRow(i, { qty: Number(e.target.value || '1') })}
                          className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                        />
                      </div>
                      <div className="col-span-1 flex items-end justify-end">
                        <button
                          type="button"
                          className="text-xs font-medium text-red-600 hover:text-red-700"
                          onClick={() => removeRow(i)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  className="inline-flex items-center rounded-full border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:border-gray-400"
                  onClick={() => !busy && setOpen(false)}
                >
                  Cancel
                </button>
                <button
                  disabled={busy}
                  className="inline-flex items-center rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
                >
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
