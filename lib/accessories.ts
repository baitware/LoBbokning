export type AccessoryVariant = {
  id: string;
  label: string;
  colorHex?: string;
};

export type AccessoryDefinition = {
  id: string;
  name: string;
  variants: AccessoryVariant[];
};

export const ACCESSORY_DEFINITIONS: AccessoryDefinition[] = [
  {
    id: 'xlr',
    name: 'XLR',
    variants: [
      { id: 'yellow', label: 'Gul', colorHex: '#FCD34D' },
      { id: 'green', label: 'Grön', colorHex: '#34D399' },
      { id: 'red', label: 'Röd', colorHex: '#F87171' },
    ],
  },
  {
    id: '230v',
    name: '230V',
    variants: [
      { id: 'yellow', label: 'Gul', colorHex: '#FCD34D' },
      { id: 'green', label: 'Grön', colorHex: '#34D399' },
      { id: 'red', label: 'Röd', colorHex: '#F87171' },
    ],
  },
  { id: 'grendosa', name: 'Grendosa', variants: [] },
  { id: 'aux-rca', name: 'AUX→RCA', variants: [] },
  { id: 'aux-dxlr', name: 'AUX→Dubbel XLR', variants: [] },
  { id: 'monojack', name: 'Monoplugg', variants: [] },
];

export function normalizeAccessoryId(id?: string | null) {
  return (id || '').trim().toLowerCase();
}

export function findAccessoryDefinition(id: string) {
  const normalized = normalizeAccessoryId(id);
  return ACCESSORY_DEFINITIONS.find((def) => def.id === normalized);
}

export function getAccessoryDisplayName(id: string) {
  return findAccessoryDefinition(id)?.name || id.toUpperCase();
}

export function getAccessoryVariantLabel(id: string, variant?: string | null) {
  if (!variant) return null;
  const def = findAccessoryDefinition(id);
  return def?.variants.find((v) => v.id === variant)?.label || variant;
}
