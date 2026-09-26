import { describe, it, expect } from 'vitest';
import { formatPrice, formatTrend, trendLabel } from './format';

describe('format utilities', () => {
  describe('formatPrice', () => {
    it('formats numbers into currency strings', () => {
      const formatted = formatPrice(1899, 'en-IE', 'EUR');
      // Contains the number and currency symbol
      expect(formatted).toMatch(/1,899/);
      expect(formatted).toMatch(/€/);
    });

    it('handles zero amount', () => {
      const formatted = formatPrice(0, 'en-IE', 'EUR');
      expect(formatted).toMatch(/0/);
    });
  });

  describe('formatTrend', () => {
    it('prepends plus sign for positive trend', () => {
      expect(formatTrend(5)).toBe('+5%');
    });

    it('keeps minus sign for negative trend', () => {
      expect(formatTrend(-12)).toBe('-12%');
    });

    it('handles zero trend', () => {
      expect(formatTrend(0)).toBe('0%');
    });
  });

  describe('trendLabel', () => {
    it('returns "drop" for negative trend', () => {
      expect(trendLabel(-5)).toBe('drop');
    });

    it('returns "rise" for zero or positive trend', () => {
      expect(trendLabel(5)).toBe('rise');
      expect(trendLabel(0)).toBe('rise');
    });
  });
});
