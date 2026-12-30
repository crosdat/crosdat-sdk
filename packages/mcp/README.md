# `@crosdat/mcp`

`@crosdat/mcp` is the Model Context Protocol (MCP) server and extensible tool registry grounding AI clinical agents in deterministic **crosdat** paediatric and neonatal calculations, growth curves, and citation-locked clinical evidence rather than free-text mental arithmetic.

Full documentation: [https://crosdat.com/docs/mcp](https://crosdat.com/docs/mcp) · Remote Streamable-HTTP endpoint: `https://api.crosdat.com/api/v1/mcp` · Server Card: `https://api.crosdat.com/.well-known/mcp/server-card.json` · Sandbox keys (`ck_test_*`): [https://portal.crosdat.com](https://portal.crosdat.com)

## Installation

Run `@crosdat/mcp` directly without installing (see [Standalone CLI](#standalone-cli-crosdat-mcp)), or install it alongside `@crosdat/sdk` for programmatic composition:

```bash
# npm
npm install @crosdat/mcp @crosdat/sdk

# pnpm
pnpm add @crosdat/mcp @crosdat/sdk

# yarn
yarn add @crosdat/mcp @crosdat/sdk

# bun
bun add @crosdat/mcp @crosdat/sdk

# deno
deno add npm:@crosdat/mcp npm:@crosdat/sdk
```

## Exposed Reference Clinical Tools (21 Tools)

### Evaluation & Evidence Tools
1. `search_guidelines` — Retrieves cited excerpts from curated clinical guidelines, playbooks, and monographs (`query`, optional `ageDays`, `limit`).
2. `ask_clinical_evidence` — Answers clinical questions with citation-locked curated reference evidence, inline `[n]` citations, and deterministic tool calculations (`question`, optional `patient`, `contextSlugs`, `toolHints`, `vitals`, `calculatorInputs`, `maxCitations`), abstaining with `INSUFFICIENT_CURATED_EVIDENCE` when unsupported.
3. `evaluate_triage_and_differentials` — Evaluates emergency and priority danger signs, next discriminating bedside questions, and ranked differentials with ICD-11, SNOMED CT, and LOINC codes (`patient`, `complaintSlugs`, `presentKeys`, optional `absentKeys`, `measurements`).
4. `calculate_paediatric_dose` — Computes weight-, age-, and indication-specific doses, max-dose ceilings, measurable `mL` volumes, continuous IV infusion recipes, and WHO AWaRe categories (`patient`, `medicationKey`, optional `indication`, `route`, `formulationId`).
5. `calculate_neonatal_tpn` — Computes neonatal parenteral nutrition compounding volumes, GIR, osmolarity, and calcium-phosphate safety alerts (`patient`, `accessRoute`, `totalFluidMlPerKgDay`, `aminoAcidsGPerKgDay`, `lipidsGPerKgDay`, `targetGirMgKgMin`, optional electrolytes and enteral offset).
6. `compute_growth_zscore` — Computes anthropometric z-scores and percentiles across WHO Child Growth (0–19y), CDC Growth (0–20y including 2022 extended BMI), Fenton Preterm (22–50w), INTERGROWTH-21st, Down syndrome, and Turner syndrome references (`sex`, `measurements`, optional `gestationalAgeDays`, `conditionProfile`).
7. `run_clinical_calculator` — Runs deterministic bedside clinical calculators (`calculatorSlug`, `inputs`, optional `patient`).
8. `evaluate_blood_compatibility` — Evaluates ABO/RhD blood component compatibility with neonatal dual-group rules and emergency-release guidance (`component`, `donorGroup`, `recipientGroup`, optional `motherGroup`).
9. `evaluate_investigation` — Grades laboratory investigation values against age-, sex-, and pregnancy-specific reference ranges (`investigationKey`, `values`, `patient`).
10. `get_immunisation_schedule` — Returns the routine vaccine schedule with recommended and overdue thresholds.
11. `evaluate_early_warning` — Evaluates PEWS, NEWS2, and MEOWS early-warning scores, risk tiers, and escalation guidance (`vitals`, optional `scale`, `ageDays`, `pregnancyContext`).
12. `evaluate_labour_care_guide` — Evaluates WHO Labour Care Guide alerts, dilation stall thresholds, and early PPH risk (`observations`, optional `estimatedBloodLossMl`, `deliveryMode`, `birthAt`).

### Read-Only Discovery Tools
13. `list_calculators` — Lists available bedside calculators and required input fields.
14. `list_clerking_complaints` — Lists curated presenting complaints and key questions.
15. `list_dosing_medications` — Lists curated medications supported by dosing and prescribing safety tools.
16. `list_investigations` — Lists laboratory tests and gradable field keys.
17. `list_guideline_catalog` — Lists curated clinical playbooks and guideline hints.

### Commercial Intelligence & Safety Tools
18. `check_prescribing_safety` — Checks proposed medication orders for max-dose ceilings, allergy matches and cross-reactivity, pregnancy safety, renal adjustments, route mismatches, duplicates, and interactions (`orders`, `patient`, optional `allergyDrugKeys`, `allergyClasses`, `activeMedicationKeys`).
19. `validate_terminology_code` — Deterministically validates SNOMED CT (Verhoeff D5), LOINC (Mod-10), ICD-11, and RxNorm syntax plus active compiled bundle membership respecting export licence gates (`system`, `code`).
20. `normalize_clinical_term` — Normalizes free-text local clinical labels into ontology-verified standard codes with confidence and human-review flag (`term`, optional `domain`, `limit`).
21. `generate_caregiver_return_sheet` — Generates a guideline-anchored caregiver discharge urgent-return sheet with source citations and clinician-review disclaimer (`playbookSlug` or `conditionKey`, optional `ageGroup`, `language: 'en'`, `facilityDisplayFooter`).

## Exposed MCP Resources (4 Read-Only, Zero-AST Catalogs)

Capped at `250` items per read with zero AST rule expressions:

- `crosdat://catalog/calculators`
- `crosdat://catalog/complaints`
- `crosdat://catalog/medications`
- `crosdat://catalog/guidelines`

## Exposed MCP Workflow Prompts (5 Safety-Guarded Templates)

- `paediatric_triage_workflow` (`ageDays`, `complaint`)
- `safe_dose_and_check` (`medicationKey`, `weightKg`, `ageDays`)
- `evidence_grounded_brief` (`question`)
- `neonatal_tpn_review` (`weightKg`, `ageDays`, `accessRoute`)
- `obstetric_labour_check` (optional `estimatedBloodLossMl`)

## Transports & Protocol Versions

- **MCP Revisions (`SUPPORTED_MCP_PROTOCOL_VERSIONS`):** Negotiates `2025-06-18` (default `MCP_PROTOCOL_VERSION`, Streamable-HTTP), `2025-03-26`, and `2024-11-05`.
- **Streamable-HTTP (`handleMcpHttpRequest`):** Framework-agnostic stateless adapter handling `POST` JSON-RPC 2.0 single or batch envelopes, returning `202 Accepted` for notifications, `405 Method Not Allowed` for non-`POST` requests, `400 Bad Request` for unsupported `MCP-Protocol-Version` headers or parse errors, stamping `MCP-Protocol-Version`, and extracting W3C `traceparent` from `params._meta.traceparent` or HTTP `traceparent` headers.
- **Stdio Bridge (`runMcpStdioServer` / `startCliMcpServer`):** Newline-delimited JSON-RPC 2.0 over `stdin`/`stdout` using `CROSDAT_API_KEY` (`ck_live_*` or `ck_test_*`, `Bearer` auth without browser DPoP) and optional `CROSDAT_API_BASE_URL` (default `https://api.crosdat.com/api/v1`).

## Standalone CLI (`crosdat-mcp`)

```bash
# npm
CROSDAT_API_KEY="ck_live_..." npx -y @crosdat/mcp

# pnpm
CROSDAT_API_KEY="ck_live_..." pnpm dlx @crosdat/mcp

# yarn
CROSDAT_API_KEY="ck_live_..." yarn dlx @crosdat/mcp

# bun
CROSDAT_API_KEY="ck_live_..." bunx @crosdat/mcp

# deno
CROSDAT_API_KEY="ck_live_..." deno run -A npm:@crosdat/mcp
```

## Programmatic Composition

Downstream servers can compose additional domain-specific tools, resources, and prompts onto `ClinicalKnowledgeMcpServer` and wire `onTraceContext` and `onClientInfo` (used by `startCliMcpServer` to forward `X-Crosdat-SDK` client attribution on `initialize`):

```ts
import { createCrosdatClient } from '@crosdat/sdk';
import {
  createClinicalKnowledgeMcpServer,
  handleMcpHttpRequest,
  runMcpStdioServer,
} from '@crosdat/mcp';

const client = createCrosdatClient({
  baseUrl: 'https://api.crosdat.com/api/v1',
  apiKey: process.env.CROSDAT_API_KEY,
});

const server = createClinicalKnowledgeMcpServer({
  transport: client,
  onTraceContext: (ctx) => console.debug('MCP trace:', ctx.traceparent, ctx.method, ctx.toolName),
  onClientInfo: (info) => console.debug('MCP client:', info.name, info.version),
}).registerTool({
  name: 'get_formulary_policy_note',
  description: 'Fetches local antimicrobial stewardship contact hours.',
  inputSchema: { type: 'object', properties: {} },
  handler: async () => ({
    content: [{ type: 'text', text: 'Stewardship pharmacist on call 08:00–20:00.' }],
  }),
});

// Either bind stdio for local agent hosts:
runMcpStdioServer(server);

// Or adapt incoming HTTP requests inside any Node/Edge handler:
// const res = await handleMcpHttpRequest(server, { method: req.method, headers: req.headers, body });
```

## Legal

Governed by the [crosdat Developer, API, SDK, Embed, and MCP Terms](https://crosdat.com/developers/terms) and [Privacy Policy](https://crosdat.com/privacy).
