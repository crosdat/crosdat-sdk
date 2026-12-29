# `@crosdat/react`

`@crosdat/react` provides `<CrosdatClinicalProvider>`, 15 managed `<*Embed />` iframe components, and 17 zero-DOM headless clinical hooks (`@crosdat/react/headless`) for React 18 and React 19 applications integrating **crosdat** clinical intelligence.

Full documentation: [https://crosdat.com/docs/embeds](https://crosdat.com/docs/embeds) · Self-serve sandbox keys (`ck_test_*`) and origin allowlists: [https://portal.crosdat.com](https://portal.crosdat.com)

## Installation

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

## `<CrosdatClinicalProvider>`

Wraps any React subtree consuming `<*Embed />` components, `useCrosdatClinical()`, or `@crosdat/react/headless` hooks:

- `sessionToken` *(required)*: Short-lived browser session JWT minted server-side via `client.createEmbedSession(...)`.
- `embedBaseUrl`: Defaults to `https://embed.crosdat.com`. Modules mount at `<origin>/embed/<module>#crosdat=<base64url>`.
- `apiBaseUrl`: Defaults to `https://api.crosdat.com/api/v1` (with RFC 9449 DPoP enabled automatically).
- `client`: Optional pre-configured `CrosdatClient` (for custom transports or tests).
- `appearance`: Default `AppearanceConfig` (`theme`: `'crosdat-light' | 'crosdat-dark' | 'neutral-dark' | 'neutral-clinical' | 'high-contrast'`, `variables`, `elements`, `labels`, `hideBranding`, `hideFeedback`), merged per-embed.
- `facilityOverrides`: Default `FacilityClinicalOverridesInput` merged into child embeds and supported headless hooks.
- `onAnalyticsEvent`: Callback receiving PHI-sanitized `SanitizedAnalyticsEvent`s.

## All 15 Managed Runtime Embeds (`@crosdat/react`)

Every `<*Embed />` accepts `BaseClinicalEmbedProps` (`className`, `iframeTitle`, `minHeightPx`, `appearance`, `patientContext`, `facilityOverrides`, `ai`, `allowMicrophone`, `onReady`, `onOutput`, `onSafetyAlert`, `onFeedback`, `onError`):

| Component | `EmbedModuleKind` | Module-Specific Props |
| --- | --- | --- |
| `<ClerkingEmbed />` | `clerking` | `allowMicrophone?: boolean` *(inherited from `BaseClinicalEmbedProps`; grants `allow="microphone"` for voice/ambient clerking)* |
| `<GrowthChartEmbed />` | `growth-chart` | `growthOptions?: GrowthChartEmbedOptions` |
| `<ClinicalCalculatorsEmbed />` | `clinical-calculators` | `calculatorSlug?: string` |
| `<DosePrescriberEmbed />` | `dose-prescriber` | `medicationKey?: string` |
| `<NeonatalTpnEmbed />` | `neonatal-tpn` | — |
| `<ClinicalGuideEmbed />` | `clinical-guide` | `playbookSlug?: string` |
| `<ClinicalEvidenceAskEmbed />` | `evidence-ask` | `contextSlug?: string` |
| `<LabourCareGuideEmbed />` | `labour-care-guide` | — |
| `<ImagingReportEmbed />` | `imaging-report` | `templateId?: string` (`CHEST_XRAY`, `ABDOMINAL_ULTRASOUND`, `OBSTETRIC_ULTRASOUND`) |
| `<LabResultCheckEmbed />` | `lab-result-check` | `investigationKey?: string` |
| `<VaccineScheduleEmbed />` | `vaccine-schedule` | — |
| `<EarlyWarningEmbed />` | `early-warning` | — |
| `<BloodCompatibilityEmbed />` | `blood-compatibility` | `component?: string` |
| `<ScanViewerEmbed />` | `scan-viewer` | `modality?: string` |
| `<CaregiverReturnSheetEmbed />` | `caregiver-return-sheet` | `playbookSlug?: string` |

## All 17 Zero-DOM Headless Hooks (`@crosdat/react/headless`)

Each hook returns `{ data, isLoading, error, evaluate, reset }` (`HeadlessAsyncState<TResult>`):

- `useClerkingSession()` → `evaluateDifferentials`
- `useDosePrescriber()` → `evaluateDose` *(inherits provider `facilityOverrides`)*
- `useGrowthChart()` → `evaluateGrowth`
- `useClinicalCalculator()` → `evaluateCalculator`
- `useNeonatalTpn()` → `evaluateNeonatalTpn`
- `useClinicalEvidenceAsk()` → `askClinicalEvidence` *(inherits provider `facilityOverrides`)*
- `useInvestigationCheck()` → `evaluateInvestigation`
- `useBloodCompatibility()` → `evaluateBloodCompatibility`
- `useImmunisationSchedule()` → `getImmunisationSchedule`
- `useGuidelineSearch()` → `searchGuidelines`
- `useEarlyWarning()` → `evaluateEarlyWarning`
- `useLabourCareGuide()` → `evaluateLabourCareGuide`
- `useClinicalCatalog(kind)` → `'calculators' | 'complaints' | 'medications' | 'investigations' | 'guidelines'`
- `usePrescribingSafetyCheck()` → `checkPrescribingSafety` *(inherits provider `facilityOverrides`)*
- `useTerminologyValidation()` → `validateTerminologyCode`
- `useTerminologyNormalize()` → `normalizeClinicalTerm`
- `useCaregiverReturnSheet()` → `generateCaregiverReturnSheet`

```tsx
import { CrosdatClinicalProvider } from '@crosdat/react';
import { useDosePrescriber } from '@crosdat/react/headless';

export function CustomOrderRow({ weightKg }: { weightKg: number }) {
  const { data, isLoading, error, evaluate } = useDosePrescriber();

  return (
    <div>
      <button
        type="button"
        disabled={isLoading}
        onClick={() =>
          void evaluate({
            patient: { ageDays: 600, sex: 'MALE', weightKg },
            medicationKey: 'ceftriaxone',
            route: 'IV',
          })
        }
      >
        Compute Dose
      </button>
      {isLoading ? <span>Computing…</span> : null}
      {error ? <span>{error.message}</span> : null}
      {data ? <strong>{data.calculatedSingleDose} {data.doseUnit}</strong> : null}
    </div>
  );
}

export function App({ sessionToken }: { sessionToken: string }) {
  return (
    <CrosdatClinicalProvider sessionToken={sessionToken}>
      <CustomOrderRow weightKg={11.2} />
    </CrosdatClinicalProvider>
  );
}
```

## Legal

Governed by the [crosdat Developer, API, SDK, Embed, and MCP Terms](https://crosdat.com/developers/terms) and [Privacy Policy](https://crosdat.com/privacy).
