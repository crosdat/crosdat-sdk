# crosdatSDK

**crosdatSDK** is the official public TypeScript, Web Component, React, and Model Context Protocol (MCP) SDK suite for integrating **crosdat Clinical Intelligence**—deterministic paediatric and neonatal clinical decision support, weight-based dosing, continuous IV infusion recipes, neonatal Total Parenteral Nutrition (TPN), WHO/CDC/Fenton/INTERGROWTH-21st/Down/Turner growth curves, bedside clinical calculators, citation-locked evidence Q&A, early-warning scores (PEWS, NEWS2, MEOWS), WHO Labour Care Guide, ABO/RhD blood compatibility, DICOM scan viewing, caregiver return sheets, headless FHIR R4 `$evaluate`, and coded medical terminology crosswalks.

Documentation: [SDK Docs](https://crosdat.com/docs/sdk) · [Embeds Docs](https://crosdat.com/docs/embeds) · [MCP Docs](https://crosdat.com/docs/mcp) · [Developer Portal](https://portal.crosdat.com)

## Packages

| Package | Purpose | Docs | Runtime Dependencies |
| --- | --- | --- | --- |
| [`@crosdat/sdk`](./packages/sdk) | Typed HTTP + RFC 9449 DPoP client (`DEFAULT_API_BASE_URL`), pluggable `ClinicalTransport`, and request/response DTOs | [SDK Docs](https://crosdat.com/docs/sdk) | Zero |
| [`@crosdat/embed`](./packages/embed) | Framework-free `<crosdat-clinical-embed>` Web Component, `mountClinicalEmbed` (`DEFAULT_EMBED_BASE_URL`), and verified `postMessage` bridge (`@crosdat/embed/frame`) | [Embeds Docs](https://crosdat.com/docs/embeds) | `@crosdat/sdk` |
| [`@crosdat/react`](./packages/react) | `<CrosdatClinicalProvider>`, 15 `<*Embed />` components, and 17 `@crosdat/react/headless` zero-DOM hooks | [Embeds Docs](https://crosdat.com/docs/embeds) | `@crosdat/embed`, `@crosdat/sdk` (`react >= 18` peer) |
| [`@crosdat/mcp`](./packages/mcp) | Model Context Protocol (MCP) server (`crosdat-mcp`, `2025-06-18` Streamable-HTTP + stdio) exposing 21 tools, 4 resources, and 5 prompts | [MCP Docs](https://crosdat.com/docs/mcp) | `@crosdat/sdk` |

## AI Discovery & Agent Tooling

- **Official MCP Registry manifest:** [`server.json`](./server.json) (`com.crosdat/clinical`, matching `mcpName` in [`packages/mcp/package.json`](./packages/mcp/package.json))
- **Remote Streamable-HTTP MCP:** `https://api.crosdat.com/api/v1/mcp` (server card at `https://api.crosdat.com/.well-known/mcp/server-card.json`)
- **Context7 indexing config:** [`context7.json`](./context7.json)
- **Portable Agent Skill & Claude Plugin Marketplace:** [`skills/crosdat-sdk/SKILL.md`](./skills/crosdat-sdk/SKILL.md) and [`.claude-plugin/marketplace.json`](./.claude-plugin/marketplace.json)

## Architecture, Authentication & Security Model

1. **Sandbox (`ck_test_*`) vs. Live (`ck_live_*`) Keys:** Manage both key types in [portal.crosdat.com](https://portal.crosdat.com). Sandbox keys (`ck_test_*`) allow up to **2 registered non-production origins** with a **10 RPM / 2,000 monthly evaluations** cap; live keys (`ck_live_*`) run against your production plan. For interactive docs previews without signup, `POST /api/v1/sandbox/demo-token` mints a short-lived demo token.
2. **Never embed `ck_live_*` or `ck_test_*` keys in browser code.** Your backend uses `Authorization: Bearer <apiKey>` to call `client.createEmbedSession({ module, origin, dpopJwkThumbprint })`, receiving a short-lived browser `sessionToken` bound to the browser's non-extractable WebCrypto ECDSA P-256 public key thumbprint (`cnf.jkt`, RFC 7638 / RFC 9449 DPoP).
3. **Canonical `/embed/<module>` Iframe & `#crosdat=<base64url>` Bootstrap:** `DEFAULT_EMBED_BASE_URL` (`https://embed.crosdat.com`) resolves every module to `https://embed.crosdat.com/embed/<module>#crosdat=<base64url>`. Ephemeral fragments are never sent in HTTP `Referer` headers or server access logs, require zero third-party cookies, and are immediately scrubbed via `history.replaceState` by `consumeBootstrapFragment()`.
4. **Origin + `channelNonce` Verified `postMessage`:** Every packet exchanged between the host page and the sandboxed `<iframe>` (`sandbox="allow-scripts allow-same-origin allow-forms"`, `referrerpolicy="no-referrer"`) carries `channel: 'crosdat.clinical.embed.v1'` and a per-mount cryptographic `channelNonce`, verified alongside `event.origin` and `event.source`.
5. **De-identified Clinical Inputs Only:** SDK methods accept biological parameters (`ageDays`, `sex`, `weightKg`, `heightCm`, `gestationalAgeDays`, `allergyKeys`)—never patient names, medical record numbers, phone numbers, or addresses (`422 PHI_NOT_PERMITTED_ON_COMMERCIAL_GATEWAY`).

## Installation

Install the packages needed for your runtime with `npm`, `pnpm`, `yarn`, `bun`, or `deno`:

```bash
# TypeScript SDK (server-side & DPoP)
npm install @crosdat/sdk

# Framework-free Web Components & iframe bridge
npm install @crosdat/embed @crosdat/sdk

# React 18/19 embeds & headless hooks
npm install @crosdat/react @crosdat/sdk

# Standalone MCP stdio server
npx -y @crosdat/mcp
```

`pnpm add`, `yarn add`, `bun add`, and `deno add npm:...` (plus `pnpm dlx @crosdat/mcp`, `yarn dlx @crosdat/mcp`, `bunx @crosdat/mcp`, and `deno run -A npm:@crosdat/mcp`) are equally supported.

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
        "CROSDAT_API_KEY": "ck_live_...",
        "CROSDAT_API_BASE_URL": "https://api.crosdat.com/api/v1"
      }
    }
  }
}
```

Remote Streamable-HTTP (`2025-06-18`) agents connect to `https://api.crosdat.com/api/v1/mcp` with `Authorization: Bearer <apiKey>` (or `DPoP <sessionToken>` + `DPoP: <dpop+jwt>`).

## All 15 `EmbedModuleKind` Modules

Every module mounts at `https://embed.crosdat.com/embed/<module>#crosdat=<base64url>`:

| Module ID (`EmbedModuleKind`) | React Component (`@crosdat/react`) | Purpose |
| --- | --- | --- |
| `clerking` | `<ClerkingEmbed />` | Structured paediatric, neonatal, and obstetric clerking, danger-sign triage, and ranked differentials (pass opt-in `allowMicrophone` or `allow-microphone` to enable `allow="microphone"` for voice/ambient clerking) |
| `growth-chart` | `<GrowthChartEmbed />` | WHO (0–19y), CDC (0–20y incl. 2022 extended BMI), Fenton Preterm (22–50w), INTERGROWTH-21st, Down, and Turner growth curves |
| `clinical-calculators` | `<ClinicalCalculatorsEmbed />` | Deterministic bedside calculators (Apgar, Ballard, Downes, Silverman-Andersen, Blantyre, pSOFA, Schwartz eGFR, Holliday-Segar, Bhutani, and more) |
| `dose-prescriber` | `<DosePrescriberEmbed />` | Weight-, age-, and indication-specific dosing, max-dose capping, continuous IV infusion recipes, ISMP Tall-Man lettering, and WHO AWaRe badges |
| `neonatal-tpn` | `<NeonatalTpnEmbed />` | Neonatal parenteral nutrition compounding, GIR, osmolarity, and calcium-phosphate safety checks |
| `clinical-guide` | `<ClinicalGuideEmbed />` | Cited clinical playbooks with ICD-11, SNOMED CT GPS, ICD-10, LOINC, RxNorm, and WHO ATC codes |
| `evidence-ask` | `<ClinicalEvidenceAskEmbed />` | Citation-locked clinical reference evidence explorer backed by curated guidelines and deterministic tools |
| `labour-care-guide` | `<LabourCareGuideEmbed />` | WHO Labour Care Guide chart and observation form |
| `imaging-report` | `<ImagingReportEmbed />` | Structured chest X-ray (`CHEST_XRAY`), abdominal ultrasound (`ABDOMINAL_ULTRASOUND`), and obstetric ultrasound (`OBSTETRIC_ULTRASOUND`) reports |
| `lab-result-check` | `<LabResultCheckEmbed />` | Laboratory results graded by age, sex, and pregnancy |
| `vaccine-schedule` | `<VaccineScheduleEmbed />` | Routine vaccine schedule with overdue, due, upcoming, and given doses |
| `early-warning` | `<EarlyWarningEmbed />` | PEWS, NEWS2, and obstetric early-warning (MEOWS) scores |
| `blood-compatibility` | `<BloodCompatibilityEmbed />` | ABO and RhD blood component compatibility checker with neonatal dual-group rules and emergency-release guidance |
| `scan-viewer` | `<ScanViewerEmbed />` | Client-side DICOM scan viewer for local or host-loaded studies without server upload |
| `caregiver-return-sheet` | `<CaregiverReturnSheetEmbed />` | Guideline-anchored caregiver discharge urgent-return sheet with source citations and clinician-review disclaimer |

## Appearance Presets & Design Tokens (`AppearanceConfig`)

- **5 built-in presets (`AppearanceThemePreset`):** `crosdat-light`, `crosdat-dark`, `neutral-dark`, `neutral-clinical`, `high-contrast`.
- **12 design-token variables (`AppearanceVariables`):** `colorPrimary`, `colorBackground`, `colorSurface`, `colorText`, `colorTextMuted`, `colorDanger`, `colorWarning`, `colorBorder`, `fontFamily`, `fontFamilyMono`, `borderRadius`, and `density` (`'compact' | 'comfortable' | 'touch'`). Mapped onto `--crosdat-*` CSS custom properties and `data-crosdat-theme` / `data-crosdat-density` attributes.
- **Additional controls:** `elements` (slot class overrides), `labels` (UI label overrides), `hideBranding` (requires white-label entitlement; source citations stay visible), and `hideFeedback`.

## Events, Webhooks & Error Codes

- **Embed `postMessage` & DOM events:** `READY` (`crosdat:ready`), `RESIZE`, `CLINICAL_OUTPUT` (`crosdat:output`), `SAFETY_ALERT` (`crosdat:alert`), `ANALYTICS_EVENT` (`crosdat:analytics`), `FEEDBACK` (`crosdat:feedback`), and `ERROR` (`crosdat:error`, including `INVALID_JSON_ATTRIBUTE` and `EMBED_RUNTIME_ERROR`).
- **Signed outbound webhooks (configured in `portal.crosdat.com`):** Dispatched with headers `X-Crosdat-Event`, `X-Crosdat-Delivery`, and `X-Crosdat-Signature: t=<unix_seconds>,v1=<hmac_sha256_hex>` (HMAC-SHA256 over `${timestamp}.${rawBody}`, emitting dual `v1=` signatures during 24-hour secret rotation windows). Supported event types: `usage.threshold`, `usage.cap_reached`, `key.rotated`, `invoice.paid`, `portal.ping`, and `webhook.test`.
- **HTTP gateway errors (`CrosdatApiError`):** Automatic retry on `429`, `502`, `503`, and `504` (`maxRetries = 2` default). Typed error codes include `PHI_NOT_PERMITTED_ON_COMMERCIAL_GATEWAY` (`422`), `IP_KEY_INVALID`, `IP_SESSION_INVALID`, `IP_DPOP_INVALID`, `IP_DPOP_REPLAY_DETECTED`, `IP_SCRAPING_DETECTED`, `LICENSEE_ORIGIN_DENIED`, `LICENSEE_KILL_SWITCH_ACTIVE`, `LICENSEE_SPEND_CAP_EXCEEDED`, `QUOTA_EXCEEDED`, `DEMO_SANDBOX_RATE_LIMIT_EXCEEDED`, `DEMO_SANDBOX_ENDPOINT_FORBIDDEN`, `CLINICAL_CONCEPT_NOT_FOUND`, and `BAD_REQUEST`.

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
