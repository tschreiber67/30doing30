import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SampleNamer, isSampleName, isSampleSurname } from '../../src/core/sampleNames';
import { FOUNDERS } from '../../src/sim/founders';
import { INVESTORS } from '../../src/sim/funding';

/** Investor partners that are personas rather than people with surnames. */
const PERSONAS = new Set(['Uncle Ray', 'Batch Director Kim', 'Victor Ampersand']);

describe('sample data policy', () => {
  it('gives every founder a generated sample name', () => {
    for (const f of FOUNDERS) expect(isSampleName(f.name), f.name).toBe(true);
  });

  it('gives every investor partner a persona or a generated sample name', () => {
    for (const inv of INVESTORS) {
      expect(PERSONAS.has(inv.partner) || isSampleName(inv.partner), inv.partner).toBe(true);
    }
  });

  it('never repeats a surname across founders and partners', () => {
    const surnames = [...FOUNDERS.map((f) => f.name), ...INVESTORS.map((i) => i.partner)]
      .filter((n) => isSampleName(n))
      .map((n) => n.replace(/ (III|II|IV|Jr\.)$/, '').split(' ').pop());
    expect(new Set(surnames).size).toBe(surnames.length);
  });

  it('generates deterministic, unique sample names', () => {
    const a = new SampleNamer('seed-x');
    const b = new SampleNamer('seed-x');
    const names = Array.from({ length: 200 }, () => a.full());
    expect(Array.from({ length: 200 }, () => b.full())).toEqual(names);
    expect(new Set(names.map((n) => n.split(' ')[1])).size).toBe(200);
    for (const n of names) expect(isSampleName(n)).toBe(true);
  });

  it('rejects realistic names', () => {
    for (const n of ['Jane Smith', 'Dr. Maria Garcia', 'Lee']) expect(isSampleName(n)).toBe(false);
    expect(isSampleSurname('Burnwood')).toBe(false);
  });

  it('keeps contact-style PII and secrets out of the source tree', () => {
    const roots = ['src', 'tests', 'scripts', 'docs', 'README.md', 'index.html'];
    const patterns: [string, RegExp][] = [
      ['email address', /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/],
      ['phone number', /\(?\b\d{3}\)?[-. ]\d{3}[-. ]\d{4}\b/],
      ['US SSN', /\b\d{3}-\d{2}-\d{4}\b/],
      ['street address', /\b\d{1,5} [A-Z][a-z]+ (Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd)\b/],
      ['API key', /\b(sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{36}|xox[bp]-[A-Za-z0-9-]{10,})/],
      ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
      ['credential assignment', /\b(api[_-]?key|secret|password|token)\s*[:=]\s*['"][^'"]{8,}['"]/i],
    ];
    const files: string[] = [];
    const walk = (p: string): void => {
      if (statSync(p).isDirectory()) for (const e of readdirSync(p)) walk(join(p, e));
      else if (/\.(ts|mjs|md|json|csv|html|css)$/.test(p)) files.push(p);
    };
    roots.forEach(walk);
    const hits: string[] = [];
    for (const file of files) {
      if (file.endsWith('sampleData.test.ts')) continue;
      const text = readFileSync(file, 'utf8');
      for (const [label, re] of patterns) {
        const m = text.match(re);
        if (m) hits.push(`${file}: ${label} "${m[0]}"`);
      }
    }
    expect(hits).toEqual([]);
  });
});
