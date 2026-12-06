import { describe, it, expect } from 'vitest';
import { formatLastUpdatedTime, normalizePriority } from './formatUtils';

describe('formatUtils', () => {
  describe('normalizePriority', () => {
    it('maps URGENT and EXPRESS to URGENT', () => {
      expect(normalizePriority('URGENT')).toBe('URGENT');
      expect(normalizePriority('EXPRESS')).toBe('URGENT');
    });

    it('maps HIGH to HIGH', () => {
      expect(normalizePriority('HIGH')).toBe('HIGH');
    });

    it('defaults unknown, empty, or undefined values to NORMAL', () => {
      expect(normalizePriority('NORMAL')).toBe('NORMAL');
      expect(normalizePriority('STANDARD')).toBe('NORMAL');
      expect(normalizePriority('')).toBe('NORMAL');
      expect(normalizePriority(undefined)).toBe('NORMAL');
    });
  });

  describe('formatLastUpdatedTime', () => {
    it('returns an empty string when timestamp is 0', () => {
      expect(formatLastUpdatedTime(0)).toBe('');
    });

    it('formats a valid epoch timestamp as HH:MM:SS', () => {
      const formatted = formatLastUpdatedTime(Date.UTC(2026, 11, 5, 10, 30, 45));
      expect(formatted).toMatch(/\d{1,2}:\d{2}:\d{2}/);
    });
  });
});
