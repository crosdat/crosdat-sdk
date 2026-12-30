---
name: crosdat-sdk
description: Integrate crosdat deterministic clinical decision support, runtime UI embeds, headless React hooks, and MCP clinical tools using @crosdat/sdk, @crosdat/embed, @crosdat/react, and @crosdat/mcp.
---

# crosdatSDK Integration Skill

Use this skill when scaffolding or integrating **crosdat** clinical capabilities into a host EHR, hospital portal, React workspace, vanilla web app, or AI agent runtime.

## Package Selection

| Need | Package | Docs |
| --- | --- | --- |
| Typed HTTP + RFC 9449 DPoP client & session minting | `@crosdat/sdk` | https://crosdat.com/docs/sdk |
| Framework-free `<crosdat-clinical-embed>` Web Component & iframe bridge | `@crosdat/embed` | https://crosdat.com/docs/embeds |
| React 18/19 `<*Embed />` components & `@crosdat/react/headless` hooks | `@crosdat/react` | https://crosdat.com/docs/embeds |
| Model Context Protocol (`2025-06-18` Streamable-HTTP & stdio) server | `@crosdat/mcp` | https://crosdat.com/docs/mcp |

## Installation

```bash
# @crosdat/sdk
npm install @crosdat/sdk

# @crosdat/embed
npm install @crosdat/embed @crosdat/sdk

# @crosdat/react
npm install @crosdat/react @crosdat/sdk

# @crosdat/mcp (standalone CLI)
npx -y @crosdat/mcp
```

`pnpm`, `yarn`, `bun`, and `deno` commands are equally supported.

## Security, Keys & De-Identification Rules

1. **Keep `ck_live_*` and `ck_test_*` keys server-side only.** Mint short-lived browser `sessionToken`s from your backend with `client.createEmbedSession({ module, origin, dpopJwkThumbprint })`. Sandbox `ck_test_*` keys are provisioned at `https://portal.crosdat.com` with up to 2 non-production origins (`10 RPM` / `2,000` monthly evaluations).
2. **RFC 9449 DPoP in browsers:** When `sessionToken` is passed to `createCrosdatClient({ sessionToken })`, `HttpClinicalTransport` automatically uses `Authorization: DPoP <sessionToken>`, signs per-request `DPoP` (`dpop+jwt`) proofs with a non-extractable ECDSA P-256 key (`cnf.jkt`), and echoes `DPoP-Nonce` headers.
3. **Send de-identified biological parameters only:** Pass `ageDays`, `sex`, `weightKg`, `heightCm`, `headCircumferenceCm`, `muacCm`, `gestationalAgeDays`, `pregnancyContext`, and `allergyKeys`. Never transmit patient names, hospital numbers, phone numbers, or addresses (`422 PHI_NOT_PERMITTED_ON_COMMERCIAL_GATEWAY`).
4. **Canonical commercial URLs:**
   - REST API: `https://api.crosdat.com/api/v1` (`DEFAULT_API_BASE_URL`)
   - Streamable-HTTP MCP: `https://api.crosdat.com/api/v1/mcp`
   - Runtime embeds: `https://embed.crosdat.com` (`DEFAULT_EMBED_BASE_URL`), mounting modules at `https://embed.crosdat.com/embed/<module>#crosdat=<base64url>`

## 1. Server-Side Session Minting (`@crosdat/sdk`)

```ts
import { createCrosdatClient } from '@crosdat/sdk';

const crosdat = createCrosdatClient({
  apiKey: process.env.CROSDAT_API_KEY,
});

export async function mintClinicalSession(origin: string, dpopJwkThumbprint?: string) {
  return crosdat.createEmbedSession({
    module: 'all',
    origin,
    dpopJwkThumbprint,
  });
}
```

## 2. React Integration (`@crosdat/react` & `@crosdat/react/headless`)

```tsx
import {
  CrosdatClinicalProvider,
  DosePrescriberEmbed,
  GrowthChartEmbed,
} from '@crosdat/react';

export function PaediatricPanel({ sessionToken }: { sessionToken: string }) {
  const patient = { ageDays: 420, sex: 'FEMALE' as const, weightKg: 9.6 };

  return (
    <CrosdatClinicalProvider
      sessionToken={sessionToken}
      appearance={{ theme: 'neutral-clinical', variables: { colorPrimary: '#0f766e', density: 'compact' } }}
    >
      <GrowthChartEmbed patientContext={patient} />
      <DosePrescriberEmbed patientContext={patient} medicationKey="amoxicillin" />
    </CrosdatClinicalProvider>
  );
}
```

**All 15 embed components (`EmbedModuleKind`):**
`clerking` (`<ClerkingEmbed />`), `growth-chart` (`<GrowthChartEmbed />`), `clinical-calculators` (`<ClinicalCalculatorsEmbed />`), `dose-prescriber` (`<DosePrescriberEmbed />`), `neonatal-tpn` (`<NeonatalTpnEmbed />`), `clinical-guide` (`<ClinicalGuideEmbed />`), `evidence-ask` (`<ClinicalEvidenceAskEmbed />`), `labour-care-guide` (`<LabourCareGuideEmbed />`), `imaging-report` (`<ImagingReportEmbed />`), `lab-result-check` (`<LabResultCheckEmbed />`), `vaccine-schedule` (`<VaccineScheduleEmbed />`), `early-warning` (`<EarlyWarningEmbed />`), `blood-compatibility` (`<BloodCompatibilityEmbed />`), `scan-viewer` (`<ScanViewerEmbed />`), `caregiver-return-sheet` (`<CaregiverReturnSheetEmbed />`).

**All 17 headless hooks (`@crosdat/react/headless`):**
`useClerkingSession`, `useDosePrescriber`, `useGrowthChart`, `useClinicalCalculator`, `useNeonatalTpn`, `useClinicalEvidenceAsk`, `useInvestigationCheck`, `useBloodCompatibility`, `useImmunisationSchedule`, `useGuidelineSearch`, `useEarlyWarning`, `useLabourCareGuide`, `useClinicalCatalog`, `usePrescribingSafetyCheck`, `useTerminologyValidation`, `useTerminologyNormalize`, `useCaregiverReturnSheet`.

## 3. Framework-Free Web Component & `postMessage` Bridge (`@crosdat/embed`)

- Mounts `<embedOrigin>/embed/<module>#crosdat=<base64url>` inside a sandboxed `<iframe>` (`sandbox="allow-scripts allow-same-origin allow-forms"`, `referrerpolicy="no-referrer"`, plus opt-in `allow="microphone"` only when `allowMicrophone: true` or boolean attribute `allow-microphone` is set).
- `consumeBootstrapFragment()` scrubs `#crosdat=` immediately via `history.replaceState`.
- Every `postMessage` packet validates `event.origin`, `channel: 'crosdat.clinical.embed.v1'`, and `channelNonce`.
- `READY` (`onReady`) includes optional `loadMs` timing; `client.sendEmbedTelemetry(input)` reports non-billed PHI-free lifecycle beacons, and HTTP requests carry `X-Crosdat-SDK` client attribution.
- **Theme presets (`AppearanceThemePreset`):** `crosdat-light`, `crosdat-dark`, `neutral-dark`, `neutral-clinical`, `high-contrast`.
- **DOM `CustomEvent`s:** `crosdat:ready`, `crosdat:output`, `crosdat:alert`, `crosdat:analytics`, `crosdat:feedback`, `crosdat:error`.

```ts
import { registerClinicalEmbedElement } from '@crosdat/embed';

registerClinicalEmbedElement();
```

```html
<crosdat-clinical-embed
  embed-base-url="https://embed.crosdat.com"
  module="growth-chart"
  session-token="eyJ..."
  theme="neutral-clinical"
  density="compact"
></crosdat-clinical-embed>
```

## 4. Model Context Protocol (`@crosdat/mcp`)

Configure Claude Desktop, Cursor, Codex, or Windsurf over stdio:

```json
{
  "mcpServers": {
    "crosdat-clinical": {
      "command": "npx",
      "args": ["-y", "@crosdat/mcp"],
      "env": {
        "CROSDAT_API_KEY": "ck_live_replace_me",
        "CROSDAT_API_BASE_URL": "https://api.crosdat.com/api/v1"
      }
    }
  }
}
```

Or connect directly over Streamable-HTTP (`2025-06-18`) at `https://api.crosdat.com/api/v1/mcp` or embed `handleMcpHttpRequest(createClinicalKnowledgeMcpServer({ transport }), req)` inside any Node server. Exposes **21 tools**, **4 read-only zero-AST resources** (`crosdat://catalog/{calculators,complaints,medications,guidelines}`), and **5 clinical workflow prompts** (`paediatric_triage_workflow`, `safe_dose_and_check`, `evidence_grounded_brief`, `neonatal_tpn_review`, `obstetric_labour_check`).

## 5. Error Codes & Webhooks

- `CrosdatApiError` (`status`, `code`, `message`, `requestId`, `details`): handles `422 PHI_NOT_PERMITTED_ON_COMMERCIAL_GATEWAY`, `IP_KEY_INVALID`, `IP_SESSION_INVALID`, `IP_DPOP_INVALID`, `IP_DPOP_REPLAY_DETECTED`, `IP_SCRAPING_DETECTED`, `LICENSEE_ORIGIN_DENIED`, `LICENSEE_KILL_SWITCH_ACTIVE`, `LICENSEE_SPEND_CAP_EXCEEDED`, `429 QUOTA_EXCEEDED`, `DEMO_SANDBOX_RATE_LIMIT_EXCEEDED`, `DEMO_SANDBOX_ENDPOINT_FORBIDDEN`, `CLINICAL_CONCEPT_NOT_FOUND`, `BAD_REQUEST`.
- Outbound webhooks sign `${timestamp}.${rawBody}` with HMAC-SHA256 in `X-Crosdat-Signature: t=<unix>,v1=<hex>` alongside `X-Crosdat-Event` and `X-Crosdat-Delivery`.
