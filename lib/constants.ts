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
  REFRESH_INTERVAL: 2000,
  PREP_BUFFER_MIN: 0,
  POST_BUFFER_MIN: 0
} as const;

export const API_ERRORS = {
  SERVER_ERROR: 'server-error',
  BAD_JSON: 'bad-json',
  MISSING_CUSTOMER_EMAIL: 'missing-customer-email',
  MISSING_ITEM: 'missing-item',
  BAD_QTY: 'bad-qty',
  INSUFFICIENT_STOCK: 'insufficient-stock',
  INVALID_PICKUP_DATE: 'invalid-pickup-date',
  INVALID_RETURN_DATE: 'invalid-return-date',
  PICKUP_AFTER_RETURN: 'pickup-after-return',
  LABEL_TOO_LONG: 'label-too-long'
} as const;

export const VALIDATION_LIMITS = {
  MAX_QTY: 1000,
  MAX_LABEL_LENGTH: 200,
  MAX_TITLE_LENGTH: 100,
  MAX_NOTES_LENGTH: 2000
} as const;
