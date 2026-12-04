export type DispatchPriorityLevel = 'URGENT' | 'HIGH' | 'NORMAL';

export function normalizePriority(value?: string): DispatchPriorityLevel {
  if (value === 'URGENT' || value === 'EXPRESS') return 'URGENT';
  if (value === 'HIGH') return 'HIGH';
  return 'NORMAL';
}

export function formatLastUpdatedTime(timestampMs: number): string {
  if (!timestampMs) return '';
  return new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(timestampMs));
}
