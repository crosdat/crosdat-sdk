#!/usr/bin/env node
/**
 * Deterministic, zero-dependency CycloneDX 1.5 SBOM generator for pnpm v9 lockfiles.
 *
 * Emits NTIA-aligned `sbom.cdx.json` and `sbom.cdx.json.sha256` in the repository root
 * (or the path passed via `--out`). Never commit generated SBOM artifacts to git.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Parse a `pnpm-lock.yaml` v9 `packages:` key such as `@scope/pkg@1.2.3` or `zod@3.24.0`
 * into package name and version components.
 *
 * @param rawKey - Unquoted lockfile package entry key.
 * @returns Parsed `{ name, version }` or `null` when malformed.
 */
function parsePackageKey(rawKey) {
  const cleaned = rawKey.trim().replace(/^['"]|['"]$/g, '');
  const withoutPeer = cleaned.split('(')[0] ?? cleaned;
  const lastAt = withoutPeer.lastIndexOf('@');
  if (lastAt <= 0 || lastAt === withoutPeer.length - 1) return null;
  const name = withoutPeer.slice(0, lastAt);
  const version = withoutPeer.slice(lastAt + 1);
  if (!name || !version) return null;
  return { name, version };
}

/**
 * Build a Package URL (`purl`) for an npm registry package.
 *
 * @param name - Package name (optionally `@scope/name`).
 * @param version - Exact resolved package version.
 * @returns RFC-compliant npm `purl` string.
 */
function buildNpmPurl(name, version) {
  if (name.startsWith('@')) {
    const slash = name.indexOf('/');
    if (slash > 1) {
      const scope = encodeURIComponent(name.slice(0, slash));
      const pkg = encodeURIComponent(name.slice(slash + 1));
      return `pkg:npm/${scope}/${pkg}@${encodeURIComponent(version)}`;
    }
  }
  return `pkg:npm/${encodeURIComponent(name)}@${encodeURIComponent(version)}`;
}

/**
 * Convert an npm SRI integrity digest (`sha512-...` or `sha256-...`) into a
 * CycloneDX hash entry with uppercase algorithm identifier and lowercase hex content.
 *
 * @param integrity - Raw SRI string from `pnpm-lock.yaml`.
 * @returns CycloneDX hash object or `null` when unrecognized.
 */
function parseIntegrityHash(integrity) {
  const trimmed = integrity.trim().replace(/^['"]|['"]$/g, '');
  const match = /^(sha512|sha384|sha256|sha1)-([A-Za-z0-9+/=]+)$/.exec(trimmed);
  if (!match) return null;
  const algMap = {
    sha512: 'SHA-512',
    sha384: 'SHA-384',
    sha256: 'SHA-256',
    sha1: 'SHA-1',
  };
  const alg = algMap[match[1]];
  if (!alg) return null;
  const hex = Buffer.from(match[2], 'base64').toString('hex');
  return { alg, content: hex };
}

/**
 * Extract resolved npm packages and integrity hashes from a pnpm v9 lockfile.
 *
 * @param lockfileText - UTF-8 contents of `pnpm-lock.yaml`.
 * @returns Deterministically sorted array of CycloneDX library components.
 */
function parsePnpmLockPackages(lockfileText) {
  const lines = lockfileText.split(/\r?\n/);
  let inPackages = false;
  let current = null;
  const seen = new Map();

  const flush = () => {
    if (!current) return;
    const purl = buildNpmPurl(current.name, current.version);
    if (!seen.has(purl)) {
      const component = {
        type: 'library',
        'bom-ref': purl,
        name: current.name,
        version: current.version,
        purl,
        ...(current.hash ? { hashes: [current.hash] } : {}),
      };
      seen.set(purl, component);
    }
    current = null;
  };

  for (const line of lines) {
    if (/^[a-zA-Z]/.test(line)) {
      if (inPackages) {
        flush();
      }
      inPackages = line.startsWith('packages:');
      continue;
    }
    if (!inPackages) continue;

    const entryMatch = /^  ('[^']+'|"[^"]+"|[^\s][^:]*):\s*$/.exec(line);
    if (entryMatch) {
      flush();
      current = parsePackageKey(entryMatch[1]);
      if (current) {
        current.hash = null;
      }
      continue;
    }

    if (current) {
      const integrityMatch = /integrity:\s*([^\s,}]+)/.exec(line);
      if (integrityMatch && !current.hash) {
        current.hash = parseIntegrityHash(integrityMatch[1]);
      }
    }
  }
  flush();

  return Array.from(seen.values()).sort((a, b) => a.purl.localeCompare(b.purl));
}

/**
 * Format a deterministic RFC 4122 v4-shaped UUID from a SHA-256 hex digest.
 *
 * @param digestHex - 64-char hex SHA-256 digest.
 * @returns `urn:uuid:...` CycloneDX serial number.
 */
function deterministicSerialNumber(digestHex) {
  const h = digestHex.slice(0, 32);
  return `urn:uuid:${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

function main() {
  const cwd = process.cwd();
  const args = process.argv.slice(2);
  const outIdx = args.indexOf('--out');
  const outPath = resolve(cwd, outIdx >= 0 && args[outIdx + 1] ? args[outIdx + 1] : 'sbom.cdx.json');

  const pkgPath = resolve(cwd, 'package.json');
  const lockPath = resolve(cwd, 'pnpm-lock.yaml');
  if (!existsSync(pkgPath) || !existsSync(lockPath)) {
    process.stderr.write(`Missing package.json or pnpm-lock.yaml in ${cwd}\n`);
    process.exit(1);
  }

  const pkgRaw = readFileSync(pkgPath, 'utf8');
  const lockRaw = readFileSync(lockPath, 'utf8');
  const pkg = JSON.parse(pkgRaw);
  const sourceDigest = createHash('sha256').update(pkgRaw).update('\0').update(lockRaw).digest('hex');

  const components = parsePnpmLockPackages(lockRaw);
  const rootName = typeof pkg.name === 'string' && pkg.name.trim() ? pkg.name.trim() : 'crosdat-workspace';
  const rootVersion = typeof pkg.version === 'string' && pkg.version.trim() ? pkg.version.trim() : '0.0.0';
  const rootPurl = buildNpmPurl(rootName, rootVersion);

  const bom = {
    bomFormat: 'CycloneDX',
    specVersion: '1.5',
    serialNumber: deterministicSerialNumber(sourceDigest),
    version: 1,
    metadata: {
      timestamp: process.env.SOURCE_DATE_EPOCH
        ? new Date(Number(process.env.SOURCE_DATE_EPOCH) * 1000).toISOString()
        : '2026-01-01T00:00:00.000Z',
      tools: [
        {
          vendor: 'crosdat',
          name: 'crosdat-generate-sbom',
          version: '1.0.0',
        },
      ],
      component: {
        type: 'application',
        'bom-ref': rootPurl,
        name: rootName,
        version: rootVersion,
        purl: rootPurl,
      },
      supplier: {
        name: 'crosdat Intellectuals Multidisciplinary Research Centre',
      },
    },
    components,
    dependencies: [
      {
        ref: rootPurl,
        dependsOn: components.map((c) => c['bom-ref']),
      },
    ],
  };

  const jsonText = `${JSON.stringify(bom, null, 2)}\n`;
  writeFileSync(outPath, jsonText, 'utf8');
  const bomSha = createHash('sha256').update(jsonText).digest('hex');
  const shaPath = `${outPath}.sha256`;
  const fileName = outPath.split('/').pop() ?? 'sbom.cdx.json';
  writeFileSync(shaPath, `${bomSha}  ${fileName}\n`, 'utf8');

  process.stdout.write(
    `Generated CycloneDX 1.5 SBOM (${components.length} components) -> ${outPath} (sha256: ${bomSha})\n`,
  );
}

main();
