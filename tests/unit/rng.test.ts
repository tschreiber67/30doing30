import { describe, expect, it } from 'vitest';
import { Rng, clamp, hashString, sigmoid } from '../../src/core/rng';

describe('Rng', () => {
  it('is deterministic for the same seed', () => {
    const a = new Rng('dream');
    const b = new Rng('dream');
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
  });

  it('differs across seeds', () => {
    const a = new Rng('dream');
    const b = new Rng('valley');
    const same = Array.from({ length: 20 }, () => a.next() === b.next()).filter(Boolean).length;
    expect(same).toBeLessThan(2);
  });

  it('keeps values in range', () => {
    const r = new Rng(42);
    for (let i = 0; i < 2000; i++) {
      const f = r.next();
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(1);
      const n = r.int(3, 7);
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(7);
    }
  });

  it('int covers both endpoints', () => {
    const r = new Rng(7);
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) seen.add(r.int(1, 4));
    expect([...seen].sort()).toEqual([1, 2, 3, 4]);
  });

  it('weighted respects zero weights', () => {
    const r = new Rng('w');
    for (let i = 0; i < 200; i++) expect(r.weighted(['a', 'b', 'c'], [0, 1, 0])).toBe('b');
  });

  it('chance roughly matches probability', () => {
    const r = new Rng('c');
    let hits = 0;
    for (let i = 0; i < 10_000; i++) if (r.chance(0.3)) hits++;
    expect(hits / 10_000).toBeGreaterThan(0.27);
    expect(hits / 10_000).toBeLessThan(0.33);
  });

  it('fork produces independent but reproducible streams', () => {
    const a = new Rng('root').fork('x');
    const b = new Rng('root').fork('x');
    const c = new Rng('root').fork('y');
    expect(a.next()).toBe(b.next());
    expect(new Rng('root').fork('x').next()).not.toBe(c.next());
  });

  it('save and restore state resumes the sequence', () => {
    const r = new Rng('state');
    r.next();
    const s = r.getState();
    const expected = [r.next(), r.next()];
    const r2 = new Rng(1);
    r2.setState(s);
    expect([r2.next(), r2.next()]).toEqual(expected);
  });
});

describe('math helpers', () => {
  it('clamp, sigmoid and hashString behave', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(sigmoid(0)).toBeCloseTo(0.5);
    expect(hashString('abc')).toBe(hashString('abc'));
    expect(hashString('abc')).not.toBe(hashString('abd'));
  });
});
