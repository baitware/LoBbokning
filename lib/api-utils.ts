// lib/api-utils.ts
import { NextResponse } from 'next/server';
import { API_ERRORS } from './constants';

export function createErrorResponse(error: string, status: number = 400, detail?: string) {
  const response = { error, ...(detail && { detail }) };
  return NextResponse.json(response, { status });
}

export function createServerErrorResponse(detail?: string) {
  return createErrorResponse(API_ERRORS.SERVER_ERROR, 500, detail);
}

export function createSuccessResponse(data: Record<string, any>, status: number = 200) {
  return NextResponse.json(data, { status });
}

export function createBadRequestResponse(error: string, detail?: string) {
  return createErrorResponse(error, 400, detail);
}

// Standard validation helpers
export function validateRequired(value: unknown, fieldName: string): string | null {
  if (value === undefined || value === null || value === '') {
    return `${fieldName} is required`;
  }
  return null;
}

export function validatePositiveInteger(value: unknown, fieldName: string, max?: number): string | null {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1) {
    return `${fieldName} must be a positive integer`;
  }
  if (max && num > max) {
    return `${fieldName} must be less than or equal to ${max}`;
  }
  return null;
}

// Date/time utilities
export function parseDateString(dateStr: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateStr.split('-').map(Number);
  return { year: y, month: m ?? 1, day: d ?? 1 };
}

export function createNoonISO(dateStr: string): string {
  const { year, month, day } = parseDateString(dateStr);
  const dt = new Date(year, month - 1, day, 12, 0, 0, 0);
  return dt.toISOString();
}

export function isSunday(dateStr: string): boolean {
  const { year, month, day } = parseDateString(dateStr);
  const dt = new Date(year, month - 1, day);
  return dt.getDay() === 0;
}

// Common request parsing utilities
export function sanitizeString(value: unknown, defaultValue: string = ''): string {
  return (value?.toString() ?? defaultValue).trim();
}

export function sanitizeOptionalString(value: unknown): string | undefined {
  const trimmed = sanitizeString(value);
  return trimmed || undefined;
}