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

## Highlights

- **Commercial Default Endpoint (`DEFAULT_API_BASE_URL`)** — Defaults `baseUrl` to `https://api.crosdat.com/api/v1` while allowing custom gateway overrides.
- **RFC 9449 DPoP Proof-of-Possession (`@crosdat/sdk/dpop`)** — Generates non-extractable WebCrypto ECDSA P-256 keypairs (`createDpopKeyPair`), computes RFC 7638 JWK SHA-256 thumbprints (`computeJwkThumbprint`), signs per-request `dpop+jwt` proofs with `ath` and `DPoP-Nonce` rotation (`signDpopProof`), and verifies proofs cryptographically (`verifyDpopProof`).
- **Complete Clinical Surface** — Typed methods for `createEmbedSession`, `evaluateDifferentials`, `evaluateDose`, `evaluateNeonatalTpn`, `evaluateGrowth`, `listCalculators`, `evaluateCalculator`, `searchGuidelines`, `askClinicalEvidence`, `evaluateBloodCompatibility`, `evaluateEarlyWarning`, `evaluateLabourCareGuide`, `checkPrescribingSafety`, `validateTerminologyCode`, `lookupTerminologyCode`, `translateTerminologyCode`, `normalizeClinicalTerm`, `evaluateFhirBundle`, `generateCaregiverReturnSheet`, `requestBundleEnvelope`, `invokeCdsHook`, and catalog discovery helpers (`listGrowthStandards`, `listClerkingComplaints`, `listDosingMedications`, `listGuidelineCatalog`, `listInvestigations`).
- **Host AI & Evidence Contracts** — Exports `EmbedModuleKind.EVIDENCE_ASK`, `ClinicalAiMode`, `EvidenceAnswerStatus`, and `ClinicalAiHostOptions` for configuring citation-locked Q&A and voice assistance.
- **Laboratory & Vaccine Reference** — `listInvestigations()`, `evaluateInvestigation()` (results graded by age, sex, and pregnancy), and `getImmunisationSchedule()`.
- **Pluggable `ClinicalTransport`** — Inject a custom transport for unit tests, sandboxes, or custom network adapters without mocking `fetch`.

## Usage

```ts
import { createCrosdatClient } from '@crosdat/sdk';

// Uses DEFAULT_API_BASE_URL ('https://api.crosdat.com/api/v1') when baseUrl is omitted.
const client = createCrosdatClient({
  apiKey: process.env.CROSDAT_API_KEY,
});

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
```

## Legal

Governed by the [crosdat Developer, API, SDK, Embed, and MCP Terms](https://crosdat.com/developers/terms) and [Privacy Policy](https://crosdat.com/privacy).
