/**
 * Date formatting utilities to prevent hydration errors
 */

/**
 * Format date consistently on both server and client
 * Returns YYYY-MM-DD format to avoid locale-specific differences
 */
export function formatDateConsistent(date: string | Date | null): string {
  if (!date) return '—';
  
  const d = typeof date === 'string' ? new Date(date) : date;
  
  // Use toISOString and extract date part to ensure consistency
  return d.toISOString().split('T')[0];
}

/**
 * Format date in a human-readable format (DD MMM YYYY)
 * Safe for hydration by using consistent formatting
 */
export function formatDateHuman(date: string | Date | null): string {
  if (!date) return '—';
  
  const d = typeof date === 'string' ? new Date(date) : date;
  
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];
  
  const day = d.getDate();
  const month = months[d.getMonth()];
  const year = d.getFullYear();
  
  return `${day} ${month} ${year}`;
}

/**
 * Format date range consistently
 */
export function formatDateRange(start: string | Date | null, end: string | Date | null): string {
  if (!start || !end) return '—';
  
  return `${formatDateHuman(start)} → ${formatDateHuman(end)}`;
}