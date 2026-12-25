---
name: crosdat-sdk
description: Integrate crosdat deterministic clinical decision support, runtime UI embeds, headless React hooks, and MCP clinical tools using @crosdat/sdk, @crosdat/embed, @crosdat/react, and @crosdat/mcp.
---

# crosdat SDK Integration Skill

Use this skill when scaffolding or integrating **crosdat** clinical capabilities into a host EHR, hospital portal, React workspace, vanilla web app, or AI agent runtime.

## Package Selection

| Need | Package | Docs |
| --- | --- | --- |
| Typed HTTP + RFC 9449 DPoP client & session minting | `@crosdat/sdk` | https://crosdat.com/docs/sdk |
| Framework-free `<crosdat-clinical-embed>` Web Component & iframe bridge | `@crosdat/embed` | https://crosdat.com/docs/embeds |
| React 18/19 `<*Embed />` components & `@crosdat/react/headless` hooks | `@crosdat/react` | https://crosdat.com/docs/embeds |
| Model Context Protocol (`2025-06-18` Streamable-HTTP & stdio) server | `@crosdat/mcp` | https://crosdat.com/docs/mcp |

## Security & De-Identification Rules

1. **Keep `ck_live_*` and `ck_test_*` server-side only.** Mint short-lived browser `sessionToken`s from your backend with `client.createEmbedSession({ module, origin, dpopJwkThumbprint })`.
2. **Send de-identified biological parameters only.** Pass `ageDays`, `sex`, `weightKg`, `heightCm`, `headCircumferenceCm`, `muacCm`, `gestationalAgeDays`, and `allergyKeys`. Never transmit names, hospital numbers, phone numbers, or addresses.
3. **Use commercial defaults.** Production REST API: `https://api.crosdat.com/api/v1`; Streamable-HTTP MCP: `https://api.crosdat.com/api/v1/mcp`; runtime embeds: `https://embed.crosdat.com`.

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

## 2. React Integration (`@crosdat/react`)

```tsx
import {
  CrosdatClinicalProvider,
  DosePrescriberEmbed,
  GrowthChartEmbed,
} from '@crosdat/react';
import { useDosePrescriber } from '@crosdat/react/headless';

export function PaediatricPanel({ sessionToken }: { sessionToken: string }) {
  const patient = { ageDays: 420, sex: 'FEMALE' as const, weightKg: 9.6 };

  return (
    <CrosdatClinicalProvider
      sessionToken={sessionToken}
      appearance={{ theme: 'neutral-clinical', variables: { colorPrimary: '#0f766e' } }}
    >
      <GrowthChartEmbed patientContext={patient} />
      <DosePrescriberEmbed patientContext={patient} medicationKey="amoxicillin" />
    </CrosdatClinicalProvider>
  );
}
```

Available embed components: `<ClerkingEmbed />`, `<GrowthChartEmbed />`, `<ClinicalCalculatorsEmbed />`, `<DosePrescriberEmbed />`, `<NeonatalTpnEmbed />`, `<ClinicalGuideEmbed />`, `<ClinicalEvidenceAskEmbed />`, `<LabourCareGuideEmbed />`, `<ImagingReportEmbed />`, `<LabResultCheckEmbed />`, `<VaccineScheduleEmbed />`, `<EarlyWarningEmbed />`, `<BloodCompatibilityEmbed />`, `<ScanViewerEmbed />`.

Available headless hooks (`@crosdat/react/headless`): `useClerkingSession`, `useDosePrescriber`, `useGrowthChart`, `useClinicalCalculator`, `useNeonatalTpn`, `useClinicalEvidenceAsk`.

## 3. Framework-Free Web Component (`@crosdat/embed`)

```ts
import { registerClinicalEmbedElement } from '@crosdat/embed';

registerClinicalEmbedElement();
```

```html
<crosdat-clinical-embed
  module="growth-chart"
  session-token="eyJ..."
  theme="neutral-clinical"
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
        "CROSDAT_API_KEY": "ck_live_replace_me"
      }
    }
  }
}
```

Or connect directly over Streamable-HTTP (`2025-06-18`) at `https://api.crosdat.com/api/v1/mcp` or embed `handleMcpHttpRequest(createClinicalKnowledgeMcpServer({ transport }), req)` inside any Node server.
