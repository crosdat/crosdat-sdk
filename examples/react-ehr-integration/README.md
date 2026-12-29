# React EHR Integration Example

Reference React component ([`ChartPanel.tsx`](./ChartPanel.tsx)) combining managed `@crosdat/react` iframe embeds with `@crosdat/react/headless` zero-DOM clinical hooks under a single `<CrosdatClinicalProvider>`.

## What It Demonstrates

- **`<CrosdatClinicalProvider>`**: Configures `embedBaseUrl` (default `https://embed.crosdat.com`, resolving embeds to `/embed/<module>#crosdat=<base64url>`), optional `apiBaseUrl` (default `https://api.crosdat.com/api/v1`), short-lived `sessionToken` (RFC 9449 DPoP enabled automatically), and global `appearance` tokens (`theme: 'neutral-clinical'`, `variables: { colorPrimary: '#0f766e', density: 'compact' }`).
- **Managed Runtime Embeds**: Renders `<GrowthChartEmbed />` and `<DosePrescriberEmbed medicationKey="amoxicillin" />` with de-identified `patientContext`.
- **Headless Hook (`useDosePrescriber`)**: Computes an IV gentamicin preview inside native host React markup without rendering an iframe.

## All 15 `@crosdat/react` Embed Components

`<ClerkingEmbed />`, `<GrowthChartEmbed />`, `<ClinicalCalculatorsEmbed />`, `<DosePrescriberEmbed />`, `<NeonatalTpnEmbed />`, `<ClinicalGuideEmbed />`, `<ClinicalEvidenceAskEmbed />`, `<LabourCareGuideEmbed />`, `<ImagingReportEmbed />`, `<LabResultCheckEmbed />`, `<VaccineScheduleEmbed />`, `<EarlyWarningEmbed />`, `<BloodCompatibilityEmbed />`, `<ScanViewerEmbed />`, `<CaregiverReturnSheetEmbed />`.

For a runnable local host app rendering all 15 components and headless API probes, see [`../host-app/`](../host-app/README.md).
