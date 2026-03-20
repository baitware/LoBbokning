// lib/constants.ts

export const BOOKING_SOURCES = {
  SENDGRID: 'sendgrid',
  MANUAL: 'manual',
  API: 'api'
} as const;

export const STORAGE_UNITS = {
  VERKSTAN: 'Verkstan',
  UTHYRNINGEN: 'Uthyrningen',
  LILLA: 'Lilla',
  BUREN: 'Buren'
} as const;

export const DEFAULT_VALUES = {
  VAT_RATE: 25,
  CURRENCY: 'SEK',
  REFRESH_INTERVAL: 8000,
  PREP_BUFFER_MIN: 0,
  POST_BUFFER_MIN: 0
} as const;

export const API_ERRORS = {
  SERVER_ERROR: 'server-error',
  BAD_JSON: 'bad-json',
  MISSING_ITEM: 'missing-item',
  BAD_QTY: 'bad-qty',
  INSUFFICIENT_STOCK: 'insufficient-stock',
  INVALID_PICKUP_DATE: 'invalid-pickup-date',
  INVALID_RETURN_DATE: 'invalid-return-date',
  PICKUP_AFTER_RETURN: 'pickup-after-return',
  LABEL_TOO_LONG: 'label-too-long'
} as const;

export const STATUS_CLASSES: Record<string, string> = {
  PENDING:   'bg-yellow-100 text-yellow-800',
  APPROVED:  'bg-blue-100 text-blue-800',
  OUT:       'bg-green-100 text-green-800',
  RETURNED:  'bg-gray-100 text-gray-700',
  CANCELLED: 'bg-gray-100 text-gray-700',
  DISCARDED: 'bg-red-100 text-red-700',
};

export const REPAIR_STATUSES = [
  'needs_assessment',
  'repairable',
  'needs_repair',
  'total_loss',
  'repaired',
] as const;

export const VALIDATION_LIMITS = {
  MAX_QTY: 1000,
  MAX_LABEL_LENGTH: 200,
  MAX_TITLE_LENGTH: 100,
  MAX_NOTES_LENGTH: 2000
} as const;