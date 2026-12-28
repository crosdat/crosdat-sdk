import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findTrojanSourceViolations, shouldScanFile } from './check-trojan-source.mjs';

describe('check-trojan-source', () => {
  it('detects raw BiDi override, isolate, and mark controls with line and column', () => {
    const rawRlo = String.fromCodePoint(0x202e);
    const rawLri = String.fromCodePoint(0x2066);
    const rawAlm = String.fromCodePoint(0x061c);
    const sample = `const ok = true;\nconst bad = "${rawRlo}admin${rawLri}${rawAlm}";\n`;

    const violations = findTrojanSourceViolations(sample, 'sample.ts');
    assert.equal(violations.length, 3);
    assert.deepEqual(violations[0], {
      filePath: 'sample.ts',
      line: 2,
      column: 14,
      codePoint: 'U+202E',
    });
    assert.equal(violations[1].codePoint, 'U+2066');
    assert.equal(violations[2].codePoint, 'U+061C');
  });

  it('passes clean code and explicit \\uXXXX escape sequences', () => {
    const sample = 'const pattern = /[\\u202A-\\u202E\\u2066-\\u2069\\u200E\\u200F\\u061C]/;\n';
    assert.deepEqual(findTrojanSourceViolations(sample, 'clean.ts'), []);
  });

  it('filters file extensions accurately', () => {
    assert.equal(shouldScanFile('packages/ui/src/index.tsx'), true);
    assert.equal(shouldScanFile('scripts/check-trojan-source.mjs'), true);
    assert.equal(shouldScanFile('README.md'), true);
    assert.equal(shouldScanFile('styles/globals.css'), true);
    assert.equal(shouldScanFile('assets/logo.png'), false);
    assert.equal(shouldScanFile('assets/font.woff2'), false);
  });
});
