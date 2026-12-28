# `@crosdat/mcp`

`@crosdat/mcp` is the Model Context Protocol (MCP) server and extensible tool registry grounding AI clinical agents in deterministic **crosdat** paediatric and neonatal calculations, growth curves, and citation-locked clinical evidence rather than free-text mental arithmetic.

Full documentation: [https://crosdat.com/docs/mcp](https://crosdat.com/docs/mcp) · Remote Streamable-HTTP endpoint: `https://api.crosdat.com/api/v1/mcp` · Sandbox keys (`ck_test_*`): [https://portal.crosdat.com](https://portal.crosdat.com)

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

## Exposed Reference Clinical Tools

### Evaluation & Evidence Tools
1. `search_guidelines` — Retrieves cited excerpts from curated clinical guidelines, playbooks, and monographs.
2. `ask_clinical_evidence` — Answers clinical questions with citation-locked curated reference evidence, inline `[n]` citations, and deterministic tool calculations (`POST /evidence/ask`).
3. `evaluate_triage_and_differentials` — Evaluates emergency and priority danger signs, next discriminating bedside questions, and ranked differentials with ICD-11, SNOMED CT, and LOINC codes.
4. `calculate_paediatric_dose` — Computes weight-, age-, and indication-specific doses, max-dose ceilings, measurable `mL` volumes, continuous IV infusion recipes, and WHO AWaRe categories.
5. `calculate_neonatal_tpn` — Computes neonatal parenteral nutrition compounding volumes, GIR, osmolarity, and calcium-phosphate safety alerts.
6. `compute_growth_zscore` — Computes anthropometric z-scores and percentiles across WHO Child Growth (0–19y), CDC Growth (0–20y including 2022 extended BMI), Fenton Preterm (22–50w), INTERGROWTH-21st, Down syndrome, and Turner syndrome references.
7. `run_clinical_calculator` — Runs deterministic bedside clinical calculators (Apgar, Ballard, Downes, Silverman-Andersen, Blantyre, pSOFA, Schwartz eGFR, Holliday-Segar, Bhutani bilirubin, and more).
8. `evaluate_blood_compatibility` — Evaluates ABO/RhD blood component compatibility with neonatal dual-group rules and emergency-release guidance.
9. `evaluate_investigation` — Grades laboratory investigation values against age-, sex-, and pregnancy-specific reference ranges.
10. `get_immunisation_schedule` — Returns the routine vaccine schedule with recommended and overdue thresholds.
11. `evaluate_early_warning` — Evaluates PEWS, NEWS2, and MEOWS early-warning scores, risk tiers, and escalation guidance.
12. `evaluate_labour_care_guide` — Evaluates WHO Labour Care Guide alerts, dilation stall thresholds, and early PPH risk.

### Read-Only Discovery Tools
13. `list_calculators` — Lists available bedside calculators and required input fields.
14. `list_clerking_complaints` — Lists curated presenting complaints and key questions.
15. `list_dosing_medications` — Lists curated medications supported by dosing and prescribing safety tools.
16. `list_investigations` — Lists laboratory tests and gradable field keys.
17. `list_guideline_catalog` — Lists curated clinical playbooks and guideline hints.

### Commercial Intelligence & Safety Tools
18. `check_prescribing_safety` — Checks proposed medication orders for max-dose ceilings, allergy matches and cross-reactivity, pregnancy safety, renal adjustments, route mismatches, duplicates, and interactions.
19. `validate_terminology_code` — Deterministically validates SNOMED CT (Verhoeff D5), LOINC (Mod-10), ICD-11, and RxNorm syntax plus active compiled bundle membership respecting export licence gates.
20. `normalize_clinical_term` — Normalizes free-text local clinical labels into ontology-verified standard codes with confidence and human-review flag.
21. `generate_caregiver_return_sheet` — Generates a guideline-anchored caregiver discharge urgent-return sheet with source citations and clinician-review disclaimer.

## Exposed MCP Resources (Read-Only, Zero-AST)

- `crosdat://catalog/calculators`
- `crosdat://catalog/complaints`
- `crosdat://catalog/medications`
- `crosdat://catalog/guidelines`

## Exposed MCP Workflow Prompts

- `paediatric_triage_workflow`
- `safe_dose_and_check`
- `evidence_grounded_brief`
- `neonatal_tpn_review`
- `obstetric_labour_check`

## Transports & Protocol Versions

- **MCP Revisions**: Negotiates `2025-06-18` (Streamable-HTTP), `2025-03-26`, and `2024-11-05` (`SUPPORTED_MCP_PROTOCOL_VERSIONS`), stamping the `MCP-Protocol-Version` header and extracting W3C `traceparent` from `params._meta` or HTTP headers.
- **Streamable-HTTP (`handleMcpHttpRequest`)**: Framework-agnostic adapter returning `{ status, headers, body }` for stateless `POST` JSON-RPC requests and `202` notifications.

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

Downstream servers can compose additional domain-specific tools, resources, and prompts onto `ClinicalKnowledgeMcpServer`:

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

const server = createClinicalKnowledgeMcpServer({ transport: client }).registerTool({
  name: 'get_formulary_policy_note',
  description: 'Fetches local antimicrobial stewardship contact hours.',
  inputSchema: { type: 'object', properties: {} },
  handler: async () => ({
    content: [{ type: 'text', text: 'Stewardship pharmacist on call 08:00–20:00.' }],
  }),
});

runMcpStdioServer(server);
```

## Legal

Governed by the [crosdat Developer, API, SDK, Embed, and MCP Terms](https://crosdat.com/developers/terms) and [Privacy Policy](https://crosdat.com/privacy).
