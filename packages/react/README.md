# `@crosdat/react`

`@crosdat/react` provides `<CrosdatClinicalProvider>`, managed `<*Embed />` iframe components, and zero-DOM headless clinical hooks (`@crosdat/react/headless`) for React 18 and React 19 applications integrating **crosdat** clinical intelligence.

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

## Managed Runtime Embeds (`@crosdat/react`)

`<CrosdatClinicalProvider>` defaults `embedBaseUrl` to `https://embed.crosdat.com` and `apiBaseUrl` to `https://api.crosdat.com/api/v1`:

- `<ClerkingEmbed />`
- `<GrowthChartEmbed />`
- `<ClinicalCalculatorsEmbed calculatorSlug="..." />`
- `<DosePrescriberEmbed medicationKey="..." />`
- `<NeonatalTpnEmbed />`
- `<ClinicalGuideEmbed playbookSlug="..." />`
- `<ClinicalEvidenceAskEmbed contextSlug="..." />`
- `<LabourCareGuideEmbed />`
- `<ImagingReportEmbed templateId="..." />`
- `<LabResultCheckEmbed investigationKey="..." />`
- `<VaccineScheduleEmbed />`
- `<EarlyWarningEmbed />`
- `<BloodCompatibilityEmbed component="..." />`
- `<ScanViewerEmbed modality="..." />`
- `<CaregiverReturnSheetEmbed playbookSlug="..." />`

## Zero-DOM Headless Hooks (`@crosdat/react/headless`)

Build completely bespoke EHR forms and clinical workflows while delegating deterministic medical calculations, max-dose caps, z-scores, citation-locked evidence Q&A, prescribing safety, terminology checks, and coded attribution to **crosdat**:

- `useClerkingSession()`
- `useDosePrescriber()`
- `useGrowthChart()`
- `useClinicalCalculator()`
- `useNeonatalTpn()`
- `useClinicalEvidenceAsk()`
- `useInvestigationCheck()`
- `useBloodCompatibility()`
- `useImmunisationSchedule()`
- `useGuidelineSearch()`
- `useEarlyWarning()`
- `useLabourCareGuide()`
- `useClinicalCatalog(kind)`
- `usePrescribingSafetyCheck()`
- `useTerminologyValidation()`
- `useTerminologyNormalize()`
- `useCaregiverReturnSheet()`

```tsx
import { useDosePrescriber } from '@crosdat/react/headless';

export function CustomOrderRow({ weightKg }: { weightKg: number }) {
  const { data, isLoading, evaluate } = useDosePrescriber();

  return (
    <div>
      <button
        type="button"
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
      {data ? <strong>{data.calculatedSingleDose} {data.doseUnit}</strong> : null}
    </div>
  );
}
```

## Legal

Governed by the [crosdat Developer, API, SDK, Embed, and MCP Terms](https://crosdat.com/developers/terms) and [Privacy Policy](https://crosdat.com/privacy).
