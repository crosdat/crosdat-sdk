# `@crosdat/sdk`

`@crosdat/sdk` is the zero-dependency TypeScript client, RFC 9449 DPoP proof signer/verifier, and typed domain contract library for the **crosdat** clinical intelligence API (`https://api.crosdat.com/api/v1`).

Full documentation: [https://crosdat.com/docs/sdk](https://crosdat.com/docs/sdk) · Self-serve sandbox keys (`ck_test_*`, scoped keys, up to 2 non-production origins): [https://portal.crosdat.com](https://portal.crosdat.com)

## Installation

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

Subpath exports:

- `@crosdat/sdk` — `CrosdatClient`, `HttpClinicalTransport`, `createCrosdatClient`, `DEFAULT_API_BASE_URL`, `CROSDAT_SDK_VERSION`, `CrosdatApiError`, enums, DPoP helpers, and TypeScript DTOs (`EmbedTelemetryInput`, etc.).
- `@crosdat/sdk/dpop` — Standalone RFC 9449 DPoP proof utilities (`createDpopKeyPair`, `getOrCreateSessionDpopKeyPair`, `computeJwkThumbprint`, `normalizeDpopHtu`, `signDpopProof`, `verifyDpopProof`, `encodeBase64Url`, `decodeBase64Url`).
- `@crosdat/sdk/types` — Pure TypeScript type contracts.

## Authentication: `ck_test_*` Sandbox vs. `ck_live_*` Keys & RFC 9449 DPoP

| Mode | Credential | Where Allowed | Transport Headers |
| --- | --- | --- | --- |
| **Server-to-server (Live)** | `ck_live_*` | Backend services & MCP stdio | `Authorization: Bearer ck_live_...` |
| **Server-to-server (Sandbox)** | `ck_test_*` | Non-production backends (10 RPM / 2,000 monthly evals, up to 2 origins) | `Authorization: Bearer ck_test_...` |
| **Browser Embed / Thin-Slice** | `sessionToken` | Browser runtimes (minted via `createEmbedSession`) | `Authorization: DPoP <sessionToken>` + `DPoP: <dpop+jwt>` |

When `sessionToken` is passed to `createCrosdatClient({ sessionToken })`, `enableDpop` defaults to `true`. `HttpClinicalTransport` lazily creates or reuses a non-extractable ECDSA P-256 WebCrypto keypair (`getOrCreateSessionDpopKeyPair`, persisted in IndexedDB `crosdat-dpop-keys` with Web Locks coordination), binds `ath` and `cnf.jkt` (RFC 7638), echoes `DPoP-Nonce` rotation headers, and stamps `X-Crosdat-SDK: <clientName>/<clientVersion>` (`setClientInfo(name, version)`).

Never bundle `ck_live_*` or `ck_test_*` API keys into browser code.

## Complete Client Methods (`CrosdatClient`)

| Group | Methods & Endpoints |
| --- | --- |
| **Sessions, Telemetry & Feedback** | `createEmbedSession` (`POST /sessions`), `sendEmbedTelemetry` (`POST /embeds/telemetry`), `submitFeedback` (`POST /feedback`) |
| **Clerking & Guidelines** | `evaluateDifferentials` (`POST /clerking/evaluate`), `listClerkingComplaints` (`GET /clerking/complaints`), `searchGuidelines` (`GET /guidelines/search`), `listGuidelineCatalog` (`GET /guidelines/catalog`), `askClinicalEvidence` (`POST /evidence/ask`) |
| **Dosing, Safety & TPN** | `evaluateDose` (`POST /dosing/evaluate`), `listDosingMedications` (`GET /dosing/medications`), `checkPrescribingSafety` (`POST /prescribing/check-safety`), `evaluateNeonatalTpn` (`POST /tpn/evaluate`) |
| **Growth & Calculators** | `evaluateGrowth` (`POST /growth/evaluate`), `listGrowthStandards` (`GET /growth/standards`), `listCalculators` (`GET /calculators`), `evaluateCalculator` (`POST /calculators/:slug/evaluate`) |
| **Diagnostics, Maternal & Blood** | `listInvestigations` (`GET /investigations`), `evaluateInvestigation` (`POST /investigations/:key/evaluate`), `getImmunisationSchedule` (`GET /immunisations/schedule`), `evaluateBloodCompatibility` (`POST /blood/compatibility`), `evaluateEarlyWarning` (`POST /early-warning/evaluate`), `evaluateLabourCareGuide` (`POST /labour-care-guide/evaluate`) |
| **Terminology & Interop** | `validateTerminologyCode` (`POST /terminology/validate-code`), `lookupTerminologyCode` (`POST /terminology/lookup`), `translateTerminologyCode` (`POST /terminology/translate`), `normalizeClinicalTerm` (`POST /terminology/normalize`), `evaluateFhirBundle` (`POST /fhir/$evaluate`), `invokeCdsHook` (`POST /cds-services/:serviceId`) |
| **Caregiver & Offline** | `generateCaregiverReturnSheet` (`POST /caregiver-sheet/generate`), `requestBundleEnvelope` (`POST /bundle/envelope`) |

All endpoints enforce de-identified biological inputs (`ageDays`, `sex`, `weightKg`, `heightCm`, `gestationalAgeDays`, `allergyKeys`).

## Error Codes, Retries & Prescribing Safety Codes

`HttpClinicalTransport` retries transient `429`, `502`, `503`, and `504` responses with exponential backoff (`maxRetries` defaults to `2`) and throws [`CrosdatApiError`](./src/errors.ts) (`status`, `code`, `message`, `requestId`, `details`) on non-2xx responses:

- **Gateway & Auth Errors:** `PHI_NOT_PERMITTED_ON_COMMERCIAL_GATEWAY` (`422`), `IP_KEY_INVALID`, `IP_SESSION_INVALID`, `IP_DPOP_INVALID`, `IP_DPOP_REPLAY_DETECTED`, `IP_SCRAPING_DETECTED`, `LICENSEE_ORIGIN_DENIED`, `LICENSEE_KILL_SWITCH_ACTIVE`, `LICENSEE_SPEND_CAP_EXCEEDED`, `QUOTA_EXCEEDED` (`429`), `DEMO_SANDBOX_RATE_LIMIT_EXCEEDED`, `DEMO_SANDBOX_ENDPOINT_FORBIDDEN`, `CLINICAL_CONCEPT_NOT_FOUND`, `BAD_REQUEST`.
- **Prescribing Safety Alert Codes (`PrescribingAlertCode`):** `EXCEEDS_MAX_SINGLE_DOSE`, `EXCEEDS_MAX_DAILY_DOSE`, `ALLERGY_MATCH`, `ALLERGY_CROSS_REACTIVITY`, `PREGNANCY_SAFETY_ADVISORY`, `RENAL_DOSE_ADJUSTMENT`, `RENAL_CONTRAINDICATED`, `ROUTE_FORMULATION_MISMATCH`, `ROUTE_NOT_DEFAULT_FOR_DRUG`, `DUPLICATE_ACTIVE_ORDER`, `INTERACTION`.

## Usage

### Server-Side Dosing & Evidence Q&A

```ts
import { createCrosdatClient, CrosdatApiError } from '@crosdat/sdk';

// Uses DEFAULT_API_BASE_URL ('https://api.crosdat.com/api/v1') when baseUrl is omitted.
const client = createCrosdatClient({
  apiKey: process.env.CROSDAT_API_KEY,
});

try {
  const dose = await client.evaluateDose({
    patient: { ageDays: 180, sex: 'MALE', weightKg: 7.4 },
    medicationKey: 'gentamicin',
    route: 'IV',
  });
  console.log(dose.calculatedSingleDose, dose.doseUnit, dose.frequencyLabel);

  const evidence = await client.askClinicalEvidence({
    question: 'What is the initial IV artesunate dose for children under 20 kg?',
    patient: { ageDays: 900, sex: 'FEMALE', weightKg: 12 },
  });
  console.log(evidence.status, evidence.answerMarkdown, evidence.citations);
} catch (err) {
  if (err instanceof CrosdatApiError) {
    console.error(err.status, err.code, err.requestId, err.message);
  }
}
```

### Browser DPoP Session Minting & Verification

```ts
import { createDpopKeyPair, createCrosdatClient } from '@crosdat/sdk';

// Browser: generate a non-extractable ECDSA P-256 DPoP keypair
const dpopKeyMaterial = await createDpopKeyPair();

// Send dpopKeyMaterial.thumbprint (cnf.jkt) to your backend to call:
// await serverClient.createEmbedSession({ module: 'all', origin, dpopJwkThumbprint })
const browserClient = createCrosdatClient({
  sessionToken: mintedSessionToken,
  dpopKeyMaterial,
  enableDpop: true,
});
```

### Verifying Outbound Webhooks

Outbound webhooks configured in `portal.crosdat.com` (`usage.threshold`, `usage.cap_reached`, `key.rotated`, `invoice.paid`, `portal.ping`, `webhook.test`) include `X-Crosdat-Event`, `X-Crosdat-Delivery`, and `X-Crosdat-Signature: t=<unix_seconds>,v1=<hmac_sha256_hex>` signed over `${timestamp}.${rawBody}`:

```ts
import { createHmac, timingSafeEqual } from 'node:crypto';

export function verifyCrosdatWebhook(rawBody: string, signatureHeader: string, secret: string): boolean {
  const parts = signatureHeader.split(',');
  const timestamp = parts.find((p) => p.startsWith('t='))?.slice(2);
  const v1Sigs = parts.filter((p) => p.startsWith('v1=')).map((p) => p.slice(3));
  if (!timestamp || v1Sigs.length === 0) return false;

  const expected = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex');
  return v1Sigs.some((sig) => {
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    return a.length === b.length && timingSafeEqual(a, b);
  });
}
```

## Legal

Governed by the [crosdat Developer, API, SDK, Embed, and MCP Terms](https://crosdat.com/developers/terms) and [Privacy Policy](https://crosdat.com/privacy).
