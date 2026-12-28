# crosdatSDK

**crosdatSDK** is the official public TypeScript, Web Component, React, and Model Context Protocol (MCP) SDK suite for integrating **crosdat Clinical Intelligence**—deterministic paediatric and neonatal clinical decision support, weight-based dosing, continuous IV infusion recipes, neonatal Total Parenteral Nutrition (TPN), WHO/CDC/Fenton/INTERGROWTH-21st growth curves, bedside clinical calculators, citation-locked evidence Q&A, and coded medical terminology crosswalks.

Documentation: [SDK Docs](https://crosdat.com/docs/sdk) · [Embeds Docs](https://crosdat.com/docs/embeds) · [MCP Docs](https://crosdat.com/docs/mcp) · [Developer Portal](https://portal.crosdat.com)

## Packages

| Package | Purpose | Docs | Runtime Dependencies |
| --- | --- | --- | --- |
| [`@crosdat/sdk`](./packages/sdk) | Typed HTTP + RFC 9449 DPoP client (`DEFAULT_API_BASE_URL`), pluggable `ClinicalTransport`, and request/response DTOs | [SDK Docs](https://crosdat.com/docs/sdk) | Zero |
| [`@crosdat/embed`](./packages/embed) | Framework-free `<crosdat-clinical-embed>` Web Component, `mountClinicalEmbed` (`DEFAULT_EMBED_BASE_URL`), and verified `postMessage` bridge | [Embeds Docs](https://crosdat.com/docs/embeds) | `@crosdat/sdk` |
| [`@crosdat/react`](./packages/react) | `<CrosdatClinicalProvider>`, `<*Embed />` components, and `@crosdat/react/headless` zero-DOM hooks | [Embeds Docs](https://crosdat.com/docs/embeds) | `@crosdat/embed`, `@crosdat/sdk` (`react >= 18` peer) |
| [`@crosdat/mcp`](./packages/mcp) | Model Context Protocol (MCP) server (`crosdat-mcp`, `2025-06-18` Streamable-HTTP + stdio) and extensible tool registry | [MCP Docs](https://crosdat.com/docs/mcp) | `@crosdat/sdk` |

## AI Discovery & Agent Tooling

- **Official MCP Registry manifest:** [`server.json`](./server.json) (`com.crosdat/clinical`, matching `mcpName` in [`packages/mcp/package.json`](./packages/mcp/package.json))
- **Remote Streamable-HTTP MCP:** `https://api.crosdat.com/api/v1/mcp`
- **Context7 indexing config:** [`context7.json`](./context7.json)
- **Portable Agent Skill & Claude Plugin Marketplace:** [`skills/crosdat-sdk/SKILL.md`](./skills/crosdat-sdk/SKILL.md) and [`.claude-plugin/marketplace.json`](./.claude-plugin/marketplace.json)

## Architecture & Security Model

1. **Never embed `ck_live_*` API keys in browser code.** Your backend exchanges its server-side API key (`ck_live_*` or `ck_test_*`) via `client.createEmbedSession(...)` for a short-lived browser `sessionToken` bound to the browser's non-extractable WebCrypto ECDSA P-256 public key thumbprint (`cnf.jkt`, RFC 9449 DPoP).
2. **Zero third-party cookies.** Runtime UI embeds receive their initial bootstrap envelope through an ephemeral URL `#fragment` (`#crosdat=...`), which is never transmitted in HTTP `Referer` headers or server access logs and is immediately scrubbed via `history.replaceState` on frame boot.
3. **Origin + nonce verified `postMessage`.** Every message exchanged between the host page and the sandboxed `<iframe>` is validated against both `event.origin` and a per-mount cryptographic `channelNonce`.
4. **Progressive customisation.** Style embedded modules with named presets (`crosdat-light`, `crosdat-dark`, `neutral-clinical`, `high-contrast`), semantic CSS tokens (`AppearanceConfig.variables`), slot classes (`AppearanceConfig.elements`), white-label footer control (`hideBranding`), configure host AI integration modes (`ClinicalAiHostOptions`: `crosdat-cloud`, `custom-endpoint`, `host-callbacks`, `disabled`), or build completely custom interfaces using `@crosdat/react/headless`.
5. **De-identified clinical inputs.** SDK methods accept biological parameters (`ageDays`, `sex`, `weightKg`, `heightCm`, `gestationalAgeDays`, `allergyKeys`)—never patient names, medical record numbers, phone numbers, or addresses.

## Installation

Install the packages needed for your runtime with `npm`, `pnpm`, `yarn`, `bun`, or `deno`:

### `@crosdat/sdk`

```bash
# npm
npm install @crosdat/sdk

# pnpm
pnpm add @crosdat/sdk

# yarn
yarn add @crosdat/sdk

# bun
bun add @crosdat/sdk

# deno
deno add npm:@crosdat/sdk
```

### `@crosdat/embed`

```bash
# npm
npm install @crosdat/embed @crosdat/sdk

# pnpm
pnpm add @crosdat/embed @crosdat/sdk

# yarn
yarn add @crosdat/embed @crosdat/sdk

# bun
bun add @crosdat/embed @crosdat/sdk

# deno
deno add npm:@crosdat/embed npm:@crosdat/sdk
```

### `@crosdat/react`

```bash
# npm
npm install @crosdat/react @crosdat/sdk

# pnpm
pnpm add @crosdat/react @crosdat/sdk

# yarn
yarn add @crosdat/react @crosdat/sdk

# bun
bun add @crosdat/react @crosdat/sdk

# deno
deno add npm:@crosdat/react npm:@crosdat/sdk
```

### `@crosdat/mcp` (Standalone CLI)

```bash
# npm
npx -y @crosdat/mcp

# pnpm
pnpm dlx @crosdat/mcp

# yarn
yarn dlx @crosdat/mcp

# bun
bunx @crosdat/mcp

# deno
deno run -A npm:@crosdat/mcp
```

## Quickstart

### 1. Mint a Short-Lived Session on Your Server

```ts
import { createCrosdatClient } from '@crosdat/sdk';

// Defaults to https://api.crosdat.com/api/v1
const crosdat = createCrosdatClient({
  apiKey: process.env.CROSDAT_API_KEY,
});

export async function createChartEmbedSession(origin: string, dpopJwkThumbprint?: string) {
  return crosdat.createEmbedSession({
    module: 'all',
    origin,
    dpopJwkThumbprint,
  });
}
```

### 2. Mount Clinical UIs or Headless Hooks in React

```tsx
import {
  CrosdatClinicalProvider,
  DosePrescriberEmbed,
  GrowthChartEmbed,
} from '@crosdat/react';

export function PaediatricChart({ sessionToken }: { sessionToken: string }) {
  const patient = { ageDays: 420, sex: 'FEMALE' as const, weightKg: 9.6 };

  return (
    <CrosdatClinicalProvider
      embedBaseUrl="https://embed.crosdat.com"
      apiBaseUrl="https://api.crosdat.com/api/v1"
      sessionToken={sessionToken}
      appearance={{
        theme: 'neutral-clinical',
        variables: { colorPrimary: '#0f766e', density: 'compact' },
      }}
    >
      <GrowthChartEmbed patientContext={patient} />
      <DosePrescriberEmbed
        patientContext={patient}
        medicationKey="amoxicillin"
        onOutput={(rx) => console.log('Calculated regimen:', rx)}
      />
    </CrosdatClinicalProvider>
  );
}
```

### 3. Connect AI Agents via Model Context Protocol (`@crosdat/mcp`)

```json
{
  "mcpServers": {
    "crosdat-clinical": {
      "command": "npx",
      "args": ["-y", "@crosdat/mcp"],
      "env": {
        "CROSDAT_API_KEY": "ck_live_..."
      }
    }
  }
}
```

You can also invoke the stdio server directly with `pnpm dlx @crosdat/mcp`, `yarn dlx @crosdat/mcp`, `bunx @crosdat/mcp`, or `deno run -A npm:@crosdat/mcp`.

## Available Embed Modules

- `clerking` (`<ClerkingEmbed />`) — Structured paediatric and neonatal clerking, danger-sign triage, and ranked differentials.
- `growth-chart` (`<GrowthChartEmbed />`) — Interactive WHO Child Growth (0–19 years), CDC (0–20 years including 2022 extended BMI), Fenton Preterm (22–50 weeks), INTERGROWTH-21st, Down syndrome, and Turner syndrome charts.
- `clinical-calculators` (`<ClinicalCalculatorsEmbed />`) — Deterministic bedside clinical calculators (Apgar, Ballard, Downes, Silverman-Andersen, Blantyre, pSOFA, Schwartz eGFR, Holliday-Segar, Bhutani bilirubin, and more).
- `dose-prescriber` (`<DosePrescriberEmbed />`) — Weight-, age-, and indication-specific dosing, max-dose capping, continuous IV infusion recipes, ISMP Tall-Man lettering, and WHO AWaRe stewardship badges.
- `neonatal-tpn` (`<NeonatalTpnEmbed />`) — Neonatal parenteral nutrition compounding, GIR, osmolarity, and calcium-phosphate safety checks.
- `clinical-guide` (`<ClinicalGuideEmbed />`) — Cited clinical playbooks with ICD-11, SNOMED CT GPS, ICD-10, LOINC, RxNorm, and WHO ATC codes.
- `evidence-ask` (`<ClinicalEvidenceAskEmbed />`) — Citation-locked clinical reference evidence explorer backed by curated guidelines and deterministic tools.
- `labour-care-guide` (`<LabourCareGuideEmbed />`) — WHO Labour Care Guide chart and observation form.
- `imaging-report` (`<ImagingReportEmbed />`) — Structured chest X-ray, abdominal ultrasound, and obstetric ultrasound reports with urgent-finding alerts.
- `lab-result-check` (`<LabResultCheckEmbed />`) — Laboratory results graded by age, sex, and pregnancy.
- `vaccine-schedule` (`<VaccineScheduleEmbed />`) — Routine vaccine schedule with overdue, due, upcoming, and given doses.
- `early-warning` (`<EarlyWarningEmbed />`) — PEWS, NEWS2, and obstetric early-warning (MEOWS) scores.
- `blood-compatibility` (`<BloodCompatibilityEmbed />`) — ABO and RhD blood component compatibility checker with neonatal dual-group rules and emergency-release guidance.
- `scan-viewer` (`<ScanViewerEmbed />`) — Client-side DICOM scan viewer for local or host-loaded studies without server upload.
- `caregiver-return-sheet` (`<CaregiverReturnSheetEmbed />`) — Guideline-anchored caregiver discharge urgent-return sheet with source citations and clinician-review disclaimer.

## Workspace Commands

```bash
pnpm install
pnpm -r build
pnpm -r check-types
pnpm -r test
```

See [`examples/`](./examples) for runnable vanilla HTML, React EHR, and MCP configuration templates.

## Legal & Developer Terms

Use of crosdatSDK packages, runtime embeds, APIs, and the Model Context Protocol (MCP) server is governed by the [crosdat Developer, API, SDK, Embed, and MCP Terms](https://crosdat.com/developers/terms) and the [crosdat Commercial and Clinical Privacy Policy](https://crosdat.com/privacy), issued by crosdat Intellectuals Ltd.
