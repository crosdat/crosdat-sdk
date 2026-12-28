# `@crosdat/embed`

`@crosdat/embed` provides a framework-free HTML Custom Element (`<crosdat-clinical-embed>`), imperative DOM mounter (`mountClinicalEmbed`), and origin + nonce verified `postMessage` bridge (`@crosdat/embed/frame`) for **crosdat** runtime clinical modules served from `https://embed.crosdat.com`.

Full documentation: [https://crosdat.com/docs/embeds](https://crosdat.com/docs/embeds) · Register up to 2 non-production origins and mint `ck_test_*` sandbox keys at [https://portal.crosdat.com](https://portal.crosdat.com)

## Installation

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

## Imperative DOM Mounting

```ts
import { mountClinicalEmbed } from '@crosdat/embed';

// embedBaseUrl defaults to DEFAULT_EMBED_BASE_URL ('https://embed.crosdat.com').
const embed = mountClinicalEmbed(document.getElementById('chart')!, {
  module: 'growth-chart',
  sessionToken,
  patientContext: { ageDays: 365, sex: 'FEMALE', weightKg: 8.9, heightCm: 73.2 },
  appearance: { theme: 'neutral-clinical' },
  ai: { mode: 'crosdat-cloud', voiceEnabled: true, ambientEnabled: false },
  onClinicalOutput: (result) => console.log(result),
});

// Live context updates without reloading the iframe:
embed.updatePatientContext({ ageDays: 395, sex: 'FEMALE', weightKg: 9.3, heightCm: 74.5 });
```

## Data for the diagnostic modules

These modules read their data from `patientContext` and return results through `onClinicalOutput`. Nothing is stored, and no name or record number is ever needed.

| Module | Reads from `patientContext` | Returns |
| --- | --- | --- |
| `labour-care-guide` | `labourObservations`, `birthAt` | Each saved reading (`action: 'saved'`) |
| `imaging-report` | — (`targetSlug` picks the report) | The finished report (`action: 'saved'`) |
| `lab-result-check` | `ageDays`, `sex`, `pregnancyContext` (`targetSlug` picks the test) | Grades for each value |
| `vaccine-schedule` | `ageDays`, `immunisations` | Each scheduled dose with its status |
| `early-warning` | `ageDays`, `sex`, `pregnancyContext`, `vitalSigns` | The PEWS, NEWS2, or MEOWS scale and score |
| `blood-compatibility` | — (`targetSlug` picks the component) | Compatibility verdict, safety alerts, and emergency-release guidance |
| `scan-viewer` | — (`targetSlug` hints the DICOM modality) | Viewer events (never carries pixel data or identifiers) |
| `caregiver-return-sheet` | — (`targetSlug` picks the playbook slug) | Printable guideline-anchored urgent-return sheet and clinician-review disclaimer |

## Custom Element (`<crosdat-clinical-embed>`)

Supports string attributes plus JSON-encoded `patient-context`, `facility-overrides`, `growth-options`, and `ai` attributes (and matching JS property setters `element.patientContext`, `element.facilityOverrides`, and `element.ai`, which queue updates until frame readiness).

```ts
import { registerClinicalEmbedElement } from '@crosdat/embed';

registerClinicalEmbedElement();
```

```html
<crosdat-clinical-embed
  embed-base-url="https://embed.crosdat.com"
  module="clinical-calculators"
  target-slug="apgar"
  session-token="eyJ..."
  theme="neutral-clinical"
  patient-context='{"ageDays":400,"sex":"MALE","weightKg":10}'
></crosdat-clinical-embed>
```

Dispatches `crosdat:ready`, `crosdat:output`, `crosdat:alert`, `crosdat:analytics`, `crosdat:feedback`, and `crosdat:error` DOM `CustomEvent`s.

## Legal

Governed by the [crosdat Developer, API, SDK, Embed, and MCP Terms](https://crosdat.com/developers/terms) and [Privacy Policy](https://crosdat.com/privacy).
