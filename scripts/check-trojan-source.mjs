#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Regex matching unescaped raw Unicode Bidirectional override, isolate, and mark controls
 * implicated in Trojan Source (CVE-2021-42574) attacks:
 * - U+202A–U+202E (LRE, RLE, PDF, LRO, RLO)
 * - U+2066–U+2069 (LRI, RLI, FSI, PDI)
 * - U+200E, U+200F (LRM, RLM)
 * - U+061C (ALM)
 */
export const BIDI_CONTROL_REGEX = /[\u202A-\u202E\u2066-\u2069\u200E\u200F\u061C]/g;

/** File extensions scanned for raw BiDi control characters. */
export const SCANNED_EXTENSIONS = [
  '.ts',
  '.tsx',
  '.js',
  '.mjs',
  '.sql',
  '.yaml',
  '.yml',
  '.md',
  '.mdx',
  '.json',
  '.css',
];

/**
 * Find unescaped Unicode BiDi control characters in a text buffer.
 *
 * @param content - UTF-8 source text to scan.
 * @param filePath - Relative or display file path for reporting.
 * @returns Array of violations containing file, line, column, and `U+XXXX` codepoint.
 */
export function findTrojanSourceViolations(content, filePath) {
  const violations = [];
  const regex = new RegExp(BIDI_CONTROL_REGEX.source, 'g');
  let line = 1;
  let lineStart = 0;
  let match;

  while ((match = regex.exec(content)) !== null) {
    const index = match.index;
    while (lineStart < index) {
      const nl = content.indexOf('\n', lineStart);
      if (nl === -1 || nl >= index) break;
      line += 1;
      lineStart = nl + 1;
    }
    const column = index - lineStart + 1;
    const codePoint = match[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0');
    violations.push({ filePath, line, column, codePoint: `U+${codePoint}` });
  }

  return violations;
}

/**
 * Return whether a file path matches the tracked extensions scanned by this guard.
 *
 * @param filePath - Repository-relative file path.
 * @returns True if the file extension is in {@link SCANNED_EXTENSIONS}.
 */
export function shouldScanFile(filePath) {
  const lower = filePath.toLowerCase();
  return SCANNED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

/**
 * Scan all git-tracked source files under `cwd` for unescaped BiDi control characters.
 *
 * @param cwd - Repository root directory.
 * @returns List of all violations found across tracked files.
 */
export function scanRepository(cwd = process.cwd()) {
  const output = execFileSync('git', ['ls-files', '-z'], { cwd, encoding: 'utf8' });
  const files = output.split('\0').filter((file) => file && shouldScanFile(file));
  const violations = [];

  for (const relPath of files) {
    const absPath = resolve(cwd, relPath);
    let content;
    try {
      content = readFileSync(absPath, 'utf8');
    } catch {
      continue;
    }
    violations.push(...findTrojanSourceViolations(content, relPath));
  }

  return violations;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const violations = scanRepository(process.cwd());
  if (violations.length > 0) {
    console.error('Trojan Source check failed: unescaped BiDi control characters detected.');
    for (const v of violations) {
      console.error(`  ${v.filePath}:${v.line}:${v.column} (${v.codePoint})`);
    }
    console.error('Replace raw controls with explicit \\uXXXX escape sequences if required.');
    process.exit(1);
  }
  console.log('Trojan Source check passed: no unescaped BiDi control characters found.');
}
