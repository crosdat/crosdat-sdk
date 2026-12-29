/**
 * Canonical MCP Prompt names exposed by {@link buildReferenceClinicalMcpPrompts}.
 */
export const ClinicalMcpPromptName = {
  PAEDIATRIC_TRIAGE_WORKFLOW: 'paediatric_triage_workflow',
  SAFE_DOSE_AND_CHECK: 'safe_dose_and_check',
  EVIDENCE_GROUNDED_BRIEF: 'evidence_grounded_brief',
  NEONATAL_TPN_REVIEW: 'neonatal_tpn_review',
  OBSTETRIC_LABOUR_CHECK: 'obstetric_labour_check',
} as const;
/** Canonical MCP Prompt identifier string. */
export type ClinicalMcpPromptName =
  (typeof ClinicalMcpPromptName)[keyof typeof ClinicalMcpPromptName];

/**
 * Single argument descriptor advertised in MCP `prompts/list`.
 */
export interface McpPromptArgument {
  name: string;
  description: string;
  required?: boolean;
}

/**
 * Single message entry returned by MCP `prompts/get`.
 */
export interface McpPromptMessage {
  role: 'user' | 'assistant';
  content: {
    type: 'text';
    text: string;
  };
}

/**
 * Registered safety-guarded MCP Prompt template definition.
 */
export interface McpPromptDefinition {
  name: string;
  description: string;
  arguments: McpPromptArgument[];
  buildMessages: (args: Record<string, string>) => McpPromptMessage[];
}

/**
 * Builds the 5 safety-guarded clinical workflow MCP Prompt templates.
 *
 * @returns Array of 5 {@link McpPromptDefinition} entries.
 */
export function buildReferenceClinicalMcpPrompts(): McpPromptDefinition[] {
  return [
    {
      name: ClinicalMcpPromptName.PAEDIATRIC_TRIAGE_WORKFLOW,
      description: 'Guides an AI assistant through structured paediatric triage, danger-sign checks, and early-warning scoring without guessing missing patient values.',
      arguments: [
        { name: 'ageDays', description: 'Chronological age in days (de-identified).', required: true },
        { name: 'complaint', description: 'Presenting complaint slug or plain label.', required: true },
      ],
      buildMessages: (args) => [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Perform a zero-PHI paediatric triage workflow for a child aged ${args.ageDays || '<ageDays>'} days presenting with ${args.complaint || '<complaint>'}. First call list_clerking_complaints if the slug is unconfirmed, then evaluate_triage_and_differentials and evaluate_early_warning (scale PEWS) using only explicitly supplied vitals and findings. Never fabricate missing measurements or patient identifiers. Conclude with red flags, discriminating questions, and cited guideline sources.`,
          },
        },
      ],
    },
    {
      name: ClinicalMcpPromptName.SAFE_DOSE_AND_CHECK,
      description: 'Chains weight-based paediatric dosing with deterministic prescribing safety checks (dose ceilings, allergies, renal, pregnancy, and duplicate/interaction checks).',
      arguments: [
        { name: 'medicationKey', description: 'Canonical medication key or slug.', required: true },
        { name: 'weightKg', description: 'Measured patient weight in kilograms.', required: true },
        { name: 'ageDays', description: 'Patient age in days.', required: true },
      ],
      buildMessages: (args) => [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Calculate and verify a safe dose for ${args.medicationKey || '<medicationKey>'} for a de-identified patient weighing ${args.weightKg || '<weightKg>'} kg and aged ${args.ageDays || '<ageDays>'} days. Do not do mental arithmetic. Call list_dosing_medications if needed, call calculate_paediatric_dose, then immediately call check_prescribing_safety with the proposed order and any explicitly stated allergies, active medications, or renal parameters. Surface all warnings and citations verbatim.`,
          },
        },
      ],
    },
    {
      name: ClinicalMcpPromptName.EVIDENCE_GROUNDED_BRIEF,
      description: 'Produces a citation-locked clinical brief anchored strictly to curated guideline passages and deterministic tool calculations.',
      arguments: [
        { name: 'question', description: 'Focused de-identified clinical question.', required: true },
      ],
      buildMessages: (args) => [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Answer this de-identified clinical question using only curated evidence: "${args.question || '<question>'}". Call ask_clinical_evidence (and search_guidelines if broader passage review is helpful). Preserve every inline [n] citation. If status is INSUFFICIENT_CURATED_EVIDENCE, state clearly that the curated bundle lacks sufficient evidence and abstain without improvising medical claims.`,
          },
        },
      ],
    },
    {
      name: ClinicalMcpPromptName.NEONATAL_TPN_REVIEW,
      description: 'Guides structured neonatal TPN compounding calculation and osmolarity/calcium-phosphate safety review.',
      arguments: [
        { name: 'weightKg', description: 'Neonate body weight in kilograms.', required: true },
        { name: 'ageDays', description: 'Neonate postnatal age in days.', required: true },
        { name: 'accessRoute', description: 'PERIPHERAL or CENTRAL line access.', required: true },
      ],
      buildMessages: (args) => [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Review neonatal TPN compounding for a neonate weighing ${args.weightKg || '<weightKg>'} kg, aged ${args.ageDays || '<ageDays>'} days, via ${args.accessRoute || 'PERIPHERAL'} access. Call calculate_neonatal_tpn only after confirming all required fluid, amino acid, lipid, and GIR targets are supplied by the clinician. Highlight osmolarity, GIR, and calcium-phosphate safety alerts alongside cited nutrition guidelines.`,
          },
        },
      ],
    },
    {
      name: ClinicalMcpPromptName.OBSTETRIC_LABOUR_CHECK,
      description: 'Evaluates intrapartum WHO Labour Care Guide observations and MEOWS maternal early-warning escalation criteria.',
      arguments: [
        { name: 'estimatedBloodLossMl', description: 'Optional cumulative blood loss in mL.', required: false },
      ],
      buildMessages: (args) => [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Perform a de-identified intrapartum safety review using evaluate_labour_care_guide (include estimatedBloodLossMl=${args.estimatedBloodLossMl || 'omit if unmeasured'}) and evaluate_early_warning (scale MEOWS) using only explicitly supplied observations. Flag dilation stall alerts, urgent maternal/fetal signs, and early PPH risk with guideline citations.`,
          },
        },
      ],
    },
  ];
}
