# crosdatSDK External Host Demo

Runnable host application demonstrating how an external hospital portal or EHR embeds **crosdat** clinical tools without touching crosdat internals:

- **React + Full SDK Suite (`/`)** — mounts all 15 clinical embed modules with a module filter, a `<crosdat-clinical-embed>` Web Component picker, an interactive headless HTTP gateway explorer, and a Sandbox mode toggle/indicator.
- **Vanilla HTML & Plain CSS (`/vanilla.html`)** — zero React or Tailwind; mounts featured embeds via `<crosdat-clinical-embed>` and `mountClinicalEmbed()`, provides a full 15-module catalog picker, and runs plain `fetch()` calls against `/api/v1/*`. Supports `?embedBaseUrl=...&apiBaseUrl=...&sandbox=true` query overrides alongside `api-base-url` attributes when targeting custom hosts.

## Supported Embed Modules (`EmbedModuleKind`)

Every module mounts chromelessly at `<embedOrigin>/embed/<module>#crosdat=<base64url>` (defaulting to `https://embed.crosdat.com/embed/<module>`):

| Module ID (`EmbedModuleKind`) | React component | Purpose |
| --- | --- | --- |
| `clerking` | `ClerkingEmbed` | Structured paediatric and neonatal clerking, danger-sign triage, and ranked differentials |
| `growth-chart` | `GrowthChartEmbed` | WHO (0–19y), CDC (0–20y), Fenton Preterm (22–50w), INTERGROWTH-21st, Down, and Turner growth curves |
| `clinical-calculators` | `ClinicalCalculatorsEmbed` | Deterministic bedside clinical calculators |
| `dose-prescriber` | `DosePrescriberEmbed` | Weight-, age-, and indication-specific dosing and continuous IV infusion recipes |
| `neonatal-tpn` | `NeonatalTpnEmbed` | Neonatal parenteral nutrition compounding, GIR, osmolarity, and safety checks |
| `clinical-guide` | `ClinicalGuideEmbed` | Cited clinical playbooks with standard terminology codes |
| `evidence-ask` | `ClinicalEvidenceAskEmbed` | Citation-locked clinical evidence Q&A explorer |
| `labour-care-guide` | `LabourCareGuideEmbed` | WHO Labour Care Guide chart and observation form |
| `imaging-report` | `ImagingReportEmbed` | Structured chest X-ray (`CHEST_XRAY`), abdominal ultrasound (`ABDOMINAL_ULTRASOUND`), and obstetric ultrasound (`OBSTETRIC_ULTRASOUND`) reports |
| `lab-result-check` | `LabResultCheckEmbed` | Laboratory result grading by age, sex, and pregnancy |
| `vaccine-schedule` | `VaccineScheduleEmbed` | Routine vaccine schedule with overdue, due, upcoming, and given doses |
| `early-warning` | `EarlyWarningEmbed` | PEWS, NEWS2, and obstetric early-warning (MEOWS) score calculators |
| `blood-compatibility` | `BloodCompatibilityEmbed` | ABO and RhD blood component compatibility checker with neonatal dual-group rules and emergency-release guidance |
| `scan-viewer` | `ScanViewerEmbed` | Client-side DICOM scan viewer for local or host-loaded studies without server upload |
| `caregiver-return-sheet` | `CaregiverReturnSheetEmbed` | Guideline-anchored caregiver discharge urgent-return sheet |

## Security, Session Minting & `postMessage` Bridge

- **Server-only API keys (`ck_test_*` / `ck_live_*`):** Vite dev-server middleware (`/__demo/mint-session` and `/__demo/hq/*`) reads `CROSDAT_DEMO_API_KEY` (or `CROSDAT_DEMO_LICENSEE_FILE`) and calls `POST /v1/sessions` server-side so secret keys are never bundled into browser code.
- **Zero-cookie `#crosdat=<base64url>` bootstrap:** The iframe URL carries the short-lived `sessionToken`, `parentOrigin`, and `channelNonce` in the `#crosdat=` fragment, which `consumeBootstrapFragment()` immediately scrubs via `history.replaceState`.
- **Verified `postMessage` (`crosdat.clinical.embed.v1`):** Every parent ↔ iframe message checks both `event.origin` and `channelNonce`. Outbound updates issued before `READY` are queued and flushed automatically on `READY`.
- **Appearance presets (`AppearanceThemePreset`):** `crosdat-light`, `crosdat-dark`, `neutral-dark`, `neutral-clinical`, and `high-contrast`, paired with semantic CSS variables (`colorPrimary`, `density`, `hideBranding`, `hideFeedback`).

## Self-Serve Sandbox Setup (`portal.crosdat.com`)

1. Sign in at [https://portal.crosdat.com](https://portal.crosdat.com) to create a self-serve developer workspace.
2. Mint a sandbox API key prefixed with `ck_test_*` (`10 RPM` and `2,000` monthly evaluations). Use **scoped keys** restricted to only the modules and endpoints your integration calls.
3. Register up to **2 non-production origins** (for example `http://127.0.0.1:18083` and `http://localhost:18083`) so browser embeds can frame and exchange `postMessage` events safely.

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `CROSDAT_DEMO_API_KEY` | Yes (or file below) | — | Server-side `ck_test_*` or `ck_live_*` licensee key used by Vite middleware |
| `CROSDAT_DEMO_LICENSEE_FILE` | Alternative | — | Path to JSON file containing `{ "apiKeySecret": "ck_test_..." }` |
| `CROSDAT_HQ_API_BASE` | No | `http://127.0.0.1:18080/api` | Gateway `/api` base (`https://api.crosdat.com/api` for cloud sandbox) |
| `HOST_DEMO_PORT` | No | `18083` | Local Vite dev-server port |

## Running Locally

Build `crosdat-sdk` workspace packages first:

```sh
cd ../.. && pnpm -r build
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

Toggle **Sandbox mode** in the toolbar (or append `?sandbox=true`) to switch browser embed/API base URLs to `https://embed.crosdat.com` (serving `/embed/<module>`) and `https://api.crosdat.com/api/v1` and surface the sandbox setup banner. Sessions minted with a `ck_test_*` key automatically display the Sandbox indicator.

Open the React suite at `http://127.0.0.1:18083/` or the vanilla HTML surface at `http://127.0.0.1:18083/vanilla.html`.
