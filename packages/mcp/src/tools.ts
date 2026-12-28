import type {
  AskClinicalEvidenceInput,
  BloodCompatibilityEvaluationInput,
  CalculatorEvaluationInput,
  CaregiverReturnSheetInput,
  ClinicalTransport,
  DoseEvaluationInput,
  EarlyWarningEvaluationInput,
  EvaluateDifferentialsInput,
  FacilityClinicalOverridesInput,
  GrowthEvaluationInput,
  GuidelineSearchInput,
  InvestigationEvaluationInput,
  LabourCareGuideEvaluationInput,
  NeonatalTpnEvaluationInput,
  PrescribingSafetyCheckInput,
  TerminologyNormalizeInput,
  TerminologyValidateCodeInput,
} from '@crosdat/sdk';

/**
 * Canonical tool names exposed by the stateless crosdat Clinical Knowledge MCP server.
 */
export const ClinicalMcpToolName = {
  SEARCH_GUIDELINES: 'search_guidelines',
  ASK_CLINICAL_EVIDENCE: 'ask_clinical_evidence',
  EVALUATE_TRIAGE_AND_DIFFERENTIALS: 'evaluate_triage_and_differentials',
  CALCULATE_PAEDIATRIC_DOSE: 'calculate_paediatric_dose',
  CALCULATE_NEONATAL_TPN: 'calculate_neonatal_tpn',
  COMPUTE_GROWTH_ZSCORE: 'compute_growth_zscore',
  RUN_CLINICAL_CALCULATOR: 'run_clinical_calculator',
  EVALUATE_BLOOD_COMPATIBILITY: 'evaluate_blood_compatibility',
  EVALUATE_INVESTIGATION: 'evaluate_investigation',
  GET_IMMUNISATION_SCHEDULE: 'get_immunisation_schedule',
  EVALUATE_EARLY_WARNING: 'evaluate_early_warning',
  EVALUATE_LABOUR_CARE_GUIDE: 'evaluate_labour_care_guide',
  LIST_CALCULATORS: 'list_calculators',
  LIST_CLERKING_COMPLAINTS: 'list_clerking_complaints',
  LIST_DOSING_MEDICATIONS: 'list_dosing_medications',
  LIST_INVESTIGATIONS: 'list_investigations',
  LIST_GUIDELINE_CATALOG: 'list_guideline_catalog',
  CHECK_PRESCRIBING_SAFETY: 'check_prescribing_safety',
  VALIDATE_TERMINOLOGY_CODE: 'validate_terminology_code',
  NORMALIZE_CLINICAL_TERM: 'normalize_clinical_term',
  GENERATE_CAREGIVER_RETURN_SHEET: 'generate_caregiver_return_sheet',
} as const;
export type ClinicalMcpToolName =
  (typeof ClinicalMcpToolName)[keyof typeof ClinicalMcpToolName];

/**
 * JSON Schema descriptor advertised in MCP `tools/list` responses.
 */
export interface McpJsonSchema {
  type: 'object';
  properties: Record<string, unknown>;
  required?: string[];
  additionalProperties?: boolean;
}

/**
 * Single content block inside an MCP `CallToolResult`.
 */
export interface McpTextContent {
  type: 'text';
  text: string;
}

/**
 * Result returned by an MCP tool invocation.
 */
export interface McpCallToolResult {
  content: McpTextContent[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

/**
 * Registered MCP tool definition supporting both schema discovery and execution.
 */
export interface McpToolDefinition<TArgs = Record<string, unknown>> {
  /** Unique snake_case tool identifier. */
  name: string;
  /** Human-readable clinical description instructing the LLM when and how to call the tool. */
  description: string;
  /** JSON Schema validating the tool's input arguments. */
  inputSchema: McpJsonSchema;
  /** Async handler executing the deterministic tool calculation. */
  handler: (args: TArgs) => Promise<McpCallToolResult>;
}

const PATIENT_CONTEXT_SCHEMA = {
  type: 'object',
  description:
    'De-identified biological context (age in days, biological sex, weight, stature, gestation). Never send patient names, hospital numbers, or contact details.',
  properties: {
    ageDays: { type: 'number', minimum: 0, description: 'Chronological age in days.' },
    sex: { type: 'string', enum: ['MALE', 'FEMALE', 'INTERSEX', 'UNKNOWN'] },
    weightKg: { type: 'number', exclusiveMinimum: 0, description: 'Body weight in kilograms.' },
    heightCm: { type: 'number', exclusiveMinimum: 0, description: 'Length or height in cm.' },
    headCircumferenceCm: { type: 'number', exclusiveMinimum: 0 },
    muacCm: {
      type: 'number',
      exclusiveMinimum: 0,
      description: 'Mid-upper arm circumference (MUAC) in centimetres.',
    },
    motherHeightCm: {
      type: 'number',
      exclusiveMinimum: 0,
      description: "Biological mother's adult height in centimetres.",
    },
    fatherHeightCm: {
      type: 'number',
      exclusiveMinimum: 0,
      description: "Biological father's adult height in centimetres.",
    },
    gestationalAgeDays: {
      type: 'number',
      minimum: 140,
      maximum: 315,
      description: 'Gestational age at birth in total days (for neonates/preterm).',
    },
    allergyKeys: {
      type: 'array',
      items: { type: 'string' },
      description: 'Known allergy catalog keys in UPPER_SNAKE_CASE.',
    },
  },
  required: ['ageDays', 'sex'],
} as const;

function toStructuredToolResult(value: unknown): McpCallToolResult {
  const structured =
    value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : { result: value };
  return {
    content: [{ type: 'text', text: JSON.stringify(value, null, 2) }],
    structuredContent: structured,
  };
}

/**
 * Builds the 21 stateless reference clinical knowledge, discovery, and safety
 * MCP tool definitions backed by any {@link ClinicalTransport}.
 *
 * @param transport - Underlying HTTP + DPoP or custom `ClinicalTransport`.
 * @param defaultOverrides - Optional facility clinical overrides injected by default.
 * @returns Array of 21 deterministic clinical MCP tool definitions.
 */
export function buildReferenceClinicalMcpTools(
  transport: ClinicalTransport,
  defaultOverrides?: FacilityClinicalOverridesInput,
): McpToolDefinition[] {
  return [
    {
      name: ClinicalMcpToolName.SEARCH_GUIDELINES,
      description:
        'Searches curated paediatric and neonatal clinical guidelines, playbooks, and medication monographs. Always call this before citing clinical thresholds or management steps.',
      inputSchema: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Clinical topic or question (never include patient-identifiable data).',
          },
          ageDays: {
            type: 'number',
            minimum: 0,
            description: 'Optional patient age in days to filter age-appropriate guidelines.',
          },
          limit: {
            type: 'number',
            minimum: 1,
            maximum: 20,
            description: 'Maximum number of cited passages to return (default 5).',
          },
        },
        required: ['query'],
      },
      handler: async (raw) => {
        const input = raw as unknown as GuidelineSearchInput;
        if (!input || typeof input.query !== 'string' || input.query.trim().length === 0) {
          throw new Error('search_guidelines requires a non-empty `query` string.');
        }
        const res = await transport.searchGuidelines(input);
        return toStructuredToolResult(res);
      },
    },
    {
      name: ClinicalMcpToolName.ASK_CLINICAL_EVIDENCE,
      description:
        'Answers a clinical question using citation-locked curated paediatric and neonatal guidelines, returning inline [n] citations and deterministic tool calculations or abstaining safely when evidence is insufficient.',
      inputSchema: {
        type: 'object',
        properties: {
          question: {
            type: 'string',
            description:
              'Clinical question or guideline query (never include patient-identifiable data).',
          },
          patient: PATIENT_CONTEXT_SCHEMA,
          contextSlugs: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional active presenting complaint or playbook slugs to scope retrieval.',
          },
          toolHints: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional explicit tool hints (dosing, growth, calculator:<slug>, early-warning).',
          },
          vitals: {
            type: 'object',
            description: 'Optional explicit vital signs enabling deterministic early-warning scoring.',
          },
          calculatorInputs: {
            type: 'object',
            description: 'Optional explicit calculator input map enabling deterministic calculator scoring.',
          },
          maxCitations: {
            type: 'number',
            minimum: 1,
            maximum: 20,
            description: 'Maximum number of cited passages to include in the answer.',
          },
        },
        required: ['question'],
      },
      handler: async (raw) => {
        const input = raw as unknown as AskClinicalEvidenceInput;
        if (!input || typeof input.question !== 'string' || input.question.trim().length === 0) {
          throw new Error('ask_clinical_evidence requires a non-empty `question` string.');
        }
        if (!transport.askClinicalEvidence) {
          return {
            isError: true,
            content: [
              {
                type: 'text',
                text: 'ask_clinical_evidence is not supported by the active ClinicalTransport.',
              },
            ],
          };
        }
        const res = await transport.askClinicalEvidence({
          ...input,
          facilityOverrides: input.facilityOverrides ?? defaultOverrides,
        });
        return toStructuredToolResult(res);
      },
    },
    {
      name: ClinicalMcpToolName.EVALUATE_TRIAGE_AND_DIFFERENTIALS,
      description:
        'Evaluates emergency/priority triage danger signs, next discriminating bedside questions, and ranked differential diagnoses with ICD-11, SNOMED CT, and LOINC codes.',
      inputSchema: {
        type: 'object',
        properties: {
          patient: PATIENT_CONTEXT_SCHEMA,
          complaintSlugs: {
            type: 'array',
            items: { type: 'string' },
            description: 'Active presenting complaint slugs (for example ["paediatric-fever"]).',
          },
          presentKeys: {
            type: 'array',
            items: { type: 'string' },
            description: 'Observed symptoms or signs in UPPER_SNAKE_CASE.',
          },
          absentKeys: {
            type: 'array',
            items: { type: 'string' },
            description: 'Explicitly excluded symptoms or signs in UPPER_SNAKE_CASE.',
          },
          measurements: {
            type: 'object',
            description: 'Quantitative bedside measurements keyed by catalog key.',
          },
        },
        required: ['patient', 'complaintSlugs', 'presentKeys'],
      },
      handler: async (raw) => {
        const input = raw as unknown as EvaluateDifferentialsInput;
        const res = await transport.evaluateDifferentials({
          ...input,
          facilityOverrides: input.facilityOverrides ?? defaultOverrides,
        });
        return toStructuredToolResult(res);
      },
    },
    {
      name: ClinicalMcpToolName.CALCULATE_PAEDIATRIC_DOSE,
      description:
        'Computes deterministic weight-, age-, and indication-specific paediatric or neonatal drug doses, max-dose caps, measurable mL volumes, continuous IV infusion recipes, and WHO AWaRe stewardship categories. Never perform mental arithmetic for paediatric doses—always call this tool.',
      inputSchema: {
        type: 'object',
        properties: {
          patient: PATIENT_CONTEXT_SCHEMA,
          medicationKey: {
            type: 'string',
            description: 'Canonical medication slug or key (for example "gentamicin" or "amoxicillin").',
          },
          indication: {
            type: 'string',
            description: 'Optional clinical indication or playbook slug.',
          },
          route: {
            type: 'string',
            description: 'Preferred route (ORAL, IV, IM, RECTAL, NEBULISED).',
          },
          formulationId: {
            type: 'string',
            description: 'Optional formulation identifier.',
          },
        },
        required: ['patient', 'medicationKey'],
      },
      handler: async (raw) => {
        const input = raw as unknown as DoseEvaluationInput;
        const res = await transport.evaluateDose({
          ...input,
          facilityOverrides: input.facilityOverrides ?? defaultOverrides,
        });
        return toStructuredToolResult(res);
      },
    },
    {
      name: ClinicalMcpToolName.CALCULATE_NEONATAL_TPN,
      description:
        'Computes a neonatal Total Parenteral Nutrition (TPN) compounding bag, infusion rates, glucose infusion rate (GIR), osmolarity, and calcium-phosphate safety alerts.',
      inputSchema: {
        type: 'object',
        properties: {
          patient: PATIENT_CONTEXT_SCHEMA,
          accessRoute: { type: 'string', enum: ['PERIPHERAL', 'CENTRAL'] },
          totalFluidMlPerKgDay: { type: 'number', exclusiveMinimum: 0 },
          enteralFeedsMlPerKgDay: { type: 'number', minimum: 0 },
          aminoAcidsGPerKgDay: { type: 'number', minimum: 0 },
          lipidsGPerKgDay: { type: 'number', minimum: 0 },
          targetGirMgKgMin: { type: 'number', exclusiveMinimum: 0 },
          sodiumMmolPerKgDay: { type: 'number', minimum: 0 },
          potassiumMmolPerKgDay: { type: 'number', minimum: 0 },
          calciumMmolPerKgDay: { type: 'number', minimum: 0 },
          phosphateMmolPerKgDay: { type: 'number', minimum: 0 },
          magnesiumMmolPerKgDay: { type: 'number', minimum: 0 },
        },
        required: [
          'patient',
          'accessRoute',
          'totalFluidMlPerKgDay',
          'aminoAcidsGPerKgDay',
          'lipidsGPerKgDay',
          'targetGirMgKgMin',
        ],
      },
      handler: async (raw) => {
        const input = raw as unknown as NeonatalTpnEvaluationInput;
        const res = await transport.evaluateNeonatalTpn(input);
        return toStructuredToolResult(res);
      },
    },
    {
      name: ClinicalMcpToolName.COMPUTE_GROWTH_ZSCORE,
      description:
        'Computes exact anthropometric z-scores, percentiles, LOINC codes, and nutritional alerts across WHO Child Growth (0-19 years), CDC Growth (0-20 years including 2022 extended BMI), Fenton Preterm (22-50 weeks), INTERGROWTH-21st, Down syndrome, and Turner syndrome references.',
      inputSchema: {
        type: 'object',
        properties: {
          sex: {
            type: 'string',
            enum: ['MALE', 'FEMALE', 'INTERSEX', 'UNKNOWN'],
            description: 'Biological sex used to select sex-specific LMS reference curves.',
          },
          gestationalAgeDays: {
            type: 'number',
            description:
              'Gestational age at birth in total days (selects Fenton or INTERGROWTH-21st preterm curves when < 259 days).',
          },
          conditionProfile: {
            type: 'string',
            enum: ['STANDARD', 'PRETERM', 'DOWN_SYNDROME', 'TURNER_SYNDROME'],
            description:
              'Optional clinical reference profile selecting specialized growth charts (standard WHO/CDC, preterm Fenton/INTERGROWTH-21st, Down syndrome, or Turner syndrome).',
          },
          measurements: {
            type: 'array',
            description:
              'One or more longitudinal anthropometric measurements across WHO (0-19y), CDC (0-20y, including 2022 extended BMI), Fenton (22-50w), INTERGROWTH-21st, Down syndrome, and Turner syndrome curves.',
            items: {
              type: 'object',
              properties: {
                ageDays: { type: 'number', minimum: 0, description: 'Chronological age in days.' },
                postmenstrualAgeDays: {
                  type: 'number',
                  description:
                    'Postmenstrual age in days for preterm infants evaluated on Fenton or INTERGROWTH-21st curves.',
                },
                weightKg: {
                  type: 'number',
                  exclusiveMinimum: 0,
                  description: 'Body weight in kilograms.',
                },
                heightCm: {
                  type: 'number',
                  exclusiveMinimum: 0,
                  description: 'Recumbent length or standing height in centimetres.',
                },
                headCircumferenceCm: {
                  type: 'number',
                  exclusiveMinimum: 0,
                  description: 'Occipitofrontal head circumference in centimetres.',
                },
                muacCm: {
                  type: 'number',
                  exclusiveMinimum: 0,
                  description: 'Mid-upper arm circumference (MUAC) in centimetres.',
                },
                recordedAt: {
                  type: 'string',
                  description: 'Optional ISO-8601 capture timestamp for longitudinal plotting.',
                },
                label: {
                  type: 'string',
                  description: 'Optional visit or measurement note.',
                },
              },
              required: ['ageDays'],
            },
          },
        },
        required: ['sex', 'measurements'],
      },
      handler: async (raw) => {
        const input = raw as unknown as GrowthEvaluationInput;
        const res = await transport.evaluateGrowth(input);
        return toStructuredToolResult(res);
      },
    },
    {
      name: ClinicalMcpToolName.RUN_CLINICAL_CALCULATOR,
      description:
        'Executes deterministic bedside clinical calculators (such as apgar, ballard-maturational, downes-rds, silverman-andersen, blantyre-coma-scale, paediatric-gcs, psofa, holiday-segar-fluids, bedside-schwartz-egfr, bhutani-bilirubin).',
      inputSchema: {
        type: 'object',
        properties: {
          calculatorSlug: {
            type: 'string',
            description: 'URL-safe calculator slug to evaluate.',
          },
          inputs: {
            type: 'object',
            description: 'Key-value map of calculator input parameters.',
          },
          patient: PATIENT_CONTEXT_SCHEMA,
        },
        required: ['calculatorSlug', 'inputs'],
      },
      handler: async (raw) => {
        const input = raw as unknown as CalculatorEvaluationInput;
        const res = await transport.evaluateCalculator(input);
        return toStructuredToolResult(res);
      },
    },
    {
      name: ClinicalMcpToolName.EVALUATE_BLOOD_COMPATIBILITY,
      description:
        'Evaluates ABO/RhD blood component compatibility, including maternal-neonatal dual-group checks for infants under 4 months.',
      inputSchema: {
        type: 'object',
        properties: {
          component: {
            type: 'string',
            enum: ['RED_CELLS', 'WHOLE_BLOOD', 'PLASMA', 'PLATELETS', 'CRYOPRECIPITATE'],
          },
          donorGroup: { type: 'string' },
          recipientGroup: { type: ['string', 'null'] },
          motherGroup: { type: ['string', 'null'] },
        },
        required: ['component', 'donorGroup', 'recipientGroup'],
      },
      handler: async (raw) => {
        if (!transport.evaluateBloodCompatibility) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'evaluate_blood_compatibility is not supported by the active ClinicalTransport.' }],
          };
        }
        return toStructuredToolResult(
          await transport.evaluateBloodCompatibility(raw as unknown as BloodCompatibilityEvaluationInput),
        );
      },
    },
    {
      name: ClinicalMcpToolName.EVALUATE_INVESTIGATION,
      description:
        'Grades laboratory investigation values against age-, sex-, and pregnancy-specific reference ranges.',
      inputSchema: {
        type: 'object',
        properties: {
          investigationKey: { type: 'string', description: 'Canonical investigation key.' },
          values: { type: 'object', description: 'Numeric lab values keyed by field.' },
          patient: { type: 'object', description: 'De-identified ageDays, sex, and pregnancyContext.' },
        },
        required: ['investigationKey', 'values', 'patient'],
      },
      handler: async (raw) => {
        if (!transport.evaluateInvestigation) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'evaluate_investigation is not supported by the active ClinicalTransport.' }],
          };
        }
        return toStructuredToolResult(
          await transport.evaluateInvestigation(raw as unknown as InvestigationEvaluationInput),
        );
      },
    },
    {
      name: ClinicalMcpToolName.GET_IMMUNISATION_SCHEDULE,
      description: 'Returns the routine immunisation schedule with recommended and overdue age thresholds.',
      inputSchema: { type: 'object', properties: {} },
      handler: async () => {
        if (!transport.getImmunisationSchedule) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'get_immunisation_schedule is not supported by the active ClinicalTransport.' }],
          };
        }
        return toStructuredToolResult(await transport.getImmunisationSchedule());
      },
    },
    {
      name: ClinicalMcpToolName.EVALUATE_EARLY_WARNING,
      description:
        'Evaluates PEWS, NEWS2, or MEOWS early-warning deterioration scores, risk tiers, and escalation guidance.',
      inputSchema: {
        type: 'object',
        properties: {
          scale: { type: 'string', enum: ['PEWS', 'NEWS2', 'MEOWS'] },
          ageDays: { type: 'number', minimum: 0 },
          pregnancyContext: { type: 'string' },
          vitals: { type: 'object', description: 'Measured vital signs reading.' },
        },
        required: ['vitals'],
      },
      handler: async (raw) => {
        if (!transport.evaluateEarlyWarning) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'evaluate_early_warning is not supported by the active ClinicalTransport.' }],
          };
        }
        return toStructuredToolResult(
          await transport.evaluateEarlyWarning(raw as unknown as EarlyWarningEvaluationInput),
        );
      },
    },
    {
      name: ClinicalMcpToolName.EVALUATE_LABOUR_CARE_GUIDE,
      description:
        'Evaluates WHO Labour Care Guide alerts, dilation stall thresholds, and early postpartum haemorrhage risk.',
      inputSchema: {
        type: 'object',
        properties: {
          observations: { type: 'array', items: { type: 'object' } },
          estimatedBloodLossMl: { type: 'number', minimum: 0 },
          deliveryMode: { type: 'string', enum: ['VAGINAL', 'CAESAREAN'] },
          birthAt: { type: 'string' },
        },
        required: ['observations'],
      },
      handler: async (raw) => {
        if (!transport.evaluateLabourCareGuide) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'evaluate_labour_care_guide is not supported by the active ClinicalTransport.' }],
          };
        }
        return toStructuredToolResult(
          await transport.evaluateLabourCareGuide(raw as unknown as LabourCareGuideEvaluationInput),
        );
      },
    },
    {
      name: ClinicalMcpToolName.LIST_CALCULATORS,
      description: 'Lists available bedside clinical calculators and their required input fields so you never guess slugs.',
      inputSchema: { type: 'object', properties: {} },
      handler: async () => toStructuredToolResult({ calculators: await transport.listCalculators() }),
    },
    {
      name: ClinicalMcpToolName.LIST_CLERKING_COMPLAINTS,
      description: 'Lists curated presenting complaints and structured key questions for clerking evaluations.',
      inputSchema: { type: 'object', properties: {} },
      handler: async () => {
        if (!transport.listClerkingComplaints) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'list_clerking_complaints is not supported by the active ClinicalTransport.' }],
          };
        }
        return toStructuredToolResult({ complaints: await transport.listClerkingComplaints() });
      },
    },
    {
      name: ClinicalMcpToolName.LIST_DOSING_MEDICATIONS,
      description: 'Lists curated paediatric and neonatal medications supported by dosing and safety endpoints.',
      inputSchema: { type: 'object', properties: {} },
      handler: async () => {
        if (!transport.listDosingMedications) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'list_dosing_medications is not supported by the active ClinicalTransport.' }],
          };
        }
        return toStructuredToolResult({ medications: await transport.listDosingMedications() });
      },
    },
    {
      name: ClinicalMcpToolName.LIST_INVESTIGATIONS,
      description: 'Lists laboratory tests and gradable field keys supported by evaluate_investigation.',
      inputSchema: { type: 'object', properties: {} },
      handler: async () => {
        if (!transport.listInvestigations) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'list_investigations is not supported by the active ClinicalTransport.' }],
          };
        }
        return toStructuredToolResult({ investigations: await transport.listInvestigations() });
      },
    },
    {
      name: ClinicalMcpToolName.LIST_GUIDELINE_CATALOG,
      description: 'Lists curated clinical playbooks and guideline hints available for lookup and return sheets.',
      inputSchema: { type: 'object', properties: {} },
      handler: async () => {
        if (!transport.listGuidelineCatalog) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'list_guideline_catalog is not supported by the active ClinicalTransport.' }],
          };
        }
        return toStructuredToolResult({ guidelines: await transport.listGuidelineCatalog() });
      },
    },
    {
      name: ClinicalMcpToolName.CHECK_PRESCRIBING_SAFETY,
      description:
        'Checks proposed medication orders for max-dose ceilings, allergy matches and cross-reactivity, pregnancy safety, renal adjustments, route mismatches, duplicates, and interactions. Never send patient identifiers.',
      inputSchema: {
        type: 'object',
        properties: {
          orders: { type: 'array', items: { type: 'object' } },
          patient: { type: 'object', description: 'De-identified biometrics (ageDays, weightKg, gestationalAgeWeeks, isPregnant, egfrMlMin).' },
          allergyDrugKeys: { type: 'array', items: { type: 'string' } },
          allergyClasses: { type: 'array', items: { type: 'string' } },
          activeMedicationKeys: { type: 'array', items: { type: 'string' } },
        },
        required: ['orders', 'patient'],
      },
      handler: async (raw) => {
        if (!transport.checkPrescribingSafety) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'check_prescribing_safety is not supported by the active ClinicalTransport.' }],
          };
        }
        const input = raw as unknown as PrescribingSafetyCheckInput;
        return toStructuredToolResult(
          await transport.checkPrescribingSafety({
            ...input,
            facilityOverrides: input.facilityOverrides ?? defaultOverrides,
          }),
        );
      },
    },
    {
      name: ClinicalMcpToolName.VALIDATE_TERMINOLOGY_CODE,
      description:
        'Deterministically validates SNOMED CT (Verhoeff D5), LOINC (Mod-10), ICD-11, and RxNorm syntax plus active compiled bundle membership respecting export licence gates.',
      inputSchema: {
        type: 'object',
        properties: {
          system: {
            type: 'string',
            enum: ['snomed', 'loinc', 'icd11', 'rxnorm', 'icd10', 'atc', 'awareCategory'],
          },
          code: { type: 'string' },
        },
        required: ['system', 'code'],
      },
      handler: async (raw) => {
        if (!transport.validateTerminologyCode) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'validate_terminology_code is not supported by the active ClinicalTransport.' }],
          };
        }
        return toStructuredToolResult(
          await transport.validateTerminologyCode(raw as unknown as TerminologyValidateCodeInput),
        );
      },
    },
    {
      name: ClinicalMcpToolName.NORMALIZE_CLINICAL_TERM,
      description:
        'Normalizes local free-text clinical labels (such as "Serum K+", "PCV", "FBC", or "PCM") into ontology-verified standard codes with confidence and human-review flag.',
      inputSchema: {
        type: 'object',
        properties: {
          term: { type: 'string' },
          domain: { type: 'string', enum: ['ALL', 'LAB', 'SYMPTOM', 'DRUG', 'DIAGNOSIS'] },
          limit: { type: 'number', minimum: 1, maximum: 20 },
        },
        required: ['term'],
      },
      handler: async (raw) => {
        if (!transport.normalizeClinicalTerm) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'normalize_clinical_term is not supported by the active ClinicalTransport.' }],
          };
        }
        return toStructuredToolResult(
          await transport.normalizeClinicalTerm(raw as unknown as TerminologyNormalizeInput),
        );
      },
    },
    {
      name: ClinicalMcpToolName.GENERATE_CAREGIVER_RETURN_SHEET,
      description:
        'Generates a deterministic guideline-anchored caregiver discharge urgent-return sheet from compiled playbook criteria with source citations and clinician-review disclaimer.',
      inputSchema: {
        type: 'object',
        properties: {
          playbookSlug: {
            type: 'string',
            description: 'Compiled playbook slug (required unless conditionKey is provided).',
          },
          conditionKey: {
            type: 'string',
            description: 'Compiled condition key or title when playbookSlug is omitted.',
          },
          ageGroup: {
            type: 'string',
            enum: ['NEONATE', 'INFANT', 'CHILD', 'ADOLESCENT', 'MATERNAL', 'ADULT'],
          },
          // TODO: Review localized caregiver return criteria in reference-medical-contents before enabling non-English caregiver sheet locales.
          language: {
            type: 'string',
            enum: ['en'],
            description: 'Restricted to English (en) until localized sources are clinically verified.',
          },
          facilityDisplayFooter: { type: 'string' },
        },
      },
      handler: async (raw) => {
        const input = raw as unknown as CaregiverReturnSheetInput;
        const hasSlug = typeof input?.playbookSlug === 'string' && input.playbookSlug.trim().length > 0;
        const hasCondition = typeof input?.conditionKey === 'string' && input.conditionKey.trim().length > 0;
        if (!hasSlug && !hasCondition) {
          throw new Error('generate_caregiver_return_sheet requires either `playbookSlug` or `conditionKey`.');
        }
        if (!transport.generateCaregiverReturnSheet) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'generate_caregiver_return_sheet is not supported by the active ClinicalTransport.' }],
          };
        }
        return toStructuredToolResult(await transport.generateCaregiverReturnSheet(input));
      },
    },
  ];
}
