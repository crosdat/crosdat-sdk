# crosdat SDK External Host Demo

Runnable host application demonstrating how an external hospital portal or EHR embeds **crosdat** clinical tools without touching crosdat internals:

- **React + Full SDK Suite (`/`)** — mounts the full clinical embed suite with a module filter and a `<crosdat-clinical-embed>` Web Component picker, plus an interactive headless HTTP gateway explorer and a Sandbox mode toggle/indicator.
- **Vanilla HTML & Plain CSS (`/vanilla.html`)** — zero React or Tailwind; mounts featured embeds via `<crosdat-clinical-embed>` and `mountClinicalEmbed()`, provides a full embed catalog picker, and runs plain `fetch()` calls against `/api/v1/*`. Supports `?embedBaseUrl=...&apiBaseUrl=...&sandbox=true` query overrides alongside `api-base-url` attributes when targeting custom hosts.

## Supported embed modules

| Module ID | React component | Purpose |
| --- | --- | --- |
| `clerking` | `ClerkingEmbed` | Structured paediatric and neonatal clerking, danger-sign triage, and ranked differentials |
| `growth-chart` | `GrowthChartEmbed` | WHO, CDC, Fenton Preterm, INTERGROWTH-21st, Down, and Turner growth curves |
| `clinical-calculators` | `ClinicalCalculatorsEmbed` | Deterministic bedside clinical calculators |
| `dose-prescriber` | `DosePrescriberEmbed` | Weight-, age-, and indication-specific dosing and infusion recipes |
| `neonatal-tpn` | `NeonatalTpnEmbed` | Neonatal parenteral nutrition compounding and safety checks |
| `clinical-guide` | `ClinicalGuideEmbed` | Cited clinical playbooks with standard terminology codes |
| `evidence-ask` | `ClinicalEvidenceAskEmbed` | Citation-locked clinical evidence Q&A explorer |
| `labour-care-guide` | `LabourCareGuideEmbed` | WHO Labour Care Guide chart and observation form |
| `imaging-report` | `ImagingReportEmbed` | Structured chest X-ray, abdominal, and obstetric ultrasound reports |
| `lab-result-check` | `LabResultCheckEmbed` | Laboratory result grading by age, sex, and pregnancy |
| `vaccine-schedule` | `VaccineScheduleEmbed` | Routine vaccine schedule with overdue, due, upcoming, and given doses |
| `early-warning` | `EarlyWarningEmbed` | PEWS, NEWS2, and obstetric early-warning (MEOWS) score calculators |
| `blood-compatibility` | `BloodCompatibilityEmbed` | ABO and RhD blood component compatibility checker with neonatal dual-group rules and emergency-release guidance |
| `scan-viewer` | `ScanViewerEmbed` | Client-side DICOM scan viewer for local or host-loaded studies without server upload |
| `caregiver-return-sheet` | `CaregiverReturnSheetEmbed` | Guideline-anchored caregiver discharge urgent-return sheet |

## Self-serve sandbox setup (`portal.crosdat.com`)

1. Sign in at [https://portal.crosdat.com](https://portal.crosdat.com) to create a self-serve sandbox account.
2. Mint a sandbox API key prefixed with `ck_test_*`. Use **scoped keys** restricted to only the modules and endpoints your integration calls.
3. Register up to **2 non-production origins** (for example `http://127.0.0.1:18083` and `http://localhost:18083`) so browser embeds can frame and postMessage safely.
4. Keep `ck_test_*` and `ck_live_*` keys strictly server-side. This demo reads `CROSDAT_DEMO_API_KEY` inside Vite dev-server middleware (`/__demo/mint-session` and `/__demo/hq/*`) and never bundles keys into browser code.

## Running locally

Build `crosdat-sdk` packages first:

```sh
cd ../.. && pnpm build
```

Then start the host demo dev server against the crosdat sandbox API:

```sh
CROSDAT_DEMO_API_KEY="ck_test_..." \
CROSDAT_HQ_API_BASE="https://api.crosdat.com/api" \
npx --yes vite --config vite.config.ts
```

Or target a local gateway instance:

```sh
CROSDAT_DEMO_API_KEY="ck_test_..." \
CROSDAT_HQ_API_BASE="http://127.0.0.1:18080/api" \
npx --yes vite --config vite.config.ts
```

Toggle **Sandbox mode** in the toolbar (or append `?sandbox=true`) to switch browser embed/API base URLs to `https://embed.crosdat.com` and `https://api.crosdat.com/api/v1` and surface the sandbox setup banner. Sessions minted with a `ck_test_*` key automatically display the Sandbox indicator.

Open the React suite at `http://127.0.0.1:18083/` or the vanilla HTML surface at `http://127.0.0.1:18083/vanilla.html`.
