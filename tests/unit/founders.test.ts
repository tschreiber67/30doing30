import { describe, expect, it } from 'vitest';
import { STAT_KEYS } from '../../src/core/types';
import { FOUNDERS, TRAITS, getFounder, initials, pronounSet } from '../../src/sim/founders';

describe('the Dream Valley class', () => {
  it('has exactly 30 founders', () => {
    expect(FOUNDERS).toHaveLength(30);
  });

  it('every founder is under 30 with a unique id, name and startup', () => {
    expect(new Set(FOUNDERS.map((f) => f.id)).size).toBe(30);
    expect(new Set(FOUNDERS.map((f) => f.name)).size).toBe(30);
    expect(new Set(FOUNDERS.map((f) => f.startupName)).size).toBe(30);
    for (const f of FOUNDERS) {
      expect(f.age).toBeLessThan(30);
      expect(f.age).toBeGreaterThanOrEqual(18);
    }
  });

  it('stats, temptation and traits are well formed', () => {
    for (const f of FOUNDERS) {
      for (const key of STAT_KEYS) {
        expect(f.stats[key]).toBeGreaterThanOrEqual(0);
        expect(f.stats[key]).toBeLessThanOrEqual(100);
      }
      expect(f.temptation).toBeGreaterThanOrEqual(0);
      expect(f.temptation).toBeLessThanOrEqual(1);
      expect(TRAITS[f.trait]).toBeDefined();
      expect(f.appearance.skin).toMatch(/^#[0-9a-f]{6}$/i);
      expect(f.appearance.height).toBeGreaterThan(0.8);
      expect(f.appearance.height).toBeLessThan(1.2);
    }
  });

  it('has a spread of temptation from saints to sinners', () => {
    const t = FOUNDERS.map((f) => f.temptation);
    expect(Math.min(...t)).toBeLessThan(0.25);
    expect(Math.max(...t)).toBeGreaterThan(0.75);
  });

  it('lookups and helpers work', () => {
    expect(getFounder('nadia').startupName).toBe('Forkful');
    expect(() => getFounder('nobody')).toThrow();
    expect(initials('Ada Hypeworth')).toBe('AH');
    expect(pronounSet('they').possessive).toBe('their');
  });
});
