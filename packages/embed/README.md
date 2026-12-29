# `@crosdat/embed`

`@crosdat/embed` provides a framework-free HTML Custom Element (`<crosdat-clinical-embed>`), imperative DOM mounter (`mountClinicalEmbed`), and origin + `channelNonce` verified `postMessage` bridge (`@crosdat/embed/frame`) for **crosdat** runtime clinical modules served from `https://embed.crosdat.com`.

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

## Canonical `/embed/<module>` URL & `#crosdat=` Bootstrap Contract

- `DEFAULT_EMBED_BASE_URL` is `'https://embed.crosdat.com'`.
- `mountClinicalEmbed()` resolves `<embedBaseUrl>/embed/<module>#crosdat=<base64url>` whether `embedBaseUrl` omits `/embed` (such as `https://embed.crosdat.com`) or already ends with `/embed` (such as `http://127.0.0.1:18081/embed`).
- The iframe mounts with `sandbox="allow-scripts allow-same-origin allow-forms"` and `referrerpolicy="no-referrer"`.
- Zero third-party cookies are used. Initial bootstrap credentials (`module`, `sessionToken`, `parentOrigin`, `channelNonce`, `appearance`, `patientContext`, `facilityOverrides`, `growthOptions`, `targetSlug`, `apiBaseUrl`, `ai`) travel in the URL `#crosdat=<base64url>` fragment, which `consumeBootstrapFragment()` immediately scrubs from the address bar via `window.history.replaceState` (with an in-memory `WeakMap` cache for React `StrictMode` double-mounts).

## All 15 `EmbedModuleKind` Modules

| Module ID (`EmbedModuleKind`) | Optional `targetSlug` | `patientContext` / Options | `onClinicalOutput` Payload |
| --- | --- | --- | --- |
| `clerking` | Complaint slug | `ageDays`, `sex`, `weightKg`, `allergyKeys` | Structured observations, triage priority, differentials, and plan |
| `growth-chart` | — | `ageDays`, `sex`, `weightKg`, `heightCm`, `headCircumferenceCm`, `muacCm`, `gestationalAgeDays`, `growthSeries`, `growthOptions` | Computed z-scores, percentiles, and chart state |
| `clinical-calculators` | Calculator slug (e.g. `apgar`) | `ageDays`, `sex`, `weightKg` | Score, severity interpretation, and citations |
| `dose-prescriber` | Medication key (e.g. `amoxicillin`) | `ageDays`, `sex`, `weightKg`, `allergyKeys` | Calculated dose, mL volume, infusion recipe, AWaRe badge, and alerts |
| `neonatal-tpn` | — | `ageDays`, `sex`, `weightKg`, `gestationalAgeDays` | Compounding bag breakdown, GIR, osmolarity, and Ca/PO4 warnings |
| `clinical-guide` | Playbook or drug slug | `ageDays`, `sex` | Selected playbook and coded terminology references |
| `evidence-ask` | Context playbook/complaint slug | `ageDays`, `sex`, `weightKg`, `ai` (`ClinicalAiHostOptions`) | Citation-locked answer, `[n]` citations, and deterministic tool outputs |
| `labour-care-guide` | — | `labourObservations`, `birthAt` | Saved intrapartum reading (`action: 'saved'`) and alert cues |
| `imaging-report` | `CHEST_XRAY` \| `ABDOMINAL_ULTRASOUND` \| `OBSTETRIC_ULTRASOUND` | `ageDays`, `sex` | Finished structured imaging report (`action: 'saved'`) |
| `lab-result-check` | Investigation key (e.g. `FULL_BLOOD_COUNT`) | `ageDays`, `sex`, `pregnancyContext` | Reference-range grades per analyte |
| `vaccine-schedule` | — | `ageDays`, `immunisations` | Overdue, due, upcoming, and given dose statuses |
| `early-warning` | — | `ageDays`, `sex`, `pregnancyContext`, `vitalSigns` | PEWS, NEWS2, or MEOWS score, risk tier, and escalation guidance |
| `blood-compatibility` | Component (`RED_CELLS`, `WHOLE_BLOOD`, `PLASMA`, `PLATELETS`, `CRYOPRECIPITATE`) | `ageDays`, `sex` | Compatibility verdict, safety alerts, and emergency-release guidance |
| `scan-viewer` | DICOM modality hint (e.g. `CT`, `CR`, `DX`, `US`) | — | Viewer lifecycle events (zero pixel data or patient identifiers) |
| `caregiver-return-sheet` | Playbook slug (e.g. `paediatric-pneumonia`) | `ageDays`, `sex` | Guideline-anchored urgent-return sheet HTML/Markdown and review notice |

## Imperative DOM Mounting (`mountClinicalEmbed`)

```ts
import { mountClinicalEmbed } from '@crosdat/embed';

// embedBaseUrl defaults to DEFAULT_EMBED_BASE_URL ('https://embed.crosdat.com'),
// mounting https://embed.crosdat.com/embed/growth-chart#crosdat=<base64url>.
const embed = mountClinicalEmbed(document.getElementById('chart')!, {
  module: 'growth-chart',
  sessionToken,
  patientContext: { ageDays: 365, sex: 'FEMALE', weightKg: 8.9, heightCm: 73.2 },
  appearance: {
    theme: 'neutral-clinical',
    variables: { colorPrimary: '#0f766e', density: 'compact' },
  },
  ai: { mode: 'crosdat-cloud', voiceEnabled: true, ambientEnabled: false },
  allowMicrophone: true, // opt-in: adds allow="microphone" to the iframe
  onReady: ({ module, heightPx, loadMs }) => console.log('Mounted', module, heightPx, loadMs),
  onClinicalOutput: (result) => console.log(result),
  onSafetyAlert: (alert) => console.warn(alert),
  onAnalyticsEvent: (event) => console.debug(event),
  onFeedback: (feedback) => console.info(feedback),
  onError: (err) => console.error(err.code, err.message),
});

// Live updates without reloading the iframe (queued automatically until READY):
embed.updatePatientContext({ ageDays: 395, sex: 'FEMALE', weightKg: 9.3, heightCm: 74.5 });
embed.updateAppearance({ theme: 'crosdat-dark' });
embed.updateGrowthOptions({ curveScale: 'sd', allowExports: true });
```

## `postMessage` Protocol (`crosdat.clinical.embed.v1`)

Every message on `CROSDAT_EMBED_CHANNEL` (`'crosdat.clinical.embed.v1'`) is verified against both `event.origin` (plus `event.source === iframe.contentWindow` on the host) and the per-mount `channelNonce`:

- **Host → Frame (`HostToFrameMessageKind`):** `UPDATE_APPEARANCE`, `UPDATE_CONTEXT`, `UPDATE_FACILITY_OVERRIDES`, `UPDATE_GROWTH_OPTIONS`, `PING`. Calls sent before `READY` are queued and flushed automatically once `READY` arrives.
- **Frame → Host (`FrameToHostMessageKind`):** `READY` (includes optional `loadMs` load-timing telemetry), `RESIZE`, `CLINICAL_OUTPUT`, `SAFETY_ALERT`, `ANALYTICS_EVENT`, `FEEDBACK`, `ERROR`.

## Custom Element (`<crosdat-clinical-embed>`)

Observed HTML attributes: `embed-base-url`, `api-base-url`, `module`, `session-token`, `target-slug`, `theme`, `hide-branding`, `hide-feedback`, `color-primary`, `primary-color`, `density`, `allow-microphone` (opt-in boolean granting `allow="microphone"` for voice or ambient clerking embeds), `growth-options`, `patient-context`, `facility-overrides`, and `ai`.

Matching JS property setters (`element.patientContext`, `element.facilityOverrides`, `element.ai`) push updates over `postMessage` (or trigger a remount for `ai`). Malformed JSON attributes dispatch a `crosdat:error` event with `code: 'INVALID_JSON_ATTRIBUTE'`.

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
  density="compact"
  allow-microphone
  patient-context='{"ageDays":400,"sex":"MALE","weightKg":10}'
></crosdat-clinical-embed>
```

Dispatches `crosdat:ready`, `crosdat:output`, `crosdat:alert`, `crosdat:analytics`, `crosdat:feedback`, and `crosdat:error` DOM `CustomEvent`s.

## Appearance Presets & CSS Variables (`@crosdat/embed/frame`)

- **5 presets (`AppearanceThemePreset`):** `crosdat-light`, `crosdat-dark`, `neutral-dark`, `neutral-clinical`, `high-contrast`.
- **12 `AppearanceVariables`:** `colorPrimary` (`--crosdat-color-primary`), `colorBackground` (`--crosdat-color-background`), `colorSurface` (`--crosdat-color-surface`), `colorText` (`--crosdat-color-text`), `colorTextMuted` (`--crosdat-color-text-muted`), `colorDanger` (`--crosdat-color-danger`), `colorWarning` (`--crosdat-color-warning`), `colorBorder` (`--crosdat-color-border`), `fontFamily` (`--crosdat-font-sans`), `fontFamilyMono` (`--crosdat-font-mono`), `borderRadius` (`--crosdat-radius`), and `density` (`data-crosdat-density`: `'compact' | 'comfortable' | 'touch'`).
- Frame-side hosts import `createEmbedFrameReceiver` and `applyAppearanceToElement` from `@crosdat/embed/frame`.

## Legal

Governed by the [crosdat Developer, API, SDK, Embed, and MCP Terms](https://crosdat.com/developers/terms) and [Privacy Policy](https://crosdat.com/privacy).
