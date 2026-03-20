---
name: lob-ui
description: Use this skill whenever building or revamping UI components and pages for the LoBbokning AV rental system. Ensures consistent, utilitarian, staff-facing design that avoids consumer/SaaS aesthetics. Apply when the user asks to redesign, clean up, or build any frontend component or page.
---

# LoB UI Design Skill

This is a **staff-facing operational tool** for an AV equipment rental organization. The users are committee members and technicians managing equipment logistics — not consumers. Design accordingly.

## Guiding Principle

> Practical over pretty. Information density over whitespace. Clarity over delight.

This is closer to an internal admin dashboard or a warehouse management system than a SaaS product. Think along the lines of GitHub's issue tracker, Linear's list views, or a well-designed ERP interface — functional, dense, fast to scan.

**Explicitly avoid:**
- Consumer/landing-page aesthetics (hero sections, large padding, marketing copy)
- Animations and transitions (except instant feedback like loading spinners)
- Decorative gradients, shadows heavier than `shadow-sm`, backdrop blur effects
- Overuse of rounded corners (prefer `rounded` or `rounded-md`, not `rounded-2xl`)
- Cards for everything — prefer tables and structured lists for tabular data
- Pastel color schemes, purple/pink accents, "vibecoded" color choices
- Emoji in UI chrome (only acceptable in user-generated content)
- Generic AI output: spacing that's too generous, headers that are too large, everything center-aligned

---

## Tech Stack

- **Framework**: Next.js 14 App Router, React 18, TypeScript (strict)
- **Styling**: Tailwind CSS v3 — utility classes only, no custom CSS unless unavoidable
- **Icons**: `lucide-react` — already installed, use consistently
- **Data fetching**: SWR for client components; use `router.refresh()` after mutations
- **No animation library** — avoid adding Framer Motion or similar

---

## Color System

Stick to these Tailwind color roles. Do not introduce new palette colors.

| Role | Tailwind | Usage |
|------|----------|-------|
| Page background | `bg-gray-50` | Root page background |
| Surface | `bg-white` | Cards, panels, modals |
| Border | `border-gray-200` | Dividers, input borders |
| Text primary | `text-gray-900` | Headings, important values |
| Text secondary | `text-gray-500` | Labels, metadata, timestamps |
| Text muted | `text-gray-400` | Placeholders, disabled |
| Brand accent | `text-blue-600` / `bg-blue-600` | Primary actions, links |
| Success | `text-green-700` / `bg-green-100` | Status OUT, confirmations |
| Warning | `text-yellow-700` / `bg-yellow-100` | Status PENDING, caution |
| Danger | `text-red-600` / `bg-red-100` | Destructive actions, errors |
| Neutral badge | `text-gray-600` / `bg-gray-100` | RETURNED, CANCELLED, inactive |

---

## Status Badges

Always use this exact pattern for `BookingStatus` and boolean flags:

```tsx
const STATUS_CLASSES: Record<string, string> = {
  PENDING:   'bg-yellow-100 text-yellow-800',
  APPROVED:  'bg-blue-100 text-blue-800',
  OUT:       'bg-green-100 text-green-800',
  RETURNED:  'bg-gray-100 text-gray-700',
  CANCELLED: 'bg-gray-100 text-gray-700',
  DISCARDED: 'bg-red-100 text-red-700',
};

<span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${STATUS_CLASSES[status]}`}>
  {status}
</span>
```

Use `rounded` (not `rounded-full`) for status badges — pill shapes are a consumer pattern.

---

## Component Patterns

### Button

Three variants, two sizes. Always use one of these — do not write ad-hoc button styles.

```tsx
// Primary — blue, for the main action on a surface
<button className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-sm font-medium rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed">

// Secondary — bordered, for secondary actions
<button className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 text-gray-700 text-sm font-medium rounded hover:bg-gray-50 disabled:opacity-50">

// Danger — red, for destructive actions (always wrap with ConfirmButton)
<button className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white text-sm font-medium rounded hover:bg-red-700 disabled:opacity-50">

// Small variant — subtract one padding unit: px-2 py-1 text-xs
// Large variant — add one padding unit: px-4 py-2 text-base (use sparingly)
```

### Card / Section Panel

```tsx
<div className="bg-white border border-gray-200 rounded-md">
  <div className="px-4 py-3 border-b border-gray-200">
    <h2 className="text-sm font-semibold text-gray-900">Section Title</h2>
  </div>
  <div className="p-4 space-y-3">
    {/* content */}
  </div>
</div>
```

Use `border border-gray-200` instead of `shadow`. Shadows add visual noise in dense layouts.

### Form Field

```tsx
<div className="space-y-1">
  <label className="block text-xs font-medium text-gray-600 uppercase tracking-wide">
    Field Label
  </label>
  <input
    className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
  />
  {error && <p className="text-xs text-red-600">{error}</p>}
</div>
```

Labels are small, uppercase, tracked — they recede and let content breathe. Consistent `focus:ring-1` (not `ring-2`) throughout.

### Table

```tsx
<div className="overflow-x-auto">
  <table className="min-w-full text-sm">
    <thead>
      <tr className="border-b border-gray-200 bg-gray-50">
        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
          Column
        </th>
      </tr>
    </thead>
    <tbody className="divide-y divide-gray-100">
      <tr className="hover:bg-gray-50">
        <td className="px-3 py-2 text-gray-900">Value</td>
      </tr>
    </tbody>
  </table>
</div>
```

Use `divide-gray-100` (lighter than 200) for row separators — keeps tables airy without heavy lines.

### Modal

```tsx
{/* Overlay */}
<div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
  {/* Dialog */}
  <div className="bg-white border border-gray-200 rounded-md shadow-md w-full max-w-md max-h-[90vh] flex flex-col">
    {/* Header */}
    <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
      <h2 className="text-sm font-semibold text-gray-900">Modal Title</h2>
      <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
        <X size={16} />
      </button>
    </div>
    {/* Body */}
    <div className="p-4 overflow-y-auto flex-1 space-y-4">
      {/* content */}
    </div>
    {/* Footer */}
    <div className="flex justify-end gap-2 px-4 py-3 border-t border-gray-200 bg-gray-50">
      <button className="...secondary...">Cancel</button>
      <button className="...primary...">Confirm</button>
    </div>
  </div>
</div>
```

### Alert / Inline Message

```tsx
// Error
<div className="flex gap-2 items-start p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
  <AlertCircle size={15} className="mt-0.5 shrink-0" />
  <span>{message}</span>
</div>

// Warning
<div className="flex gap-2 items-start p-3 bg-yellow-50 border border-yellow-200 rounded text-sm text-yellow-700">

// Info
<div className="flex gap-2 items-start p-3 bg-blue-50 border border-blue-200 rounded text-sm text-blue-700">
```

---

## Page Layout

```tsx
// Standard page wrapper
<div className="min-h-screen bg-gray-50">
  <div className="max-w-6xl mx-auto px-4 py-6 space-y-4">

    {/* Page header — keep compact */}
    <div className="flex items-center justify-between">
      <div>
        <h1 className="text-lg font-semibold text-gray-900">Page Title</h1>
        <p className="text-sm text-gray-500">Brief description</p>
      </div>
      <div className="flex gap-2">
        {/* Primary action button(s) */}
      </div>
    </div>

    {/* Content panels */}
    {/* ... */}

  </div>
</div>
```

Keep `h1` at `text-lg` — not `text-2xl` or `text-3xl`. This is an operational tool, not a marketing page.

---

## Typography

- **Headings**: `text-lg font-semibold` (page), `text-sm font-semibold` (section)
- **Body / table content**: `text-sm text-gray-900`
- **Labels / metadata**: `text-xs text-gray-500` or `text-xs font-medium text-gray-600 uppercase tracking-wide`
- **Monospace** (SKUs, IDs, codes): `font-mono text-xs text-gray-700`
- No system font changes — Next.js default sans-serif stack is fine for an internal tool

---

## Information Density

Prefer **dense layouts** over spacious ones:
- Row height in tables: `py-2` (not `py-4`)
- Card padding: `p-4` (not `p-6` or `p-8`)
- Gaps between form fields: `space-y-3` (not `space-y-6`)
- Prioritize fitting relevant data above the fold
- Use `text-xs` for secondary info (timestamps, IDs, counts) to maintain hierarchy without wasting space

---

## Icons

Use `lucide-react` throughout. Import only what you use.

```tsx
import { Plus, Trash2, Edit2, ChevronDown, X, AlertCircle, Check, Clock } from 'lucide-react'
```

- Standard icon size: `size={16}` (inline with text) or `size={14}` (inside buttons)
- Always pair with a text label unless the icon is universally unambiguous (X for close)
- Do not use icon-only buttons for actions beyond close/dismiss

---

## Mobile Picking Pages

`/bookings/[id]/pick` and similar mobile-optimized pages have different requirements:
- Larger tap targets (`py-3`, `px-4`)
- Larger text (`text-base`) for glanceable reading in warehouse conditions
- High-contrast status indicators
- Minimal chrome — hide nav, focus on the task

These pages are the **exception** to the density rule. Still no animations.

---

## What to Fix When Revamping

When touching existing components, fix these known inconsistencies:
1. Standardize button padding to `px-3 py-1.5` (sm) or `px-4 py-2` (md) — never mix
2. Replace `bg-black bg-opacity-50` with `bg-black/40` (same effect, modern syntax)
3. Replace `shadow-xl` / `shadow-lg` on panels with `border border-gray-200 shadow-sm`
4. Normalize focus rings to `focus:ring-1 focus:ring-blue-500 focus:border-blue-500`
5. Replace emoji in navigation/headers with lucide-react icons
6. Standardize modal `rounded-md` (not `rounded-lg` or `rounded-xl`)
7. Labels: all form labels → `text-xs font-medium text-gray-600 uppercase tracking-wide`
8. Remove `backdrop-blur` from the sticky header — unnecessary visual effect
