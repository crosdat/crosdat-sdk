/**
 * Biological sex values accepted by anthropometric, dosing, and clinical
 * evaluation endpoints.
 */
export const BiologicalSex = {
  MALE: 'MALE',
  FEMALE: 'FEMALE',
  INTERSEX: 'INTERSEX',
  UNKNOWN: 'UNKNOWN',
} as const;
export type BiologicalSex = (typeof BiologicalSex)[keyof typeof BiologicalSex];

/**
 * Runtime UI module identifiers exposed by crosdat clinical embeds.
 */
export const EmbedModuleKind = {
  CLERKING: 'clerking',
  GROWTH_CHART: 'growth-chart',
  CLINICAL_CALCULATORS: 'clinical-calculators',
  DOSE_PRESCRIBER: 'dose-prescriber',
  NEONATAL_TPN: 'neonatal-tpn',
  CLINICAL_GUIDE: 'clinical-guide',
  EVIDENCE_ASK: 'evidence-ask',
  LABOUR_CARE_GUIDE: 'labour-care-guide',
  IMAGING_REPORT: 'imaging-report',
  LAB_RESULT_CHECK: 'lab-result-check',
  VACCINE_SCHEDULE: 'vaccine-schedule',
  EARLY_WARNING: 'early-warning',
  BLOOD_COMPATIBILITY: 'blood-compatibility',
  SCAN_VIEWER: 'scan-viewer',
} as const;
export type EmbedModuleKind = (typeof EmbedModuleKind)[keyof typeof EmbedModuleKind];

/**
 * Pregnancy state used to choose reference ranges and early-warning scales.
 */
export const PregnancyContext = {
  NOT_PREGNANT: 'NOT_PREGNANT',
  PREGNANT: 'PREGNANT',
  TRIMESTER_1: 'TRIMESTER_1',
  TRIMESTER_2: 'TRIMESTER_2',
  TRIMESTER_3: 'TRIMESTER_3',
  INTRAPARTUM: 'INTRAPARTUM',
  POSTPARTUM: 'POSTPARTUM',
  LACTATING: 'LACTATING',
} as const;
export type PregnancyContext = (typeof PregnancyContext)[keyof typeof PregnancyContext];

/**
 * How a laboratory value compares with the reference range for the patient.
 * `INDETERMINATE` means no range fits the facts given.
 */
export const ResultInterpretation = {
  NORMAL: 'NORMAL',
  LOW: 'LOW',
  HIGH: 'HIGH',
  CRITICAL_LOW: 'CRITICAL_LOW',
  CRITICAL_HIGH: 'CRITICAL_HIGH',
  ABNORMAL_OTHER: 'ABNORMAL_OTHER',
  INDETERMINATE: 'INDETERMINATE',
} as const;
export type ResultInterpretation = (typeof ResultInterpretation)[keyof typeof ResultInterpretation];

/**
 * AI assistance integration mode configured by a host application for crosdat embeds.
 *
 * - `crosdat-cloud`: Routes evidence Q&A and voice assistance through crosdat's managed gateway.
 * - `custom-endpoint`: Routes AI requests to a customer-configured inference endpoint URL.
 * - `host-callbacks`: Delegates AI prompts and voice capture to host-supplied callbacks.
 * - `disabled`: Hides AI assistance triggers while keeping deterministic clinical workflows active.
 */
export const ClinicalAiMode = {
  CROSDAT_CLOUD: 'crosdat-cloud',
  CUSTOM_ENDPOINT: 'custom-endpoint',
  HOST_CALLBACKS: 'host-callbacks',
  DISABLED: 'disabled',
} as const;
export type ClinicalAiMode = (typeof ClinicalAiMode)[keyof typeof ClinicalAiMode];

/**
 * Outcome status returned by citation-locked clinical evidence Q&A queries.
 *
 * - `ANSWERED`: Curated reference evidence supported a cited answer.
 * - `INSUFFICIENT_CURATED_EVIDENCE`: Curated bundle lacked sufficient evidence and abstained safely.
 */
export const EvidenceAnswerStatus = {
  ANSWERED: 'ANSWERED',
  INSUFFICIENT_CURATED_EVIDENCE: 'INSUFFICIENT_CURATED_EVIDENCE',
} as const;
export type EvidenceAnswerStatus =
  (typeof EvidenceAnswerStatus)[keyof typeof EvidenceAnswerStatus];

/**
 * Privacy-tiered telemetry mode configured on a licensee account or embed session.
 */
export const TelemetryMode = {
  OFF: 'off',
  ANONYMOUS_UX: 'anonymous_ux',
  CLINICAL_INSIGHTS: 'clinical_insights',
} as const;
export type TelemetryMode = (typeof TelemetryMode)[keyof typeof TelemetryMode];

/**
 * Built-in visual theme presets supported by crosdat runtime UI embeds.
 */
export const AppearanceThemePreset = {
  CROSDAT_LIGHT: 'crosdat-light',
  CROSDAT_DARK: 'crosdat-dark',
  NEUTRAL_DARK: 'neutral-dark',
  NEUTRAL_CLINICAL: 'neutral-clinical',
  HIGH_CONTRAST: 'high-contrast',
} as const;
export type AppearanceThemePreset = (typeof AppearanceThemePreset)[keyof typeof AppearanceThemePreset];

/**
 * WHO 2025 AWaRe antibiotic stewardship classification categories.
 */
export const AwareStewardshipCategory = {
  ACCESS: 'ACCESS',
  WATCH: 'WATCH',
  RESERVE: 'RESERVE',
} as const;
export type AwareStewardshipCategory =
  (typeof AwareStewardshipCategory)[keyof typeof AwareStewardshipCategory];

/**
 * Severity levels attached to clinical alerts, red flags, and dosing warnings.
 */
export const ClinicalAlertSeverity = {
  INFO: 'INFO',
  WARNING: 'WARNING',
  CRITICAL: 'CRITICAL',
} as const;
export type ClinicalAlertSeverity =
  (typeof ClinicalAlertSeverity)[keyof typeof ClinicalAlertSeverity];

/**
 * Standard medical terminology system identifiers returned in coded concepts.
 */
export const TerminologySystem = {
  SNOMED_CT: 'snomed',
  ICD_10: 'icd10',
  ICD_11: 'icd11',
  LOINC: 'loinc',
  RXNORM: 'rxnorm',
  WHO_ATC: 'atc',
} as const;
export type TerminologySystem = (typeof TerminologySystem)[keyof typeof TerminologySystem];
