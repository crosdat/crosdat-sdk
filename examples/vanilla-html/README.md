# Vanilla HTML & Custom Element Example

Standalone HTML + ES module example showing how to mount **crosdat** clinical UIs without React or any build-time framework using `@crosdat/embed`.

## What It Demonstrates

1. **Short-lived session minting:** Fetches a browser `sessionToken` from your own backend proxy (`/api/crosdat/embed-session`), which calls `client.createEmbedSession({ module: 'all', origin })` using your server-side `CROSDAT_API_KEY` (`ck_test_*` or `ck_live_*`).
2. **Declarative `<crosdat-clinical-embed>` Web Component:** Switches dynamically across all 15 `EmbedModuleKind` modules (`clerking`, `growth-chart`, `clinical-calculators`, `dose-prescriber`, `neonatal-tpn`, `clinical-guide`, `evidence-ask`, `labour-care-guide`, `imaging-report`, `lab-result-check`, `vaccine-schedule`, `early-warning`, `blood-compatibility`, `scan-viewer`, `caregiver-return-sheet`) and mounts `<embedBaseUrl>/embed/<module>#crosdat=<base64url>`.
3. **Imperative `mountClinicalEmbed()`:** Mounts `dose-prescriber` with longitudinal `patientContext`, `AppearanceConfig` tokens (`theme: 'neutral-clinical'`), `onClinicalOutput`, and `onSafetyAlert`, plus deterministic `unmount()` cleanup on `beforeunload`.
4. **Backend HTTP proxy call:** Queries `/api/crosdat/hq/v1/guidelines/search` so secret API keys never enter browser JavaScript.

## Canonical URL & Attribute Reference

- `embed-base-url`: Defaults to `https://embed.crosdat.com`. `@crosdat/embed` normalizes this to `<origin>/embed/<module>#crosdat=<base64url>` whether `/embed` is omitted or included.
- `api-base-url`: Optional override for the API gateway inside the frame (defaults to `https://api.crosdat.com/api/v1`).
- `theme`: `crosdat-light`, `crosdat-dark`, `neutral-dark`, `neutral-clinical`, or `high-contrast`.
- DOM events dispatched on `<crosdat-clinical-embed>`: `crosdat:ready`, `crosdat:output`, `crosdat:alert`, `crosdat:analytics`, `crosdat:feedback`, `crosdat:error`.

For a runnable Vite dev-server setup with automatic sandbox session minting, see [`../host-app/`](../host-app/README.md).
